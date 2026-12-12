import { FOODS } from '../src/data/foods'

export type Macro = { calories: number; protein: number; carbs: number; fat: number }

export type FoodCandidate = {
  id: string
  name: string
  aliases: string[]
  portion: string
  macros: Macro
  per100g: Macro
  confidence: 'exact' | 'estimated'
  source: { name: string; url: string }
  portions: { label: string; grams: number }[]
}

const round1 = (n: number) => Math.round(n * 10) / 10

/**
 * Yerel analiz, istemcideki besin kütüphanesinin aynısını kullanır; böylece
 * çevrimdışı/AI'sız analiz ile kütüphanedeki değerler birbirinden ayrışmaz.
 */
export const LOCAL_CATALOG: FoodCandidate[] = FOODS.map((food) => ({
  id: food.id,
  name: food.name,
  aliases: food.aliases,
  portion: food.portions[0] ? `${food.portions[0].label} (${food.portions[0].grams} g)` : '100 g',
  per100g: food.per100g,
  macros: {
    calories: Math.round(food.per100g.calories / 100),
    protein: round1(food.per100g.protein / 100),
    carbs: round1(food.per100g.carbs / 100),
    fat: round1(food.per100g.fat / 100),
  },
  confidence: food.confidence,
  source: food.source,
  portions: food.portions,
}))

const WORD_NUMBERS: Record<string, number> = { bir: 1, iki: 2, 'üç': 3, 'dört': 4, 'beş': 5, 'altı': 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10, 'yarım': 0.5, 'yarı': 0.5, 'çeyrek': 0.25 }
const UNIT_PATTERN = '(kilogram|kilo|kg|miligram|mg|gram|gr|g|adet|piece|paket|package|kase|bardak|cup|tablet|dilim)'

/** Birim metni yiyeceğin gerçek porsiyonuyla eşleşiyorsa onun gramajını kullan. */
function portionGrams(food: FoodCandidate | undefined, unit: string): number | null {
  if (!food) return null
  if (unit === 'adet' || unit === 'piece' || unit === 'porsiyon') return food.portions[0]?.grams ?? null
  const normalizedUnit = unit === 'cup' ? 'bardak' : unit === 'package' ? 'paket' : unit
  const portion = food.portions.find((item) => item.label.toLocaleLowerCase('tr-TR').includes(normalizedUnit))
  return portion?.grams ?? null
}

export function estimateGrams(text: string, food?: FoodCandidate): number {
  const lower = text.toLocaleLowerCase('tr-TR')
  const numericMatch = lower.match(new RegExp(`(\\d+(?:[.,]\\d+)?)\\s*${UNIT_PATTERN}`, 'i'))
  const wordMatch = numericMatch ? null : lower.match(new RegExp(`(bir|iki|üç|dört|beş|altı|yedi|sekiz|dokuz|on|yarım|yarı|çeyrek)\\s*${UNIT_PATTERN}`, 'i'))
  if (!numericMatch && !wordMatch) return 100
  let amount = numericMatch
    ? parseFloat(numericMatch[1].replace(',', '.'))
    : WORD_NUMBERS[wordMatch![1]]
  if (Number.isNaN(amount) || amount < 0) return 100
  // "1 paketin yarısı" gibi ifadeler yalnızca rakamla verilen miktara uygulanır.
  if (numericMatch) {
    if (/\b(yarım|yarı|yarisi|yarısı)\b/.test(lower)) amount /= 2
    if (/\b(çeyrek|quarter)\b/.test(lower)) amount /= 4
    if (/\b(üçte|3\/4)\b/.test(lower)) amount *= 0.75
  }
  const unit = (numericMatch ? numericMatch[2] : wordMatch![2]).toLocaleLowerCase('tr-TR')
  if (unit === 'kg' || unit === 'kilo' || unit === 'kilogram') return amount * 1000
  if (unit === 'mg' || unit === 'miligram') return amount / 1000
  if (unit === 'g' || unit === 'gr' || unit === 'gram') return amount
  const fromPortion = portionGrams(food, unit)
  if (fromPortion != null) return amount * fromPortion
  if (unit === 'adet' || unit === 'piece' || unit === 'porsiyon') return amount * (food?.portions[0]?.grams ?? 100)
  if (unit === 'paket' || unit === 'package' || unit === 'tablet') return amount * 50
  if (unit === 'kase' || unit === 'bardak' || unit === 'cup') return amount * 150
  if (unit === 'dilim') return amount * 28
  return amount
}

const foldText = (value: string): string =>
  value
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/ş/g, 's')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')

export function matchLocalFood(text: string): FoodCandidate | undefined {
  const folded = foldText(text)
  return LOCAL_CATALOG
    .map((item) => ({ item, score: item.aliases.reduce((max, alias) => { const foldedAlias = foldText(alias); return folded.includes(foldedAlias) ? Math.max(max, foldedAlias.length) : max }, 0) }))
    .sort((a, b) => b.score - a.score)
    .find((result) => result.score > 0)?.item
}

export type LocalMatch = { food: FoodCandidate; grams: number }

/**
 * "150 g tavuk ve 1 dilim ekmek" gibi çoklu yemek cümlelerini parçalayıp
 * her parçayı katalogda arar. AI anahtarı yokken yerel analiz bunu kullanır.
 */
export function parseLocalFoods(text: string): LocalMatch[] {
  const segments = text
    .split(/[,;+&]|\bve\b|\bile\b|\bwith\b/gi)
    .map((segment) => segment.trim())
    .filter(Boolean)
  const matches = segments
    .map((segment) => {
      const food = matchLocalFood(segment)
      return food ? { food, grams: estimateGrams(segment, food) } : null
    })
    .filter((match): match is LocalMatch => match !== null)
  if (matches.length > 0) return matches
  const food = matchLocalFood(text)
  return food ? [{ food, grams: estimateGrams(text, food) }] : []
}

