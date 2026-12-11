import { describe, it, expect } from 'vitest'
import { calculateProgressiveTax } from '@main/formula-engine/taxBracket'
import { DEFAULT_TAX_BRACKETS } from '@main/seed/defaultData'

const brackets = DEFAULT_TAX_BRACKETS.map((b) => ({
  bac: b.bac,
  muc_tran: b.muc_tran,
  thue_suat: Number(b.thue_suat),
  tru_nhanh: b.tru_nhanh
}))

describe('THUE_LUY_TIEN - ca kiem thu 4', () => {
  it('30.000.000 -> 2.500.000', () => {
    expect(calculateProgressiveTax(30_000_000, brackets)).toBe(2_500_000)
  })
  it('50.000.000 -> 6.500.000', () => {
    expect(calculateProgressiveTax(50_000_000, brackets)).toBe(6_500_000)
  })
  it('120.000.000 -> 27.500.000', () => {
    expect(calculateProgressiveTax(120_000_000, brackets)).toBe(27_500_000)
  })
  it('0 hoac am -> 0', () => {
    expect(calculateProgressiveTax(0, brackets)).toBe(0)
    expect(calculateProgressiveTax(-1000, brackets)).toBe(0)
  })
})
