import { eq, and, asc } from 'drizzle-orm'
import type { AppDb } from '../db/client'
import { overtimeEntries, employees, payrollPeriods } from '../db/schema'
import { getOrCreatePayrollPeriod } from './payrollPeriodService'

export interface OvertimeEntryRow {
  id: string
  employee_id: string
  employee_code: string
  full_name: string
  hours: string
  note: string | null
}

export interface OvertimeListResult {
  periodId: string
  periodStatus: 'OPEN' | 'LOCKED'
  entries: OvertimeEntryRow[]
}

export async function getOvertimeForPeriod(db: AppDb, year: number, month: number): Promise<OvertimeListResult> {
  const period = await getOrCreatePayrollPeriod(db, year, month)

  const rows = await db
    .select({
      id: overtimeEntries.id,
      employee_id: overtimeEntries.employee_id,
      hours: overtimeEntries.hours,
      note: overtimeEntries.note,
      employee_code: employees.employee_code,
      full_name: employees.full_name
    })
    .from(overtimeEntries)
    .innerJoin(employees, eq(overtimeEntries.employee_id, employees.id))
    .where(eq(overtimeEntries.period_id, period.id))
    .orderBy(asc(employees.employee_code))
    .all()

  return { periodId: period.id, periodStatus: period.status, entries: rows }
}

export interface CreateOvertimeInput {
  employee_id: string
  hours: string
  note?: string
}

export async function addOvertimeEntry(
  db: AppDb,
  year: number,
  month: number,
  input: CreateOvertimeInput
): Promise<{ ok: boolean; id?: string; error?: string }> {
  const period = await db
    .select()
    .from(payrollPeriods)
    .where(and(eq(payrollPeriods.year, year), eq(payrollPeriods.month, month)))
    .get()
  const resolvedPeriod = period ?? (await getOrCreatePayrollPeriod(db, year, month))

  if (resolvedPeriod.status === 'LOCKED') {
    return { ok: false, error: 'Kỳ lương đã khóa' }
  }

  const created = await db
    .insert(overtimeEntries)
    .values({
      employee_id: input.employee_id,
      period_id: resolvedPeriod.id,
      hours: input.hours,
      note: input.note
    })
    .returning({ id: overtimeEntries.id })
    .get()

  return { ok: true, id: created.id }
}

export async function updateOvertimeEntry(
  db: AppDb,
  id: string,
  input: Partial<CreateOvertimeInput>
): Promise<{ ok: boolean; error?: string }> {
  const entry = await db.select().from(overtimeEntries).where(eq(overtimeEntries.id, id)).get()
  if (!entry) return { ok: false, error: 'Không tìm thấy bản ghi' }

  const period = await db.select().from(payrollPeriods).where(eq(payrollPeriods.id, entry.period_id)).get()
  if (period?.status === 'LOCKED') return { ok: false, error: 'Kỳ lương đã khóa' }

  await db
    .update(overtimeEntries)
    .set({ hours: input.hours, note: input.note })
    .where(eq(overtimeEntries.id, id))
    .run()
  return { ok: true }
}

export async function deleteOvertimeEntry(db: AppDb, id: string): Promise<{ ok: boolean; error?: string }> {
  const entry = await db.select().from(overtimeEntries).where(eq(overtimeEntries.id, id)).get()
  if (!entry) return { ok: false, error: 'Không tìm thấy bản ghi' }

  const period = await db.select().from(payrollPeriods).where(eq(payrollPeriods.id, entry.period_id)).get()
  if (period?.status === 'LOCKED') return { ok: false, error: 'Kỳ lương đã khóa' }

  await db.delete(overtimeEntries).where(eq(overtimeEntries.id, id)).run()
  return { ok: true }
}
