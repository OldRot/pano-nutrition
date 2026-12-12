import { describe, expect, it } from 'vitest'
import { FOODS } from '../data/foods'
import { clampGrams, defaultGrams, normalizeFoodText, scaleFoodMacros, searchFoods } from './foodSearch'

describe('besin arama', () => {
  it('Türkçe karakterleri sadeleştirir', () => {
    expect(normalizeFoodText('  Yoğurt, Süzme!  ')).toBe('yogurt suzme')
  })

  it('Türkçe adla bulur', () => {
    const results = searchFoods(FOODS, 'tavuk')
    expect(results.length).toBeGreaterThan(0)
    expect(results.some((food) => food.id === 'chicken-breast-100g')).toBe(true)
  })

  it('Türkçe karaktersiz yazımı da bulur', () => {
    const results = searchFoods(FOODS, 'yogurt')
    expect(results.some((food) => food.id === 'yogurt-100g')).toBe(true)
  })

  it('kategoriye göre daraltır', () => {
    const results = searchFoods(FOODS, 'süt', 'icecek')
    expect(results.every((food) => food.category === 'icecek')).toBe(true)
  })

  it('bilinmeyen aramada boş döner', () => {
    expect(searchFoods(FOODS, 'zzzz')).toEqual([])
  })

  it('boş aramada limitle listeler', () => {
    expect(searchFoods(FOODS, '', 'all', 5)).toHaveLength(5)
  })

  it('çok kelimeli aramada tüm kelimeleri arar', () => {
    const results = searchFoods(FOODS, 'tavuk gogsu')
    expect(results[0]?.id).toBe('chicken-breast-100g')
  })
})

describe('porsiyon hesaplama', () => {
  it('100 gram değerini aynen döndürür', () => {
    const chicken = FOODS.find((food) => food.id === 'chicken-breast-100g')!
    expect(scaleFoodMacros(chicken, 100)).toEqual({ calories: 165, protein: 31, carbs: 0, fat: 3.6 })
  })

  it('150 gramı ölçekler', () => {
    const chicken = FOODS.find((food) => food.id === 'chicken-breast-100g')!
    expect(scaleFoodMacros(chicken, 150)).toEqual({ calories: 248, protein: 46.5, carbs: 0, fat: 5.4 })
  })

  it('geçersiz gramajda sıfır döndürür', () => {
    const chicken = FOODS.find((food) => food.id === 'chicken-breast-100g')!
    expect(scaleFoodMacros(chicken, 0).calories).toBe(0)
    expect(scaleFoodMacros(chicken, Number.NaN).calories).toBe(0)
  })

  it('ilk porsiyonu varsayılan gramaj yapar', () => {
    const bread = FOODS.find((food) => food.id === 'bread-100g')!
    expect(defaultGrams(bread)).toBe(28)
  })

  it('gramajı 1–5000 aralığına sıkıştırır', () => {
    expect(clampGrams(-4)).toBe(1)
    expect(clampGrams(99.6)).toBe(100)
    expect(clampGrams(99999)).toBe(5000)
  })
})
