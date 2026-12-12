import { describe, expect, it } from 'vitest'
import {
  calculateTargets,
  clampTargets,
  copyMeal,
  energySplit,
  macroPercent,
  recentMeals,
  remainingMacros,
  scaleMacros,
  sumMacros,
} from './nutrition'
import type { Meal } from '../types'

const meal = (overrides: Partial<Meal> = {}): Meal => ({
  id: crypto.randomUUID(),
  date: '2026-01-01',
  createdAt: '2026-01-01T10:00:00.000Z',
  mealName: 'Test yemeği',
  macros: { calories: 500, protein: 30, carbs: 40, fat: 20 },
  items: [],
  confidence: 'exact',
  sources: [],
  ...overrides,
})

describe('clampTargets', () => {
  it('negatif ve NaN değerleri güvenli aralığa çeker', () => {
    expect(clampTargets({ calories: NaN, protein: -5, carbs: 120.456, fat: 0 })).toEqual({ calories: 0, protein: 0, carbs: 120.5, fat: 0 })
  })
  it('kaloriyi tam sayıya yuvarlar', () => {
    expect(clampTargets({ calories: 2100.6, protein: 120, carbs: 200, fat: 70 }).calories).toBe(2101)
  })
})

describe('günlük makro matematiği', () => {
  it('yemekleri toplar', () => {
    expect(sumMacros([meal(), meal({ macros: { calories: 250, protein: 10, carbs: 20, fat: 10 } })])).toEqual({ calories: 750, protein: 40, carbs: 60, fat: 30 })
  })
  it('kalanı sıfırın altına düşürmez', () => {
    expect(remainingMacros({ calories: 2000, protein: 100, carbs: 200, fat: 60 }, { calories: 2200, protein: 120, carbs: 150, fat: 70 }))
      .toEqual({ calories: 0, protein: 0, carbs: 50, fat: 0 })
  })
  it('hedef sıfırken yüzde hesabı bölme hatası vermez', () => {
    expect(macroPercent(100, 0)).toBe(100)
    expect(macroPercent(0, 0)).toBe(0)
    expect(macroPercent(50, 200)).toBe(25)
  })
  it('100 g değerini gramaja ölçekler', () => {
    expect(scaleMacros({ calories: 165, protein: 31, carbs: 0, fat: 3.6 }, 150)).toEqual({ calories: 248, protein: 46.5, carbs: 0, fat: 5.4 })
  })
  it('enerji dağılımı toplamı yüze yakındır', () => {
    const split = energySplit({ calories: 0, protein: 100, carbs: 100, fat: 100 })
    expect(split.protein + split.carbs + split.fat).toBeGreaterThanOrEqual(99)
    expect(split.protein + split.carbs + split.fat).toBeLessThanOrEqual(101)
  })
})

describe('hedef hesaplayıcı', () => {
  it('Mifflin-St Jeor ile makul bir hedef üretir', () => {
    const targets = calculateTargets({ sex: 'male', age: 30, height: 180, weight: 80, activity: 'moderate', goal: 'maintain' })
    expect(targets.calories).toBe(2760)
    expect(targets.protein).toBe(128)
    expect(targets.carbs).toBeGreaterThan(200)
    expect(targets.fat).toBeGreaterThan(40)
  })
  it('kilo verme hedefinde kaloriyi düşürür', () => {
    const maintain = calculateTargets({ sex: 'female', age: 30, height: 168, weight: 65, activity: 'moderate', goal: 'maintain' })
    const lose = calculateTargets({ sex: 'female', age: 30, height: 168, weight: 65, activity: 'moderate', goal: 'lose' })
    expect(lose.calories).toBeLessThan(maintain.calories)
    expect(lose.protein).toBeGreaterThanOrEqual(maintain.protein)
  })
})

describe('yardımcılar', () => {
  it('yemek kopyası yeni kimlik ve tarih alır', () => {
    const original = meal()
    const copy = copyMeal(original, '2026-02-02')
    expect(copy.id).not.toBe(original.id)
    expect(copy.date).toBe('2026-02-02')
    expect(copy.mealName).toBe(original.mealName)
  })
  it('son yemeklerde aynı isim tekrar etmez', () => {
    const recent = recentMeals([
      meal({ mealName: 'Tavuk' }),
      meal({ mealName: 'Makarna' }),
      meal({ mealName: '  tavuk ' }),
      meal({ mealName: 'Salata' }),
    ])
    expect(recent.map((item) => item.mealName.toLowerCase().trim())).toEqual(['salata', 'tavuk', 'makarna'])
  })
})
