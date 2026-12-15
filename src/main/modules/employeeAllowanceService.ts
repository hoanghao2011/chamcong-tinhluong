import { eq, and, desc } from 'drizzle-orm'
import type { AppDb } from '../db/client'
import { getRawSqlite } from '../db/client'
import { employeeAllowances, allowanceTypes } from '../db/schema'
import { getCurrentParameterValues } from './parameterService'

export interface EmployeeAllowanceRow {
  id: string
  allowance_type_code: string
  allowance_type_name: string
  amount: number
  effective_from: string
  contract_appendix_id: string | null
}

/** Toan bo lich su phu cap cua 1 nhan vien, moi loai nhom lai, moi nhom sap theo effective_from giam dan. */
export async function listEmployeeAllowances(db: AppDb, employeeId: string): Promise<EmployeeAllowanceRow[]> {
  const rows = await db
    .select({
      id: employeeAllowances.id,
      allowance_type_code: employeeAllowances.allowance_type_code,
      amount: employeeAllowances.amount,
      effective_from: employeeAllowances.effective_from,
      contract_appendix_id: employeeAllowances.contract_appendix_id,
      allowance_type_name: allowanceTypes.name
    })
    .from(employeeAllowances)
    .leftJoin(allowanceTypes, eq(employeeAllowances.allowance_type_code, allowanceTypes.code))
    .where(eq(employeeAllowances.employee_id, employeeId))
    .orderBy(desc(employeeAllowances.effective_from))
    .all()

  return rows.map((r) => ({ ...r, allowance_type_name: r.allowance_type_name ?? r.allowance_type_code }))
}

/** Gia tri hieu luc hien hanh (<=hom nay) cho moi loai phu cap cua 1 nhan vien. */
export async function getCurrentEmployeeAllowances(db: AppDb, employeeId: string): Promise<Record<string, number>> {
  const today = new Date().toISOString().slice(0, 10)
  const rows = await db.select().from(employeeAllowances).where(eq(employeeAllowances.employee_id, employeeId)).all()
  const byCode = new Map<string, { effective_from: string; amount: number }>()
  for (const r of rows.filter((r) => r.effective_from <= today)) {
    const existing = byCode.get(r.allowance_type_code)
    if (!existing || r.effective_from > existing.effective_from) byCode.set(r.allowance_type_code, r)
  }
  const result: Record<string, number> = {}
  for (const [code, r] of byCode) result[code] = r.amount
  return result
}

export interface EmployeeAllowanceInput {
  allowance_type_code: string
  amount: number
  effective_from: string
  contract_appendix_id?: string
}

export interface SetAllowanceResult {
  ok: boolean
  error?: string
  id?: string
}

export async function setEmployeeAllowance(
  db: AppDb,
  employeeId: string,
  input: EmployeeAllowanceInput
): Promise<SetAllowanceResult> {
  const existing = await db
    .select()
    .from(employeeAllowances)
    .where(
      and(
        eq(employeeAllowances.employee_id, employeeId),
        eq(employeeAllowances.allowance_type_code, input.allowance_type_code),
        eq(employeeAllowances.effective_from, input.effective_from)
      )
    )
    .get()

  if (existing) {
    return {
      ok: false,
      error: `Khoản "${input.allowance_type_code}" đã có giá trị hiệu lực từ ngày ${input.effective_from}`
    }
  }

  const created = await db
    .insert(employeeAllowances)
    .values({ employee_id: employeeId, ...input })
    .returning({ id: employeeAllowances.id })
    .get()
  return { ok: true, id: created.id }
}

export async function updateEmployeeAllowance(
  db: AppDb,
  id: string,
  input: EmployeeAllowanceInput
): Promise<SetAllowanceResult> {
  const current = await db.select().from(employeeAllowances).where(eq(employeeAllowances.id, id)).get()
  if (!current) {
    return { ok: false, error: 'Khoản phụ cấp không tồn tại' }
  }

  const existing = await db
    .select()
    .from(employeeAllowances)
    .where(
      and(
        eq(employeeAllowances.employee_id, current.employee_id),
        eq(employeeAllowances.allowance_type_code, input.allowance_type_code),
        eq(employeeAllowances.effective_from, input.effective_from)
      )
    )
    .all()
  if (existing.some((r) => r.id !== id)) {
    return {
      ok: false,
      error: `Khoản "${input.allowance_type_code}" đã có giá trị hiệu lực từ ngày ${input.effective_from}`
    }
  }

  await db.update(employeeAllowances).set(input).where(eq(employeeAllowances.id, id)).run()
  return { ok: true, id }
}

