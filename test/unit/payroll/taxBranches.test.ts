import { describe, it, expect } from 'vitest'
import { evaluatePayroll, type PayrollComponentDef } from '@main/formula-engine/evaluator'
import { DEFAULT_PARAMETERS, DEFAULT_PAYROLL_COMPONENTS, DEFAULT_TAX_BRACKETS } from '@main/seed/defaultData'

// Theo dac ta thue TNCN muc 8 (Ca kiem thu Quy 4/2026): tham so nam 2026 (giam tru
// 15,5 trieu, NPT 6,2 trieu, bieu 5 bac 5/10/20/30/35% tai moc 10/30/60/100 trieu,
// nguong khau tru 10% la 5 trieu).

const taxBrackets = DEFAULT_TAX_BRACKETS.map((b) => ({
  bac: b.bac,
  muc_tran: b.muc_tran,
  thue_suat: Number(b.thue_suat),
  tru_nhanh: b.tru_nhanh
}))

const components: PayrollComponentDef[] = DEFAULT_PAYROLL_COMPONENTS.map((c) => ({
  code: c.code,
  formula: c.formula,
  round_mode: c.round_mode,
  round_digits: c.round_digits
}))

function baseScope(overrides: Record<string, number>): Record<string, number> {
  const scope: Record<string, number> = {}
  for (const p of DEFAULT_PARAMETERS) scope[p.code] = Number(p.value)
  const defaults: Record<string, number> = {
    NGAY_CONG: 26,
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

describe('4 nhanh tinh thue TNCN (dac ta thue TNCN muc 3+8)', () => {
  it('NV A: HDLD dai han, cu tru, 0 NPT, luong 15tr -> luy tien, TNTT am nen thue = 0', () => {
    const scope = baseScope({
      TONG_MUC_LUONG: 15_000_000,
      LUONG_CHINH: 15_000_000,
      THAM_GIA_BH: 1,
      SO_NPT: 0
    })
    const result = evaluatePayroll(components, scope, taxBrackets)
    expect(result.values.BH_NLD).toBe(1_575_000)
    expect(result.values.THUE_TNCN).toBe(0)
  })

  it('NV B: HDLD khong thoi han, cu tru, 0 NPT, luong 30tr -> luy tien, TNTT 11.350.000 -> thue 635.000', () => {
    const scope = baseScope({
      TONG_MUC_LUONG: 30_000_000,
      LUONG_CHINH: 30_000_000,
      THAM_GIA_BH: 1,
      SO_NPT: 0
    })
    const result = evaluatePayroll(components, scope, taxBrackets)
    expect(result.values.BH_NLD).toBe(3_150_000)
    expect(result.values.TN_TINH_THUE).toBe(11_350_000)
    expect(result.values.THUE_TNCN).toBe(635_000)
  })

  it('NV C: HD 2 thang, cu tru, khong cam ket 08, thu nhap 6tr >= nguong 5tr -> khau tru 10% = 600.000', () => {
    const scope = baseScope({
      TONG_MUC_LUONG: 6_000_000,
      LUONG_CHINH: 6_000_000,
      HD_DUOI_3_THANG: 1
    })
    const result = evaluatePayroll(components, scope, taxBrackets)
    expect(result.values.THUE_TNCN).toBe(600_000)
  })

  it('NV C voi cam ket 08: thue = 0 du thuoc dien khau tru 10%', () => {
    const scope = baseScope({
      TONG_MUC_LUONG: 6_000_000,
      LUONG_CHINH: 6_000_000,
      HD_DUOI_3_THANG: 1,
      CO_CAM_KET_08: 1
    })
    const result = evaluatePayroll(components, scope, taxBrackets)
    expect(result.values.THUE_TNCN).toBe(0)
  })

  it('NV D: HD 2 thang, thu nhap 4tr duoi nguong 5tr -> khong khau tru', () => {
    const scope = baseScope({
      TONG_MUC_LUONG: 4_000_000,
      LUONG_CHINH: 4_000_000,
      HD_DUOI_3_THANG: 1
    })
    const result = evaluatePayroll(components, scope, taxBrackets)
    expect(result.values.THUE_TNCN).toBe(0)
  })

  it('Ca nhan khong cu tru: thue = 20% tren TNCT, khong giam tru gia canh', () => {
    const scope = baseScope({
      TONG_MUC_LUONG: 30_000_000,
      LUONG_CHINH: 30_000_000,
      THAM_GIA_BH: 1,
      SO_NPT: 2,
      CU_TRU: 0
    })
    const result = evaluatePayroll(components, scope, taxBrackets)
    expect(result.values.GIAM_TRU_GC).toBe(0)
    // TNCT = TONG_LUONG (khong co phu cap mien thue nen MIEN_THUE = 0) - BH_NLD
    expect(result.values.TN_TINH_THUE).toBe(result.values.TN_CHIU_THUE - result.values.BH_NLD)
    expect(result.values.THUE_TNCN).toBe(Math.round(result.values.TN_TINH_THUE * 0.2))
  })
})
