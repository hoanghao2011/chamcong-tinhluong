import { and, desc, eq, gte, lte } from 'drizzle-orm'
import type { AppDb } from '../db/client'
import { employees, payrollItems, payrollPeriods, taxReturns } from '../db/schema'
import type { Scope } from '../formula-engine/evaluator'

/** Tu quy 3/2026 (01/07/2026) tro di dung mau TT89, truoc do dung mau TT80 (muc 1). */
const TT89_EFFECTIVE_YEAR = 2026
const TT89_EFFECTIVE_QUARTER = 3

export type TaxFormCode = 'TT80' | 'TT89'

export function determineTaxForm(year: number, quarter: number): TaxFormCode {
  if (year > TT89_EFFECTIVE_YEAR) return 'TT89'
  if (year === TT89_EFFECTIVE_YEAR && quarter >= TT89_EFFECTIVE_QUARTER) return 'TT89'
  return 'TT80'
}

export function monthsOfQuarter(quarter: number): number[] {
  const firstMonth = (quarter - 1) * 3 + 1
  return [firstMonth, firstMonth + 1, firstMonth + 2]
}

interface EmployeeQuarterAgg {
  employee_id: string
  employee_code: string
  full_name: string
  tax_code: string | null
  cu_tru: boolean
  months: Array<{
    month: number
    loai_hd: string | null
    cach_tinh_thue: string | null
    cu_tru: boolean
    values: Scope
  }>
}

export interface QuarterlyDetailRow {
  employee_id: string
  employee_code: string
  full_name: string
  tax_code: string | null
  cu_tru: boolean
  loai_hd: string | null
  cach_tinh_thue: string | null
  tong_thu_nhap: number
  khoan_khong_tinh_tnct: number
  tnct: number
  bh_nld: number
  giam_tru: number
  tntt: number
  thue_da_khau_tru: number
  by_month: Record<number, { tong_thu_nhap: number; thue_da_khau_tru: number }>
  has_tax_code: boolean
  /** True neu MOI thang khau tru 10% trong quy deu co TONG_LUONG duoi nguong TV_THUE_MIN
   * (muc 1 dac ta thue: "tu nguong 5.000.000 d/lan chi tra tro len"). Dung de biet canh bao
   * KHAU_TRU_10_ZERO co dang chi ra truong hop that su bat thuong hay khong. */
  khauTru10AllBelowThreshold: boolean
}

export interface QuarterlyIndicators {
  // [15]-[19]
  i15_tong_so_nld: number
  i16_cu_tru_co_hdld: number
  i17_tong_da_khau_tru: number
  i18_cu_tru: number
  i19_khong_cu_tru: number
  // [20]-[23]
  i20_tong_tnct: number
  i21_tnct_cu_tru: number
  i22_tnct_khong_cu_tru: number
  i23_tnct_phi_bh: number
  // [24]-[28]
  i24_tong_mien: number
  i25_mien_dau_khi: number
  i26_mien_khoa_hoc_cn: number
  i27_mien_chuyen_gia_khoi_nghiep: number
  i28_mien_khac: number
  // [29]-[34]
  i29_tong_tnct_khau_tru: number
  i30_tnct_khau_tru_cu_tru: number
  i31_tnct_khau_tru_khong_cu_tru: number
  i32_tntt: number
  i33_tntt_cu_tru: number
  i34_tntt_khong_cu_tru: number
  // [35]
  i35_thue_phai_khau_tru: number
  // [36]-[41]
  i36_tong_mien_thue: number
  i37_mien_thue_nhan_luc_so: number
  i38_mien_thue_nhan_luc_so_thuc_te: number
  i39_mien_thue_khac_1: number
  i40_mien_thue_khac_1_thuc_te: number
  i41_mien_thue_khac_2: number
  // [42]-[45]
  i42_tong_da_khau_tru_thue: number
  i43_da_khau_tru_cu_tru: number
  i44_da_khau_tru_khong_cu_tru: number
  i45_da_khau_tru_phi_bh: number
}

export interface QuarterlyWarning {
  code: string
  message: string
}