export async function deleteEmployeeAllowance(db: AppDb, id: string): Promise<void> {
  await db.delete(employeeAllowances).where(eq(employeeAllowances.id, id)).run()
}

/**
 * Thu tu chia luong thoa thuan thanh 8 khoan, dung voi cach tinh trong SALARY_MATA:
 * tru dan tung khoan theo tran, khoan cuoi (Nha o) nhan toan bo phan con lai (co the am
 * neu luong CB da vuot qua luong thoa thuan - de nguyen am, UI se bao loi truoc khi luu).
 */
export const AGREED_SALARY_SPLIT_ORDER = [
  'PC_COM',
  'PC_DONG_PHUC',
  'PC_DIEN_THOAI',
  'PC_DI_LAI',
  'LUONG_CONG_VIEC',
  'PC_TRACH_NHIEM'
] as const

export const AGREED_SALARY_SPLIT_CAP_PARAM: Record<(typeof AGREED_SALARY_SPLIT_ORDER)[number], string> = {
  PC_COM: 'TRAN_PC_COM',
  PC_DONG_PHUC: 'TRAN_PC_DONG_PHUC',
  PC_DIEN_THOAI: 'TRAN_PC_DIEN_THOAI',
  PC_DI_LAI: 'TRAN_PC_DI_LAI',
  LUONG_CONG_VIEC: 'TRAN_PC_LUONG_CONG_VIEC',
  PC_TRACH_NHIEM: 'TRAN_PC_TRACH_NHIEM'
}

export interface AgreedSalarySplitResult {
  LUONG_CHINH: number
  PC_COM: number
  PC_DONG_PHUC: number
  PC_DIEN_THOAI: number
  PC_DI_LAI: number
  LUONG_CONG_VIEC: number
  PC_TRACH_NHIEM: number
  PC_NHA_O: number
}

/** Tinh thuan tuy (khong dung DB) de de test: chia luong thoa thuan tru luong CB thanh 7 khoan con lai. */
export function splitAgreedSalary(
  agreedSalary: number,
  baseSalary: number,
  caps: Record<string, number>
): AgreedSalarySplitResult {
  let remaining = agreedSalary - baseSalary
  const result: Partial<AgreedSalarySplitResult> = { LUONG_CHINH: baseSalary }
  for (const code of AGREED_SALARY_SPLIT_ORDER) {
    const cap = caps[AGREED_SALARY_SPLIT_CAP_PARAM[code]] ?? 0
    const amount = Math.max(0, Math.min(remaining, cap))
    result[code] = amount
    remaining -= amount
  }
  result.PC_NHA_O = Math.max(0, remaining)
  return result as AgreedSalarySplitResult
}

/**
 * Ap dung ket qua chia luong thoa thuan: tao 8 dong phu cap moi (giu lich su, khong
 * ghi de dong cu) cho 1 nhan vien tai 1 ngay hieu luc, trong 1 transaction that.
 */
export async function applyAgreedSalarySplit(
  db: AppDb,
  employeeId: string,
  agreedSalary: number,
  baseSalary: number,
  effectiveFrom: string
): Promise<{ ok: boolean; error?: string }> {
  const caps = await getCurrentParameterValues(db)
  const split = splitAgreedSalary(agreedSalary, baseSalary, caps)

  const existing = await db
    .select()
    .from(employeeAllowances)
    .where(eq(employeeAllowances.employee_id, employeeId))
    .all()
  const codes = ['LUONG_CHINH', ...AGREED_SALARY_SPLIT_ORDER, 'PC_NHA_O']
  const alreadyHasSameDate = existing.some(
    (r) => codes.includes(r.allowance_type_code) && r.effective_from === effectiveFrom
  )
  if (alreadyHasSameDate) {
    return {
      ok: false,
      error: `Đã có khoản phụ cấp với ngày hiệu lực ${effectiveFrom}. Chọn ngày khác hoặc sửa/xóa khoản đã có trước.`
    }
  }

  const sqlite = getRawSqlite()
  sqlite.exec('BEGIN')
  try {
    for (const code of codes) {
      await db
        .insert(employeeAllowances)
        .values({
          employee_id: employeeId,
          allowance_type_code: code,
          amount: split[code as keyof AgreedSalarySplitResult],
          effective_from: effectiveFrom
        })
        .run()
    }
    sqlite.exec('COMMIT')
    return { ok: true }
  } catch (err) {
    sqlite.exec('ROLLBACK')
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}
