import { describe, it, expect } from 'vitest'
import { evaluatePayroll, validateFormulaConfig, type PayrollComponentDef } from '@main/formula-engine/evaluator'
import { FormulaValidationError } from '@main/formula-engine/parser'
import {
  DEFAULT_PARAMETERS,
  DEFAULT_PAYROLL_COMPONENTS,
  DEFAULT_TAX_BRACKETS,
  DEFAULT_ALLOWANCE_TYPES,
  buildKnownInputNames
} from '@main/seed/defaultData'

const taxBrackets = DEFAULT_TAX_BRACKETS.map((b) => ({
  bac: b.bac,
  muc_tran: b.muc_tran,
  thue_suat: Number(b.thue_suat),
  tru_nhanh: b.tru_nhanh
}))

function paramValue(code: string): number {
  const p = DEFAULT_PARAMETERS.find((x) => x.code === code)
  if (!p) throw new Error(`Thiếu tham số ${code} trong seed mặc định`)
  return Number(p.value)
}

const components: PayrollComponentDef[] = DEFAULT_PAYROLL_COMPONENTS.map((c) => ({
  code: c.code,
  formula: c.formula,
  round_mode: c.round_mode,
  round_digits: c.round_digits
}))

/** Scope nen voi tat ca tham so mac dinh, override tung ca theo du lieu bai kiem thu. */
function baseScope(overrides: Record<string, number>): Record<string, number> {
  const scope: Record<string, number> = {}
  for (const p of DEFAULT_PARAMETERS) {
    scope[p.code] = Number(p.value)
  }
  // mac dinh 0 cho cac bien dau vao, override tung ca se ghi de
  const defaults: Record<string, number> = {
    NGAY_CONG: 0,
    NGAY_CONG_LE: 0,
    NGAY_PHEP: 0,
    NGAY_CHE_DO: 0,
    GIO_LAM_THEM: 0,
    TONG_MUC_LUONG: 0,
    LUONG_CHINH: 0,
    PC_COM: 0,
    PC_DONG_PHUC: 0,
    PC_DIEN_THOAI: 0,
    PC_DI_LAI: 0,
    LA_THU_VIEC: 0,
    THAM_GIA_BH: 0,
    SO_NPT: 0,
    TAM_UNG: 0,
    TRU_KHAC: 0,
    DOANH_SO: 0,
    PT_HOA_HONG: 0,
    HOA_HONG_CO_DINH: 0,
    CU_TRU: 1,
    CO_CAM_KET_08: 0,
    HD_DUOI_3_THANG: 0
  }
  return { ...scope, ...defaults, ...overrides }
}

describe('Ca kiem thu 1: NV chinh thuc, co BH, co nguoi phu thuoc', () => {
  it('khop tung dong theo de bai', () => {
    const scope = baseScope({
      TONG_MUC_LUONG: 20_000_000,
      LUONG_CHINH: 5_500_000,
      PC_COM: 1_820_000,
      PC_DONG_PHUC: 400_000,
      PC_DIEN_THOAI: 300_000,
      PC_DI_LAI: 900_000,
      THAM_GIA_BH: 1,
      SO_NPT: 1,
      NGAY_CONG: 21.5,
      TAM_UNG: 2_000_000
    })
    const result = evaluatePayroll(components, scope, taxBrackets)
    expect(result.values.LUONG_CONG).toBe(16_538_462)
    expect(result.values.BH_NLD).toBe(577_500)
    expect(result.values.BH_DN).toBe(1_182_500)
    expect(result.values.MIEN_THUE).toBe(2_828_077)
    expect(result.values.TN_CHIU_THUE).toBe(13_710_385)
    expect(result.values.THUE_TNCN).toBe(0)
    expect(result.values.THUC_NHAN).toBe(13_960_962)
  })
})

describe('Ca kiem thu 2: NV chinh thuc + hoa hong', () => {
  it('khop gross va thuc nhan', () => {
    const scope = baseScope({
      TONG_MUC_LUONG: 11_000_000,
      LUONG_CHINH: 5_500_000,
      PC_COM: 1_820_000,
      PC_DONG_PHUC: 400_000,
      PC_DIEN_THOAI: 300_000,
      PC_DI_LAI: 900_000,
      THAM_GIA_BH: 1,
      SO_NPT: 0,
      NGAY_CONG: 21,
      NGAY_PHEP: 1,
      DOANH_SO: 120_000_000,
      PT_HOA_HONG: 1
    })
    const result = evaluatePayroll(components, scope, taxBrackets)
    expect(result.values.TONG_LUONG).toBe(10_507_692)
    expect(result.values.THUE_TNCN).toBe(0)
    expect(result.values.THUC_NHAN).toBe(9_930_192)
  })
})

