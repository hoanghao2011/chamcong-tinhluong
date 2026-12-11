import { eq, and, desc } from 'drizzle-orm'
import type { AppDb } from '../db/client'
import { employeeAllowances, allowanceTypes } from '../db/schema'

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

export async function deleteEmployeeAllowance(db: AppDb, id: string): Promise<void> {
  await db.delete(employeeAllowances).where(eq(employeeAllowances.id, id)).run()
}
