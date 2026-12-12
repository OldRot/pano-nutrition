import { describe, expect, it } from 'vitest'
import { addDays, exportData, formatDay, importData, lastDays } from './storage'
import type { Meal } from './types'

const meal: Meal = {
  id: 'm1',
  date: '2026-12-12',
  createdAt: '2026-12-12T10:00:00.000Z',
  mealName: 'Mercimek çorbası',
  macros: { calories: 250, protein: 14, carbs: 38, fat: 5 },
  items: [],
  confidence: 'exact',
  sources: [],
}

describe('yedekleme', () => {
  it('dışa aktarılan veriyi geri yükler', () => {
    const text = exportData({
      targets: { calories: 2000, protein: 120, carbs: 230, fat: 65 },
      meals: [meal],
      water: { '2026-12-12': 4 },
      waterGoal: 8,
    })
    const result = importData(text)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.meals).toHaveLength(1)
    expect(result.water).toEqual({ '2026-12-12': 4 })
    expect(result.waterGoal).toBe(8)
    expect(result.targets?.calories).toBe(2000)
  })

  it('bozuk JSON için hata döndürür', () => {
    expect(importData('{bozuk').ok).toBe(false)
  })

  it('Pano yedeği olmayan dosyayı reddeder', () => {
    expect(importData(JSON.stringify({ foo: 'bar' })).ok).toBe(false)
  })

  it('geçersiz tarihli kayıtları atlar', () => {
    const result = importData(JSON.stringify({ app: 'pano', meals: [meal, { ...meal, id: 'm2', date: 'bozuk' }], water: {} }))
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.meals.map((item) => item.id)).toEqual(['m1'])
  })
})

describe('tarih yardımcıları', () => {
  it('gün ekler ve çıkarır', () => {
    expect(addDays('2026-12-12', 1)).toBe('2026-12-13')
    expect(addDays('2026-12-12', -1)).toBe('2026-12-11')
  })
  it('bozuk tarihte çökmez', () => {
    expect(addDays('bozuk', 1)).toBe('bozuk')
    expect(formatDay('bozuk')).toBe('bozuk')
  })
  it('geriye dönük gün listesi üretir', () => {
    expect(lastDays('2026-12-12', 3)).toEqual(['2026-12-10', '2026-12-11', '2026-12-12'])
  })
})