export interface QuarterlyTaxResult {
  year: number
  quarter: number
  months: number[]
  formCode: TaxFormCode
  lockedMonths: number[]
  unlockedMonths: number[]
  indicators: QuarterlyIndicators
  details: QuarterlyDetailRow[]
  warnings: QuarterlyWarning[]
}

function num(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : 0
}

/** Gom snapshot payroll_items cua cac thang trong quy, theo tung nhan vien (muc 4.3: "tinh theo tong 3 thang"). */
async function aggregateQuarter(
  db: AppDb,
  year: number,
  months: number[]
): Promise<{ byEmployee: Map<string, EmployeeQuarterAgg>; lockedMonths: number[]; unlockedMonths: number[] }> {
  const periods = await db
    .select()
    .from(payrollPeriods)
    .where(and(eq(payrollPeriods.year, year), gte(payrollPeriods.month, months[0]), lte(payrollPeriods.month, months[2])))
    .all()
  const periodsByMonth = new Map(periods.map((p) => [p.month, p]))

  const lockedMonths: number[] = []
  const unlockedMonths: number[] = []
  for (const m of months) {
    const p = periodsByMonth.get(m)
    if (p && p.status === 'LOCKED') lockedMonths.push(m)
    else unlockedMonths.push(m)
  }

  const allEmployees = await db.select().from(employees).all()
  const employeeById = new Map(allEmployees.map((e) => [e.id, e]))

  const byEmployee = new Map<string, EmployeeQuarterAgg>()
  for (const m of months) {
    const period = periodsByMonth.get(m)
    if (!period || period.status !== 'LOCKED') continue
    const items = await db.select().from(payrollItems).where(eq(payrollItems.period_id, period.id)).all()
    for (const item of items) {
      const employee = employeeById.get(item.employee_id)
      if (!employee) continue
      const values = JSON.parse(item.snapshot_json) as Scope
      let agg = byEmployee.get(item.employee_id)
      if (!agg) {
        agg = {
          employee_id: employee.id,
          employee_code: employee.employee_code,
          full_name: employee.full_name,
          tax_code: employee.tax_code,
          cu_tru: employee.cu_tru,
          months: []
        }
        byEmployee.set(item.employee_id, agg)
      }
      agg.months.push({
        month: m,
        loai_hd: item.loai_hd,
        cach_tinh_thue: item.cach_tinh_thue,
        cu_tru: values.CU_TRU !== 0,
        values
      })
    }
  }

  return { byEmployee, lockedMonths, unlockedMonths }
}

/** Dong goi tung dong nguoi lao dong theo muc 4.6, cong don 3 thang trong quy. */
function buildDetailRows(byEmployee: Map<string, EmployeeQuarterAgg>): QuarterlyDetailRow[] {
  const rows: QuarterlyDetailRow[] = []
  for (const agg of byEmployee.values()) {
    if (agg.months.length === 0) continue
    const tongThuNhap = agg.months.reduce((s, m) => s + num(m.values.TONG_LUONG), 0)
    if (tongThuNhap <= 0) continue

    const khoanKhongTinh = agg.months.reduce((s, m) => s + num(m.values.MIEN_THUE), 0)
    const tnct = agg.months.reduce((s, m) => s + num(m.values.TN_CHIU_THUE), 0)
    const bhNld = agg.months.reduce((s, m) => s + num(m.values.BH_NLD), 0)
    const giamTru = agg.months.reduce((s, m) => s + num(m.values.GIAM_TRU_GC), 0)
    const tntt = agg.months.reduce((s, m) => s + num(m.values.TN_TINH_THUE), 0)
    const thueDaKhauTru = agg.months.reduce((s, m) => s + num(m.values.THUE_TNCN), 0)

    // Loai HD / cach tinh thue dai dien: lay thang gan nhat trong quy co du lieu
    // (hop dong co the thay doi giua cac thang, vi du het han - muc Problem Solving).
    const lastMonth = [...agg.months].sort((a, b) => a.month - b.month)[agg.months.length - 1]

    const byMonth: Record<number, { tong_thu_nhap: number; thue_da_khau_tru: number }> = {}
    for (const m of agg.months) {
      byMonth[m.month] = { tong_thu_nhap: num(m.values.TONG_LUONG), thue_da_khau_tru: num(m.values.THUE_TNCN) }
    }

    // Nguong khau tru 10% (TV_THUE_MIN) ap dung THEO TUNG LAN CHI TRA (moi thang), khong
    // phai tong ca quy - mot thang 6tr va mot thang 2tr khong duoc gop lai thanh 8tr.
    const khauTru10Months = agg.months.filter((m) => m.cach_tinh_thue === 'KHAU_TRU_10')
    const khauTru10AllBelowThreshold =
      khauTru10Months.length > 0 &&
      khauTru10Months.every((m) => num(m.values.TONG_LUONG) < num(m.values.TV_THUE_MIN))

    rows.push({
      employee_id: agg.employee_id,
      employee_code: agg.employee_code,
      full_name: agg.full_name,
      tax_code: agg.tax_code,
      cu_tru: lastMonth.cu_tru,
      loai_hd: lastMonth.loai_hd,
      cach_tinh_thue: lastMonth.cach_tinh_thue,
      tong_thu_nhap: tongThuNhap,
      khoan_khong_tinh_tnct: khoanKhongTinh,
      tnct,
      bh_nld: bhNld,
      giam_tru: giamTru,
      tntt,
      thue_da_khau_tru: thueDaKhauTru,
      by_month: byMonth,
      has_tax_code: Boolean(agg.tax_code && agg.tax_code.trim()),
      khauTru10AllBelowThreshold
    })
  }
  return rows.sort((a, b) => a.employee_code.localeCompare(b.employee_code))
}

