import { describe, expect, it } from 'vitest'
import { estimateGrams, matchLocalFood, parseLocalFoods } from './catalog'

describe('porsiyon tahmini', () => {
  it('gramajı doğrudan kullanır', () => expect(estimateGrams('150 g tavuk yedim')).toBe(150))
  it('yarım paketi yarıya indirir', () => expect(estimateGrams('1 paket cipsin yarısını yedim')).toBe(25))
  it('adetleri yaklaşık 100 gram kabul eder', () => expect(estimateGrams('2 adet yumurta')).toBe(200))
  it('kilogramı grama çevirir', () => expect(estimateGrams('0,5 kg elma')).toBe(500))
  it('miligramı yanlışlıkla gram saymaz', () => expect(estimateGrams('500 mg tuz')).toBe(0.5))
  it('dilim ekmeği 28 gram sayar', () => expect(estimateGrams('2 dilim ekmek')).toBe(56))
  it('yazıyla verilen sayıları anlar', () => expect(estimateGrams('iki adet yumurta')).toBe(200))
  it('Türkçe karakterli sayıları anlar', () => expect(estimateGrams('üç dilim ekmek')).toBe(84))
  it('yarım paketi yarım sayar', () => expect(estimateGrams('yarım paket cips')).toBe(25))
  it('miktar yoksa 100 gram varsayar', () => expect(estimateGrams('biraz tavuk')).toBe(100))
})

describe('gıda eşleştirme', () => {
  it('Türkçe gıda adını bulur', () => expect(matchLocalFood('biraz cips')?.id).toBe('chips-28g'))
  it('bilinmeyen gıdayı eşleştirmez', () => expect(matchLocalFood('tanımadığım bir yemek')).toBeUndefined())
  it('çoklu yemek cümlesinden tüm eşleşmeleri çıkarır', () => {
    const matches = parseLocalFoods('150 g tavuk ve 1 dilim ekmek yedim')
    expect(matches.map((match) => match.food.id)).toEqual(['chicken-breast-100g', 'bread-100g'])
    expect(matches.map((match) => match.grams)).toEqual([150, 28])
  })
})