describe('Ca kiem thu 3: NV thu viec, khong BH', () => {
  it('khop luong cong, lam them, gross, thue, thuc nhan', () => {
    const scope = baseScope({
      TONG_MUC_LUONG: 8_820_000,
      LUONG_CHINH: 5_000_000,
      PC_COM: 1_820_000,
      PC_DI_LAI: 500_000,
      THAM_GIA_BH: 0,
      LA_THU_VIEC: 1,
      NGAY_CONG: 22,
      GIO_LAM_THEM: 2,
      TAM_UNG: 1_000_000,
      TRU_KHAC: 200_000
    })
    const result = evaluatePayroll(components, scope, taxBrackets)
    expect(result.values.LUONG_CONG).toBe(6_343_615)
    expect(result.values.LUONG_LAM_THEM).toBe(127_212)
    expect(result.values.TONG_LUONG).toBe(6_470_827)
    expect(result.values.THUE_TNCN).toBe(647_083)
    expect(result.values.THUC_NHAN).toBe(4_623_744)
  })
})

describe('Ca kiem thu 8: doi CONG_CHUAN tu 26 thanh 24', () => {
  it('luong ngay = 833.333,33 khi TONG_MUC_LUONG = 20.000.000', () => {
    const scope = baseScope({ TONG_MUC_LUONG: 20_000_000, CONG_CHUAN: 24 })
    const result = evaluatePayroll(components, scope, taxBrackets)
    expect(result.values.LUONG_NGAY).toBeCloseTo(833_333.33, 1)
  })
})

describe('Ca kiem thu 9: them khoan THUONG_CC', () => {
  it('cong vao TONG_LUONG, NV du cong duoc cong 500.000', () => {
    const extended: PayrollComponentDef[] = [
      ...components.filter((c) => c.code !== 'TONG_LUONG'),
      {
        code: 'THUONG_CC',
        formula: 'IF(NGAY_CONG >= CONG_CHUAN, 500000, 0)',
        round_mode: 'NONE',
        round_digits: 0
      },
      {
        code: 'TONG_LUONG',
        formula: 'LUONG_CONG + LUONG_CHE_DO + LUONG_LAM_THEM + HOA_HONG + THUONG_CC',
        round_mode: 'ROUND',
        round_digits: 0
      }
    ]
    const scopeDu = baseScope({ TONG_MUC_LUONG: 20_000_000, NGAY_CONG: 26 })
    const resultDu = evaluatePayroll(extended, scopeDu, taxBrackets)
    expect(resultDu.values.THUONG_CC).toBe(500_000)

    const scopeThieu = baseScope({ TONG_MUC_LUONG: 20_000_000, NGAY_CONG: 20 })
    const resultThieu = evaluatePayroll(extended, scopeThieu, taxBrackets)
    expect(resultThieu.values.THUONG_CC).toBe(0)
  })
})

describe('Ca kiem thu 10: cong thuc vong lap bi tu choi', () => {
  it('bao loi vong lap, khong cho luu', () => {
    const cyclic: PayrollComponentDef[] = [
      { code: 'A', formula: 'B + 1', round_mode: 'NONE', round_digits: 0 },
      { code: 'B', formula: 'A - 1', round_mode: 'NONE', round_digits: 0 }
    ]
    const knownNames = buildKnownInputNames(DEFAULT_ALLOWANCE_TYPES.map((a) => a.code))
    expect(() => validateFormulaConfig(cyclic, knownNames, taxBrackets)).toThrow(FormulaValidationError)
    expect(() => validateFormulaConfig(cyclic, knownNames, taxBrackets)).toThrow(/vòng lặp/)
  })
})

describe('Ca kiem thu 11: bien khong ton tai hoac ham la bi tu choi', () => {
  const knownNames = buildKnownInputNames(DEFAULT_ALLOWANCE_TYPES.map((a) => a.code))

  it('bien khong ton tai bi tu choi khi validate', () => {
    const bad: PayrollComponentDef[] = [
      { code: 'X', formula: 'BIEN_LA_KHONG_TON_TAI + 1', round_mode: 'NONE', round_digits: 0 }
    ]
    expect(() => validateFormulaConfig(bad, knownNames, taxBrackets)).toThrow(FormulaValidationError)
  })

  it('ham la (process_exit) bi tu choi khi evaluate', () => {
    const bad: PayrollComponentDef[] = [
      { code: 'X', formula: 'PROCESS_EXIT(1)', round_mode: 'NONE', round_digits: 0 }
    ]
    const scope = baseScope({})
    expect(() => evaluatePayroll(bad, scope, taxBrackets)).toThrow()
  })
})