/** Tinh cac chi tieu [15]-[45] mau TT89 (muc 4.3) tu bang chi tiet theo nhan vien. */
function computeIndicators(details: QuarterlyDetailRow[]): QuarterlyIndicators {
  const i15 = details.length

  // [16]: cu tru va co HDLD tu 3 thang tro len (khong tinh HD duoi 3 thang / thu viec / khong HD).
  const i16 = details.filter((d) => d.cu_tru && d.cach_tinh_thue === 'LUY_TIEN').length

  const khauTruRows = details.filter((d) => d.thue_da_khau_tru > 0)
  const i18 = khauTruRows.filter((d) => d.cu_tru).length
  const i19 = khauTruRows.filter((d) => !d.cu_tru).length
  const i17 = i18 + i19

  const cuTruRows = details.filter((d) => d.cu_tru)
  const khongCuTruRows = details.filter((d) => !d.cu_tru)
  const i21 = cuTruRows.reduce((s, d) => s + d.tnct, 0)
  const i22 = khongCuTruRows.reduce((s, d) => s + d.tnct, 0)
  const i20 = i21 + i22

  const i23 = 0 // nhap tay, muc 4.3

  const i25 = 0
  const i26 = 0
  const i27 = 0
  const i28 = 0 // thu_nhap_mien chua co cot rieng trong snapshot hien tai, de 0 cho sua tay
  const i24 = i25 + i26 + i27 + i28

  // [29]-[31]: TNCT cua nhung nguoi DA BI KHAU TRU THUE trong ky (muc 4.3 "*").
  const i30 = khauTruRows.filter((d) => d.cu_tru).reduce((s, d) => s + d.tnct, 0)
  const i31 = khauTruRows.filter((d) => !d.cu_tru).reduce((s, d) => s + d.tnct, 0)
  const i29 = i30 + i31

  const i33 = khauTruRows.filter((d) => d.cu_tru).reduce((s, d) => s + d.tntt, 0)
  const i34 = khauTruRows.filter((d) => !d.cu_tru).reduce((s, d) => s + d.tntt, 0)
  const i32 = i33 + i34

  const i35 = details.reduce((s, d) => s + d.thue_da_khau_tru, 0)

  const i37 = 0
  const i38 = 0
  const i39 = 0
  const i40 = 0
  const i41 = 0
  const i36 = i38 + i40 + i41

  const i43 = cuTruRows.reduce((s, d) => s + d.thue_da_khau_tru, 0)
  const i44 = khongCuTruRows.reduce((s, d) => s + d.thue_da_khau_tru, 0)
  const i42 = i43 + i44

  const i45 = 0

  return {
    i15_tong_so_nld: i15,
    i16_cu_tru_co_hdld: i16,
    i17_tong_da_khau_tru: i17,
    i18_cu_tru: i18,
    i19_khong_cu_tru: i19,
    i20_tong_tnct: i20,
    i21_tnct_cu_tru: i21,
    i22_tnct_khong_cu_tru: i22,
    i23_tnct_phi_bh: i23,
    i24_tong_mien: i24,
    i25_mien_dau_khi: i25,
    i26_mien_khoa_hoc_cn: i26,
    i27_mien_chuyen_gia_khoi_nghiep: i27,
    i28_mien_khac: i28,
    i29_tong_tnct_khau_tru: i29,
    i30_tnct_khau_tru_cu_tru: i30,
    i31_tnct_khau_tru_khong_cu_tru: i31,
    i32_tntt: i32,
    i33_tntt_cu_tru: i33,
    i34_tntt_khong_cu_tru: i34,
    i35_thue_phai_khau_tru: i35,
    i36_tong_mien_thue: i36,
    i37_mien_thue_nhan_luc_so: i37,
    i38_mien_thue_nhan_luc_so_thuc_te: i38,
    i39_mien_thue_khac_1: i39,
    i40_mien_thue_khac_1_thuc_te: i40,
    i41_mien_thue_khac_2: i41,
    i42_tong_da_khau_tru_thue: i42,
    i43_da_khau_tru_cu_tru: i43,
    i44_da_khau_tru_khong_cu_tru: i44,
    i45_da_khau_tru_phi_bh: i45
  }
}

