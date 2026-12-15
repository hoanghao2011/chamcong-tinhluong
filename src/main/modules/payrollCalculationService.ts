import { eq, and, lte, gte, desc, type InferSelectModel } from 'drizzle-orm'
import type { AppDb } from '../db/client'
import {
  employees,
  employeeAllowances,
  advances,
  attendanceDays,
  attendanceCodes,
  overtimeEntries,
  parameters,
  taxBrackets,
  formulaVersions,
  payrollComponents,
  payrollItems,
  payrollPeriods
} from '../db/schema'

type Employee = InferSelectModel<typeof employees>
import { evaluatePayroll, type PayrollComponentDef, type Scope } from '../formula-engine/evaluator'
import type { TaxBracket } from '../formula-engine/taxBracket'
import { getOrCreatePayrollPeriod } from './payrollPeriodService'
import { listAllowanceTypes } from './allowanceTypeService'
import { listHolidays } from './holidayService'
import { getEffectiveContract } from './contractService'

function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate()
}
function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

/** Lay gia tri tham so co hieu luc gan nhat (<=ngay chi dinh) cho tung ma, uu tien ban ghi moi nhat. */
async function getEffectiveParameters(db: AppDb, asOfDate: string): Promise<Record<string, number>> {
  const rows = await db.select().from(parameters).where(lte(parameters.effective_from, asOfDate)).all()
  const byCode = new Map<string, { effective_from: string; value: string }>()
  for (const row of rows) {
    const existing = byCode.get(row.code)
    if (!existing || row.effective_from > existing.effective_from) {
      byCode.set(row.code, row)
    }
  }
  const result: Record<string, number> = {}
  for (const [code, row] of byCode) {
    result[code] = Number(row.value)
  }
  return result
}

async function getEffectiveAllowances(
  db: AppDb,
  employeeId: string,
  asOfDate: string
): Promise<Record<string, number>> {
  const rows = await db
    .select()
    .from(employeeAllowances)
    .where(and(eq(employeeAllowances.employee_id, employeeId), lte(employeeAllowances.effective_from, asOfDate)))
    .all()
  const byCode = new Map<string, { effective_from: string; amount: number }>()
  for (const row of rows) {
    const existing = byCode.get(row.allowance_type_code)
    if (!existing || row.effective_from > existing.effective_from) {
      byCode.set(row.allowance_type_code, row)
    }
  }
  const result: Record<string, number> = {}
  for (const [code, row] of byCode) {
    result[code.toUpperCase()] = row.amount
  }
  return result
}

function isProbation(employee: Employee, asOfDate: string, ngayThuViec: number): boolean {
  if (employee.employment_type === 'PROBATION') return true
  if (employee.employment_type === 'OFFICIAL') return false
  // AUTO: so sanh so ngay da lam tinh den cuoi ky voi tham so NGAY_THU_VIEC
  const hired = new Date(employee.hired_date).getTime()
  const asOf = new Date(asOfDate).getTime()
  const daysWorked = Math.floor((asOf - hired) / (1000 * 60 * 60 * 24))
  return daysWorked < ngayThuViec
}

export type TaxContractType = 'TV' | 'XDTH' | 'KXDTH' | 'DUOI_3_THANG' | 'KHONG_HD'

export interface TaxContractInfo {
  loaiHd: TaxContractType
  hdDuoi3Thang: boolean
}

/**
 * Xac dinh loai hop dong dung cho thue TNCN (muc 4.3 "HD duoi 3 thang") dua tren
 * hop dong THAT dang hieu luc tai ngay chi dinh, khong phai chi dua vao employment_type.
 * Khong co HD hieu luc nao -> coi nhu "khong ky HDLD" (thuoc dien khau tru 10%).
 */
async function determineTaxContractInfo(
  db: AppDb,
  employee: Employee,
  asOfDate: string,
  laThuViec: boolean
): Promise<TaxContractInfo> {
  if (laThuViec) return { loaiHd: 'TV', hdDuoi3Thang: false }

  const contract = await getEffectiveContract(db, employee.id, asOfDate)
  if (!contract) return { loaiHd: 'KHONG_HD', hdDuoi3Thang: true }
  if (contract.contract_type === 'PROBATION') return { loaiHd: 'TV', hdDuoi3Thang: false }
  if (contract.duration_months != null && contract.duration_months < 3) {
    return { loaiHd: 'DUOI_3_THANG', hdDuoi3Thang: true }
  }
  return { loaiHd: contract.end_date ? 'XDTH' : 'KXDTH', hdDuoi3Thang: false }
}

