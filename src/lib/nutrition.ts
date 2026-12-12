import type { ActivityLevel, Goal, Macros, Meal, Profile, Targets } from '../types'

export const WATER_GLASS_ML = 250
export const DEFAULT_WATER_GOAL = 8

export const emptyMacros: Macros = { calories: 0, protein: 0, carbs: 0, fat: 0 }

/** Güvenli olmayan (HTTP LAN) bağlamlarda crypto.randomUUID bulunmayabilir. */
export function newId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  } catch {
    // aşağıdaki yedeğe düş
  }
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

export const round1 = (n: number) => Math.round(n * 10) / 10

export function toNumber(value: unknown, fallback = 0): number {
  const n = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(n) ? n : fallback
}

export function clampNumber(value: unknown, min: number, max: number, fallback = min): number {
  const n = toNumber(value, fallback)
  return Math.min(max, Math.max(min, n))
}

/** Hedefleri güvenli aralığa çeker; negatif / NaN değerleri engeller. */
export function clampTargets(input: Partial<Macros> | null | undefined): Targets {
  return {
    calories: Math.round(clampNumber(input?.calories, 0, 20000)),
    protein: round1(clampNumber(input?.protein, 0, 1000)),
    carbs: round1(clampNumber(input?.carbs, 0, 2000)),
    fat: round1(clampNumber(input?.fat, 0, 1000)),
  }
}

export function sumMacros(meals: Meal[]): Macros {
  return meals.reduce<Macros>((sum, meal) => ({
    calories: sum.calories + toNumber(meal.macros?.calories),
    protein: round1(sum.protein + toNumber(meal.macros?.protein)),
    carbs: round1(sum.carbs + toNumber(meal.macros?.carbs)),
    fat: round1(sum.fat + toNumber(meal.macros?.fat)),
  }), { ...emptyMacros })
}

/** Hedef ile tüketilen arasındaki kalan; hedef aşılırsa 0 döner. */
export function remainingMacros(targets: Targets, consumed: Macros): Macros {
  return {
    calories: Math.max(0, Math.round(targets.calories - consumed.calories)),
    protein: Math.max(0, round1(targets.protein - consumed.protein)),
    carbs: Math.max(0, round1(targets.carbs - consumed.carbs)),
    fat: Math.max(0, round1(targets.fat - consumed.fat)),
  }
}

/** Yüzde 0-100 arasında; hedef 0 ise 0 döner (bölme hatası olmaz). */
export function macroPercent(consumed: number, target: number): number {
  if (!Number.isFinite(target) || target <= 0) return consumed > 0 ? 100 : 0
  return Math.min(100, Math.max(0, (consumed / target) * 100))
}

/** 100 g başına değerleri verilen gramaja ölçekler. */
export function scaleMacros(per100g: Macros, grams: number): Macros {
  const factor = Math.max(0, toNumber(grams)) / 100
  return {
    calories: Math.round(toNumber(per100g.calories) * factor),
    protein: round1(toNumber(per100g.protein) * factor),
    carbs: round1(toNumber(per100g.carbs) * factor),
    fat: round1(toNumber(per100g.fat) * factor),
  }
}

/** Makroların enerji katkısı (protein 4, karbonhidrat 4, yağ 9 kcal/g). */
export function macroEnergy(macros: Macros): { protein: number; carbs: number; fat: number } {
  return {
    protein: toNumber(macros.protein) * 4,
    carbs: toNumber(macros.carbs) * 4,
    fat: toNumber(macros.fat) * 9,
  }
}

/** Makroların yüzde dağılımı; toplam 0 ise hepsi 0 döner. */
export function energySplit(macros: Macros): { protein: number; carbs: number; fat: number } {
  const energy = macroEnergy(macros)
  const total = energy.protein + energy.carbs + energy.fat
  if (total <= 0) return { protein: 0, carbs: 0, fat: 0 }
  return {
    protein: Math.round((energy.protein / total) * 100),
    carbs: Math.round((energy.carbs / total) * 100),
    fat: Math.round((energy.fat / total) * 100),
  }
}

export const activityFactors: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  'very-active': 1.9,
}

export const activityLabels: Record<ActivityLevel, string> = {
  sedentary: 'Hareketsiz (masa başı)',
  light: 'Hafif (haftada 1-3 gün)',
  moderate: 'Orta (haftada 3-5 gün)',
  active: 'Aktif (haftada 6-7 gün)',
  'very-active': 'Çok aktif (ağır iş/antrenman)',
}

/**
 * Mifflin-St Jeor denklemiyle günlük kalori ve makro hedefi hesaplar.
 * Kilo verme/alma hedefinde kalori ~%15 ayarlanır; protein vücut ağırlığına göre belirlenir.
 */
export function calculateTargets(profile: Profile): Targets {
  const age = clampNumber(profile.age, 15, 100, 30)
  const height = clampNumber(profile.height, 120, 230, 170)
  const weight = clampNumber(profile.weight, 35, 300, 70)
  const bmr = 10 * weight + 6.25 * height - 5 * age + (profile.sex === 'male' ? 5 : -161)
  const goalFactor: Record<Goal, number> = { lose: 0.85, maintain: 1, gain: 1.1 }
  const calories = Math.max(1200, Math.round((bmr * activityFactors[profile.activity] * goalFactor[profile.goal]) / 10) * 10)
  const protein = Math.round(weight * (profile.goal === 'lose' ? 2 : profile.goal === 'gain' ? 1.8 : 1.6))
  const fat = Math.round((calories * 0.28) / 9)
  const carbs = Math.max(0, Math.round((calories - protein * 4 - fat * 9) / 4))
  return clampTargets({ calories, protein, carbs, fat })
}

/** Aynı yemeği başka bir güne kopyalamak için yeni kimlik üretir. */
export function copyMeal(meal: Meal, date: string): Meal {
  return {
    ...meal,
    id: newId(),
    date,
    createdAt: new Date().toISOString(),
    // Yemek kopyalanırken fotoğraf da kopyalanır; base64 olduğu için referans paylaşımı sorun değildir.
    items: meal.items.map((item) => ({ ...item })),
    sources: meal.sources.map((source) => ({ ...source })),
  }
}

/** Son yemeklerden tekrar eklemek için tekil liste (en yeni önce). */
export function recentMeals(meals: Meal[], limit = 6): Meal[] {
  const seen = new Set<string>()
  const result: Meal[] = []
  for (let i = meals.length - 1; i >= 0 && result.length < limit; i -= 1) {
    const meal = meals[i]
    const key = meal.mealName.trim().toLocaleLowerCase('tr-TR')
    if (!key || seen.has(key)) continue
    seen.add(key)
    result.push(meal)
  }
  return result
}