/** Canh bao theo muc 4.5, khong chan xuat. */
function buildWarnings(
  indicators: QuarterlyIndicators,
  details: QuarterlyDetailRow[],
  unlockedMonths: number[]
): QuarterlyWarning[] {
  const warnings: QuarterlyWarning[] = []
  if (unlockedMonths.length > 0) {
    warnings.push({
      code: 'UNLOCKED_MONTH',
      message: `Quý có ${unlockedMonths.length} tháng chưa khóa bảng lương (tháng ${unlockedMonths.join(', ')}), số liệu chỉ gồm các tháng đã khóa.`
    })
  }
  if (indicators.i16_cu_tru_co_hdld > indicators.i15_tong_so_nld) {
    warnings.push({ code: 'I16_GT_I15', message: 'Chỉ tiêu [16] lớn hơn [15].' })
  }
  if (indicators.i23_tnct_phi_bh > indicators.i20_tong_tnct) {
    warnings.push({ code: 'I23_GT_I20', message: 'Chỉ tiêu [23] lớn hơn [20].' })
  }
  if (indicators.i42_tong_da_khau_tru_thue !== 0) {
    if (indicators.i42_tong_da_khau_tru_thue >= indicators.i29_tong_tnct_khau_tru && indicators.i29_tong_tnct_khau_tru !== 0) {
      warnings.push({ code: 'I42_GE_I29', message: 'Chỉ tiêu [42] lớn hơn hoặc bằng [29], cần kiểm tra lại.' })
    }
    if (indicators.i42_tong_da_khau_tru_thue >= indicators.i32_tntt && indicators.i32_tntt !== 0) {
      warnings.push({ code: 'I42_GE_I32', message: 'Chỉ tiêu [42] lớn hơn hoặc bằng [32], cần kiểm tra lại.' })
    }
  }
  for (const d of details) {
    if (d.cu_tru && d.cach_tinh_thue === 'LUY_TIEN' && d.tntt > 0 && d.thue_da_khau_tru === 0) {
      warnings.push({
        code: 'TNTT_NO_TAX',
        message: `${d.employee_code} - ${d.full_name}: có thu nhập tính thuế > 0 nhưng chưa khấu trừ thuế, cần kiểm tra lại.`
      })
    }
    if (
      d.cach_tinh_thue === 'KHAU_TRU_10' &&
      d.thue_da_khau_tru === 0 &&
      d.tong_thu_nhap > 0 &&
      !d.khauTru10AllBelowThreshold
    ) {
      warnings.push({
        code: 'KHAU_TRU_10_ZERO',
        message: `${d.employee_code} - ${d.full_name}: thuộc diện khấu trừ 10% nhưng không bị khấu trừ dù có tháng thu nhập đạt ngưỡng, cần kiểm tra lại.`
      })
    }
    if (!d.has_tax_code) {
      warnings.push({
        code: 'MISSING_TAX_CODE',
        message: `${d.employee_code} - ${d.full_name}: thiếu mã số thuế cá nhân.`
      })
    }
  }
  return warnings
}