export interface BuildScopeResult {
  scope: Scope
  warnings: string[]
  taxInfo: TaxContractInfo
}

/** Xay dung input scope day du cho 1 nhan vien trong 1 ky luong, tu du lieu da nhap. */
export async function buildEmployeeScope(
  db: AppDb,
  employee: Employee,
  periodId: string,
  year: number,
  month: number
): Promise<BuildScopeResult> {
  const warnings: string[] = []
  const totalDays = daysInMonth(year, month)
  const fromDate = `${year}-${pad2(month)}-01`
  const toDate = `${year}-${pad2(month)}-${pad2(totalDays)}`

  const params = await getEffectiveParameters(db, toDate)
  const employeeAllowanceValues = await getEffectiveAllowances(db, employee.id, toDate)

  // Mac dinh 0 cho MOI loai phu cap dang active, du nhan vien chua tung duoc gan
  // khoan do - tranh cong thuc (vd MIEN_THUE dung PC_COM+PC_DONG_PHUC+...) bi vo
  // toan bo vi 1 bien "khong ton tai" chi vi thieu du lieu, thay vi tinh nhu 0.
  const allAllowanceTypes = await listAllowanceTypes(db)
  const allowances: Record<string, number> = {}
  for (const type of allAllowanceTypes) {
    allowances[type.code.toUpperCase()] = 0
  }
  Object.assign(allowances, employeeAllowanceValues)

  const attInRange = await db
    .select()
    .from(attendanceDays)
    .where(
      and(eq(attendanceDays.employee_id, employee.id), gte(attendanceDays.date, fromDate), lte(attendanceDays.date, toDate))
    )
    .all()

  const allCodes = await db.select().from(attendanceCodes).all()
  const coeffByCode = new Map(allCodes.map((c) => [c.code, c]))

  const holidaysInRange = await listHolidays(db, year)
  const holidayDates = new Set(holidaysInRange.map((h) => h.date))

  let ngayCong = 0
  let ngayPhep = 0
  let ngayCheDo = 0
  let ngayCongLe = 0
  for (const entry of attInRange) {
    const coeff = coeffByCode.get(entry.code)
    if (!coeff) {
      warnings.push(`Mã chấm công "${entry.code}" (ngày ${entry.date}) không tồn tại trong danh mục, bỏ qua.`)
      continue
    }
    ngayCong += Number(coeff.cong_coeff)
    ngayPhep += Number(coeff.phep_coeff)
    ngayCheDo += Number(coeff.che_do_coeff)
    // Di lam vao ngay le (co trong danh muc Ngay le va ma cham cong la ngay cong
    // thuc te, cong_coeff > 0): tinh rieng de LUONG_CHINH ap he so x4, khong dong
    // vao NGAY_CONG goc vi bien do con duoc dung cho TY_LE_HUONG phu cap mien thue.
    if (holidayDates.has(entry.date) && Number(coeff.cong_coeff) > 0) {
      ngayCongLe += Number(coeff.cong_coeff)
    }
  }

  const overtime = await db.select().from(overtimeEntries).where(eq(overtimeEntries.period_id, periodId)).all()
  const employeeOvertime = overtime.filter((o) => o.employee_id === employee.id)
  const gioLamThem = employeeOvertime.reduce((sum, o) => sum + Number(o.hours), 0)

  const advance = await db
    .select()
    .from(advances)
    .where(and(eq(advances.employee_id, employee.id), eq(advances.period_id, periodId)))
    .get()

  const tongMucLuong = Object.values(allowances).reduce((sum, v) => sum + v, 0)
  const laThuViec = isProbation(employee, toDate, params.NGAY_THU_VIEC ?? 30)
  const taxInfo = await determineTaxContractInfo(db, employee, toDate, laThuViec)

  const scope: Scope = {
    ...params,
    ...allowances,
    NGAY_CONG: ngayCong,
    NGAY_CONG_LE: ngayCongLe,
    NGAY_PHEP: ngayPhep,
    NGAY_CHE_DO: ngayCheDo,
    GIO_LAM_THEM: gioLamThem,
    TONG_MUC_LUONG: tongMucLuong,
    LA_THU_VIEC: laThuViec ? 1 : 0,
    THAM_GIA_BH: employee.participate_insurance ? 1 : 0,
    SO_NPT: employee.dependents_count,
    TAM_UNG: advance?.tam_ung ?? 0,
    TRU_KHAC: advance?.tru_khac ?? 0,
    DOANH_SO: advance?.doanh_so ?? 0,
    PT_HOA_HONG: advance ? Number(advance.pt_hoa_hong) : 0,
    HOA_HONG_CO_DINH: advance?.hoa_hong_co_dinh ?? 0,
    LUONG_CHINH: allowances.LUONG_CHINH ?? 0,
    CU_TRU: employee.cu_tru ? 1 : 0,
    CO_CAM_KET_08: employee.co_cam_ket_08 ? 1 : 0,
    HD_DUOI_3_THANG: taxInfo.hdDuoi3Thang ? 1 : 0
  }

  return { scope, warnings, taxInfo }
}

