import type { Food, FoodCategory } from '../data/foods'
import type { Macros } from '../types'

/**
 * Türkçe karakterleri sadeleştirip küçük harfe çevirir. Böylece "yoğurt",
 * "yogurt" ve "YOGURT" aynı sonucu verir.
 */
export function normalizeFoodText(text: string): string {
  return text
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .replace(/ş/g, 's')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function scoreFood(food: Food, normalizedQuery: string, tokens: string[]): number {
  const name = normalizeFoodText(food.name)
  const aliases = food.aliases.map(normalizeFoodText)
  const haystack = [name, ...aliases]

  // Tüm arama kelimeleri bir yerde geçmeli (AND).
  if (!tokens.every((token) => haystack.some((value) => value.includes(token)))) return 0

  let score = 0
  if (name === normalizedQuery) score += 1000
  else if (name.startsWith(normalizedQuery)) score += 420
  else if (name.includes(normalizedQuery)) score += 240

  if (aliases.includes(normalizedQuery)) score += 520
  else if (aliases.some((alias) => alias.startsWith(normalizedQuery))) score += 220
  else if (aliases.some((alias) => alias.includes(normalizedQuery))) score += 110

  for (const token of tokens) {
    if (name.split(' ').some((word) => word.startsWith(token))) score += 40
  }

  // Kısa ve sade adlar öne çıksın.
  score += Math.max(0, 24 - name.length / 3)
  return score
}

/** Ada ve takma adlara göre, alaka sırasıyla yiyecek arar. */
export function searchFoods(
  foods: Food[],
  query: string,
  category: FoodCategory | 'all' = 'all',
  limit = 40,
): Food[] {
  const normalizedQuery = normalizeFoodText(query)
  const tokens = normalizedQuery.split(' ').filter(Boolean)
  const pool = category === 'all' ? foods : foods.filter((food) => food.category === category)
  if (!tokens.length) return pool.slice(0, limit)

  return pool
    .map((food) => ({ food, score: scoreFood(food, normalizedQuery, tokens) }))
    .filter((result) => result.score > 0)
    .sort((a, b) => b.score - a.score || a.food.name.localeCompare(b.food.name, 'tr'))
    .slice(0, limit)
    .map((result) => result.food)
}

const round1 = (value: number) => Math.round(value * 10) / 10

/** 100 g değerlerini verilen gramaja ölçekler. */
export function scaleFoodMacros(food: Food, grams: number): Macros {
  if (!Number.isFinite(grams) || grams <= 0) return { calories: 0, protein: 0, carbs: 0, fat: 0 }
  const factor = grams / 100
  return {
    calories: Math.round(food.per100g.calories * factor),
    protein: round1(food.per100g.protein * factor),
    carbs: round1(food.per100g.carbs * factor),
    fat: round1(food.per100g.fat * factor),
  }
}

/** Bir yiyeceğin ilk tanımlı porsiyonunu, yoksa 100 gramı döndürür. */
export function defaultGrams(food: Food): number {
  return food.portions[0]?.grams ?? 100
}

/** Gramajı makul aralığa sıkıştırır (1–5000 g). */
export function clampGrams(grams: number): number {
  if (!Number.isFinite(grams)) return 100
  return Math.min(5000, Math.max(1, Math.round(grams)))
}