/** Lap so lieu to khai 05/KK-TNCN theo quy (muc 4), chi doc tu bang luong da khoa. */
export async function buildQuarterlyTaxResult(db: AppDb, year: number, quarter: number): Promise<QuarterlyTaxResult> {
  const months = monthsOfQuarter(quarter)
  const { byEmployee, lockedMonths, unlockedMonths } = await aggregateQuarter(db, year, months)
  const details = buildDetailRows(byEmployee)
  const indicators = computeIndicators(details)
  const warnings = buildWarnings(indicators, details, unlockedMonths)

  return {
    year,
    quarter,
    months,
    formCode: determineTaxForm(year, quarter),
    lockedMonths,
    unlockedMonths,
    indicators,
    details,
    warnings
  }
}

export interface SavedTaxReturn {
  id: string
  year: number
  quarter: number
  formCode: TaxFormCode
  lanKhai: number
  indicators: QuarterlyIndicators
  ngayNop: string
  createdAt: string
}

/** Lay ban da nop GAN NHAT (lan khai cao nhat) cua 1 quy, neu co (muc 4.7). */
export async function getLastTaxReturn(db: AppDb, year: number, quarter: number): Promise<SavedTaxReturn | null> {
  const row = await db
    .select()
    .from(taxReturns)
    .where(and(eq(taxReturns.year, year), eq(taxReturns.quarter, quarter)))
    .orderBy(desc(taxReturns.lan_khai))
    .get()
  if (!row) return null
  return {
    id: row.id,
    year: row.year,
    quarter: row.quarter,
    formCode: row.form_code,
    lanKhai: row.lan_khai,
    indicators: JSON.parse(row.indicators_json) as QuarterlyIndicators,
    ngayNop: row.ngay_nop,
    createdAt: row.created_at
  }
}

/** Luu snapshot ban da nop (nut "Luu ban da nop", muc 4.7): lan khai tu dong tang tiep theo. */
export async function saveTaxReturn(
  db: AppDb,
  year: number,
  quarter: number,
  formCode: TaxFormCode,
  indicators: QuarterlyIndicators,
  ngayNop: string,
  userId?: string
): Promise<SavedTaxReturn> {
  const last = await getLastTaxReturn(db, year, quarter)
  const lanKhai = last ? last.lanKhai + 1 : 0
  const indicators_json = JSON.stringify(indicators)
  const inserted = await db
    .insert(taxReturns)
    .values({ year, quarter, form_code: formCode, lan_khai: lanKhai, indicators_json, ngay_nop: ngayNop, created_by: userId })
    .returning()
    .get()
  return {
    id: inserted.id,
    year: inserted.year,
    quarter: inserted.quarter,
    formCode: inserted.form_code,
    lanKhai: inserted.lan_khai,
    indicators: JSON.parse(inserted.indicators_json) as QuarterlyIndicators,
    ngayNop: inserted.ngay_nop,
    createdAt: inserted.created_at
  }
}

export interface IndicatorDiff {
  key: string
  savedValue: number
  currentValue: number
}

/** So sanh so lieu hien tai voi ban da nop gan nhat (muc 4.7 "khai bo sung"). */
export function diffIndicators(saved: QuarterlyIndicators, current: QuarterlyIndicators): IndicatorDiff[] {
  const diffs: IndicatorDiff[] = []
  for (const key of Object.keys(current) as Array<keyof QuarterlyIndicators>) {
    if (saved[key] !== current[key]) {
      diffs.push({ key, savedValue: saved[key], currentValue: current[key] })
    }
  }
  return diffs
}
