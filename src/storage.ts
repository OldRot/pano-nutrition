import type { Meal, Targets, WaterLog } from './types'

const TARGETS_KEY = 'pano.targets.v1'
const MEALS_KEY = 'pano.meals.v1'
const WATER_KEY = 'pano.water.v1'
const WATER_GOAL_KEY = 'pano.waterGoal.v1'

export const EXPORT_VERSION = 1

export type SaveResult = { ok: boolean; error?: 'quota' | 'unknown'; strippedImages?: number }

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

function writeJson(key: string, value: unknown): SaveResult {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return { ok: true }
  } catch (error) {
    const quota = error instanceof DOMException && (error.name === 'QuotaExceededError' || error.name === 'NS_ERROR_DOM_QUOTA_REACHED')
    return { ok: false, error: quota ? 'quota' : 'unknown' }
  }
}

export function loadTargets(): Targets | null {
  const value = readJson<Targets | null>(TARGETS_KEY, null)
  return value && typeof value === 'object' ? value : null
}

export function saveTargets(targets: Targets): SaveResult {
  return writeJson(TARGETS_KEY, targets)
}

export function loadMeals(): Meal[] {
  const value = readJson<Meal[]>(MEALS_KEY, [])
  if (!Array.isArray(value)) return []
  return value.filter((meal) => meal && typeof meal === 'object' && typeof meal.id === 'string')
}

/**
 * Yemekleri kaydeder. localStorage kotası dolduğunda en eski fotoğrafları
 * sırayla kaldırıp tekrar dener; böylece kayıtlar fotoğraf yüzünden kaybolmaz.
 */
export function saveMeals(meals: Meal[]): SaveResult {
  let attempt = meals
  for (let stripped = 0; stripped <= 20; stripped += 1) {
    const result = writeJson(MEALS_KEY, attempt)
    if (result.ok) return stripped > 0 ? { ok: true, strippedImages: stripped } : { ok: true }
    if (result.error !== 'quota') return result
    const withImageIndex = attempt.findIndex((meal) => meal.imageDataUrl)
    if (withImageIndex === -1) return result
    attempt = attempt.map((meal, index) => (index === withImageIndex ? { ...meal, imageDataUrl: undefined } : meal))
  }
  return { ok: false, error: 'quota' }
}

export function loadWater(): WaterLog {
  const value = readJson<WaterLog>(WATER_KEY, {})
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

export function saveWater(water: WaterLog): SaveResult {
  return writeJson(WATER_KEY, water)
}

export function loadWaterGoal(): number {
  const value = readJson<number>(WATER_GOAL_KEY, 8)
  return Number.isFinite(value) && value >= 1 && value <= 20 ? value : 8
}

export function saveWaterGoal(goal: number): SaveResult {
  return writeJson(WATER_GOAL_KEY, goal)
}

export function todayKey() {
  return new Date().toLocaleDateString('en-CA')
}

function parseDateKey(dateKey: string): Date | null {
  const date = new Date(`${dateKey}T12:00:00`)
  return Number.isNaN(date.getTime()) ? null : date
}

export function addDays(dateKey: string, amount: number) {
  const date = parseDateKey(dateKey)
  if (!date) return dateKey
  date.setDate(date.getDate() + amount)
  return date.toLocaleDateString('en-CA')
}

export function formatDay(dateKey: string) {
  const date = parseDateKey(dateKey)
  if (!date) return dateKey
  return new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', weekday: 'short' }).format(date)
}

export function formatLongDay(dateKey: string) {
  const date = parseDateKey(dateKey)
  if (!date) return dateKey
  return new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' }).format(date)
}

export function isFutureDate(dateKey: string) {
  return dateKey > todayKey()
}

/** Seçili günden geriye doğru `count` günlük anahtar listesi (eskiden yeniye). */
export function lastDays(endKey: string, count: number) {
  return Array.from({ length: count }, (_, index) => addDays(endKey, index - count + 1))
}

/** Tüm veriyi tek JSON dosyası olarak dışa aktarır. */
export function exportData(input: { targets: Targets | null; meals: Meal[]; water: WaterLog; waterGoal: number }) {
  return JSON.stringify({
    app: 'pano',
    version: EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    targets: input.targets,
    meals: input.meals,
    water: input.water,
    waterGoal: input.waterGoal,
  }, null, 2)
}

export type ImportResult =
  | { ok: true; targets: Targets | null; meals: Meal[]; water: WaterLog; waterGoal: number }
  | { ok: false; error: string }

/** Yedek dosyasını doğrulayıp içeriğini döndürür. */
export function importData(text: string): ImportResult {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return { ok: false, error: 'Dosya geçerli bir JSON değil.' }
  }
  if (!parsed || typeof parsed !== 'object') return { ok: false, error: 'Yedek içeriği okunamadı.' }
  const data = parsed as Record<string, unknown>
  if (data.app !== 'pano' && !Array.isArray(data.meals)) {
    return { ok: false, error: 'Bu dosya Pano yedeği gibi görünmüyor.' }
  }
  const meals = Array.isArray(data.meals)
    ? (data.meals as Meal[]).filter((meal) => meal && typeof meal === 'object' && typeof meal.id === 'string' && typeof meal.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(meal.date))
    : []
  const targets = data.targets && typeof data.targets === 'object' ? data.targets as Targets : null
  const water = data.water && typeof data.water === 'object' && !Array.isArray(data.water) ? data.water as WaterLog : {}
  const waterGoal = typeof data.waterGoal === 'number' && data.waterGoal >= 1 && data.waterGoal <= 20 ? data.waterGoal : 8
  return { ok: true, targets, meals, water, waterGoal }
}

/** Tarayıcı depolama kullanımı hakkında kısa bilgi. */
export async function storageUsage(): Promise<{ usedMb: number; quotaMb: number } | null> {
  try {
    if (!navigator.storage?.estimate) return null
    const { usage = 0, quota = 0 } = await navigator.storage.estimate()
    return { usedMb: Math.round((usage / 1024 / 1024) * 10) / 10, quotaMb: Math.round(quota / 1024 / 1024) }
  } catch {
    return null
  }
}
