import { eq, like } from 'drizzle-orm'
import type { AppDb } from '../db/client'
import { employees, employeeAllowances, type EmploymentType } from '../db/schema'

export interface EmployeeInput {
  full_name: string
  gender?: 'NAM' | 'NU' | 'KHAC'
  dob?: string
  id_card_encrypted?: string
  id_card_issue_date?: string
  id_card_issue_place?: string
  permanent_address?: string
  contact_address?: string
  phone?: string
  tax_code?: string
  social_insurance_no?: string
  bank_account_encrypted?: string
  bank_name?: string
  bank_branch?: string
  position?: string
  department?: string
  hired_date: string
  contract_duration_months?: number
  contract_no?: string
  employment_type?: EmploymentType
  participate_insurance?: boolean
  dependents_count?: number
  leave_balance_start_of_year?: number
  cu_tru?: boolean
  co_cam_ket_08?: boolean
}

const CODE_PREFIX = 'NV'

/** Sinh ma nhan vien ke tiep dang NV001, NV002... dua tren ma lon nhat hien co cung tien to. */
export async function generateNextEmployeeCode(db: AppDb): Promise<string> {
  const all = await db
    .select({ employee_code: employees.employee_code })
    .from(employees)
    .where(like(employees.employee_code, `${CODE_PREFIX}%`))
    .all()

  let maxNumber = 0
  for (const { employee_code } of all) {
    const match = /^NV(\d+)$/.exec(employee_code)
    if (match) {
      maxNumber = Math.max(maxNumber, Number(match[1]))
    }
  }
  const nextNumber = maxNumber + 1
  return `${CODE_PREFIX}${String(nextNumber).padStart(3, '0')}`
}

export async function listEmployees(db: AppDb, options?: { search?: string; includeResigned?: boolean }) {
  const rows = await db.select().from(employees).all()
  rows.sort((a, b) => a.employee_code.localeCompare(b.employee_code))
  let filtered = rows
  if (!options?.includeResigned) {
    filtered = filtered.filter((e) => !e.resigned)
  }
  if (options?.search) {
    const q = options.search.trim().toLowerCase()
    filtered = filtered.filter(
      (e) => e.employee_code.toLowerCase().includes(q) || e.full_name.toLowerCase().includes(q)
    )
  }
  return filtered
}

export async function getEmployeeById(db: AppDb, id: string) {
  return (await db.select().from(employees).where(eq(employees.id, id)).get()) ?? null
}

export async function createEmployee(
  db: AppDb,
  input: EmployeeInput,
  employeeCode?: string
): Promise<{ id: string; employee_code: string }> {
  const code = employeeCode ?? (await generateNextEmployeeCode(db))
  const existing = await db.select().from(employees).where(eq(employees.employee_code, code)).get()
  if (existing) {
    throw new Error(`Mã nhân viên "${code}" đã tồn tại`)
  }
  const result = await db
    .insert(employees)
    .values({ ...input, employee_code: code })
    .returning({ id: employees.id, employee_code: employees.employee_code })
    .get()
  return result
}

export async function updateEmployee(db: AppDb, id: string, input: Partial<EmployeeInput>): Promise<void> {
  await db
    .update(employees)
    .set({ ...input, updated_at: new Date().toISOString() })
    .where(eq(employees.id, id))
    .run()
}

export async function setEmployeeResigned(db: AppDb, id: string, resignedDate: string): Promise<void> {
  await db
    .update(employees)
    .set({ resigned: true, resigned_date: resignedDate, updated_at: new Date().toISOString() })
    .where(eq(employees.id, id))
    .run()
}

export async function deleteEmployee(db: AppDb, id: string): Promise<void> {
  await db.delete(employees).where(eq(employees.id, id)).run()
}

export async function listEmployeeAllowances(db: AppDb, employeeId: string) {
  return db.select().from(employeeAllowances).where(eq(employeeAllowances.employee_id, employeeId)).all()
}

export async function setEmployeeAllowance(
  db: AppDb,
  employeeId: string,
  allowanceTypeCode: string,
  amount: number,
  effectiveFrom: string
): Promise<void> {
  await db
    .insert(employeeAllowances)
    .values({
      employee_id: employeeId,
      allowance_type_code: allowanceTypeCode,
      amount,
      effective_from: effectiveFrom
    })
    .run()
}