export interface PayrollItemResult {
  employee_id: string
  employee_code: string
  full_name: string
  values: Scope
  warnings: string[]
  error?: string
  taxInfo?: TaxContractInfo
}

export interface CalculatePayrollResult {
  periodId: string
  formulaVersionId: string
  items: PayrollItemResult[]
}

async function getActiveFormulaVersion(db: AppDb): Promise<{ id: string } | null> {
  return (
    (await db
      .select({ id: formulaVersions.id })
      .from(formulaVersions)
      .where(eq(formulaVersions.is_active, true))
      .orderBy(desc(formulaVersions.effective_from))
      .get()) ?? null
  )
}

/**
 * Chay thu cong thuc luong cho TOAN BO nhan vien dang lam trong 1 ky (muc 8.6
 * "Chay thu"). KHONG ghi vao payroll_items - chi tra ve ket qua de xem truoc.
 */
export async function previewPayroll(db: AppDb, year: number, month: number): Promise<CalculatePayrollResult> {
  const period = await getOrCreatePayrollPeriod(db, year, month)
  const activeVersion = await getActiveFormulaVersion(db)
  if (!activeVersion) {
    throw new Error('Chưa có phiên bản công thức lương nào đang hoạt động.')
  }

  const components = await db
    .select()
    .from(payrollComponents)
    .where(eq(payrollComponents.version_id, activeVersion.id))
    .all()
  const componentDefs: PayrollComponentDef[] = components.map((c) => ({
    code: c.code,
    formula: c.formula,
    round_mode: c.round_mode,
    round_digits: c.round_digits
  }))

  const brackets = await db.select().from(taxBrackets).all()
  const taxBracketDefs: TaxBracket[] = brackets.map((b) => ({
    bac: b.bac,
    muc_tran: b.muc_tran,
    thue_suat: Number(b.thue_suat),
    tru_nhanh: b.tru_nhanh
  }))

  // Nhan vien da nghi viec van duoc tinh luong cho ky TRONG hoac TRUOC thang nghi viec
  // (van con cong thang do, can tra luong) - chi loai tu ky lien SAU thang nghi viec.
  // So sanh theo "nam-thang" (7 ky tu dau cua ISO date) thay vi co "resigned" cung,
  // tranh nhan vien bien mat khoi bang luong ngay khi vua danh dau nghi viec.
  const periodKey = `${year}-${pad2(month)}`
  const allEmployees = await db.select().from(employees).all()
  const activeEmployees = allEmployees.filter(
    (e) => !e.resigned || !e.resigned_date || e.resigned_date.slice(0, 7) >= periodKey
  )

  const items: PayrollItemResult[] = []
  for (const employee of activeEmployees.sort((a, b) => a.employee_code.localeCompare(b.employee_code))) {
    const { scope: inputScope, warnings, taxInfo } = await buildEmployeeScope(db, employee, period.id, year, month)
    try {
      const result = evaluatePayroll(componentDefs, inputScope, taxBracketDefs)
      items.push({
        employee_id: employee.id,
        employee_code: employee.employee_code,
        full_name: employee.full_name,
        values: result.values,
        warnings,
        taxInfo
      })
    } catch (err) {
      items.push({
        employee_id: employee.id,
        employee_code: employee.employee_code,
        full_name: employee.full_name,
        values: inputScope,
        warnings,
        error: err instanceof Error ? err.message : String(err)
      })
    }
  }

  return { periodId: period.id, formulaVersionId: activeVersion.id, items }
}

export type TaxCalculationMethod = 'LUY_TIEN' | 'KHAU_TRU_10' | 'KHONG_CU_TRU_20' | 'CAM_KET_08'

/** Xac dinh cach tinh thue TNCN (muc 3 dac ta thue) tu scope da tinh va thong tin hop dong. */
function determineTaxCalculationMethod(scope: Scope, taxInfo: TaxContractInfo): TaxCalculationMethod {
  if (!scope.CU_TRU) return 'KHONG_CU_TRU_20'
  const thuocDienKhauTru10 = scope.LA_THU_VIEC === 1 || taxInfo.hdDuoi3Thang
  if (thuocDienKhauTru10) {
    return scope.CO_CAM_KET_08 ? 'CAM_KET_08' : 'KHAU_TRU_10'
  }
  return 'LUY_TIEN'
}

export interface LockPayrollResult {
  ok: boolean
  error?: string
  savedCount?: number
}

/**
 * Chot (khoa) ky luong: chay lai cong thuc cho toan bo nhan vien, luu snapshot
 * vao payroll_items, roi danh dau ky la LOCKED. That bai toan bo (khong luu
 * mot phan) neu bat ky nhan vien nao tinh loi - tranh ban luong "nua vo".
 */
export async function lockPayrollPeriod(db: AppDb, year: number, month: number, userId?: string): Promise<LockPayrollResult> {
  const period = await getOrCreatePayrollPeriod(db, year, month)
  if (period.status === 'LOCKED') {
    return { ok: false, error: 'Kỳ lương đã khóa từ trước.' }
  }

  const preview = await previewPayroll(db, year, month)
  const failedItems = preview.items.filter((i) => i.error)
  if (failedItems.length > 0) {
    return {
      ok: false,
      error: `Có ${failedItems.length} nhân viên tính lương lỗi, không thể khóa kỳ: ${failedItems
        .map((i) => `${i.employee_code} (${i.error})`)
        .join('; ')}`
    }
  }

  for (const item of preview.items) {
    const existing = await db
      .select()
      .from(payrollItems)
      .where(and(eq(payrollItems.employee_id, item.employee_id), eq(payrollItems.period_id, preview.periodId)))
      .get()
    const snapshot_json = JSON.stringify(item.values)
    const loai_hd = item.taxInfo?.loaiHd
    const cach_tinh_thue = item.taxInfo ? determineTaxCalculationMethod(item.values, item.taxInfo) : undefined
    if (existing) {
      await db
        .update(payrollItems)
        .set({ snapshot_json, formula_version_id: preview.formulaVersionId, loai_hd, cach_tinh_thue })
        .where(eq(payrollItems.id, existing.id))
        .run()
    } else {
      await db
        .insert(payrollItems)
        .values({
          period_id: preview.periodId,
          employee_id: item.employee_id,
          snapshot_json,
          formula_version_id: preview.formulaVersionId,
          loai_hd,
          cach_tinh_thue
        })
        .run()
    }
  }

  await db
    .update(payrollPeriods)
    .set({ status: 'LOCKED', locked_at: new Date().toISOString(), locked_by: userId, formula_version_id: preview.formulaVersionId })
    .where(eq(payrollPeriods.id, preview.periodId))
    .run()

  return { ok: true, savedCount: preview.items.length }
}

export async function unlockPayrollPeriod(db: AppDb, year: number, month: number): Promise<{ ok: boolean; error?: string }> {
  const period = await db
    .select()
    .from(payrollPeriods)
    .where(and(eq(payrollPeriods.year, year), eq(payrollPeriods.month, month)))
    .get()
  if (!period) return { ok: false, error: 'Kỳ lương không tồn tại.' }
  if (period.status === 'OPEN') return { ok: false, error: 'Kỳ lương chưa khóa.' }

  await db
    .update(payrollPeriods)
    .set({ status: 'OPEN', locked_at: null, locked_by: null })
    .where(eq(payrollPeriods.id, period.id))
    .run()
  return { ok: true }
}

export interface LockedPayrollRow {
  employee_id: string
  employee_code: string
  full_name: string
  values: Scope
}

export async function getLockedPayroll(db: AppDb, year: number, month: number): Promise<LockedPayrollRow[]> {
  const period = await db
    .select()
    .from(payrollPeriods)
    .where(and(eq(payrollPeriods.year, year), eq(payrollPeriods.month, month)))
    .get()
  if (!period) return []

  const items = await db
    .select({
      employee_id: payrollItems.employee_id,
      snapshot_json: payrollItems.snapshot_json,
      employee_code: employees.employee_code,
      full_name: employees.full_name
    })
    .from(payrollItems)
    .innerJoin(employees, eq(payrollItems.employee_id, employees.id))
    .where(eq(payrollItems.period_id, period.id))
    .all()

  return items
    .sort((a, b) => a.employee_code.localeCompare(b.employee_code))
    .map((item) => ({
      employee_id: item.employee_id,
      employee_code: item.employee_code,
      full_name: item.full_name,
      values: JSON.parse(item.snapshot_json) as Scope
    }))
}
