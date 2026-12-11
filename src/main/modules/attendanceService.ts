import { eq, and, gte, lte } from 'drizzle-orm'
import type { AppDb } from '../db/client'
import { attendanceDays, attendanceCodes, employees, payrollPeriods } from '../db/schema'
import { getOrCreatePayrollPeriod } from './payrollPeriodService'

function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate()
}

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

export interface AttendanceGridRow {
  employee_id: string
  employee_code: string
  full_name: string
  days: Record<string, string> // key: '1'..'31', value: ma cham cong (hoac '' neu chua nhap)
}

export interface AttendanceGrid {
  year: number
  month: number
  daysInMonth: number
  periodId: string
  periodStatus: 'OPEN' | 'LOCKED'
  rows: AttendanceGridRow[]
}

/** Lay bang cham cong dang luoi (nhan vien x ngay) cho 1 thang, tu tao ky luong neu chua co. */
export async function getAttendanceGrid(db: AppDb, year: number, month: number): Promise<AttendanceGrid> {
  const period = await getOrCreatePayrollPeriod(db, year, month)
  const totalDays = daysInMonth(year, month)
  const fromDate = `${year}-${pad2(month)}-01`
  const toDate = `${year}-${pad2(month)}-${pad2(totalDays)}`

  // Nhan vien nghi viec van hien trong bang cham cong cua thang nghi viec (hoac
  // truoc do) - chi an tu thang lien SAU thang nghi viec, giu dung "nam-thang".
  const periodKey = `${year}-${pad2(month)}`
  const allEmployees = await db.select().from(employees).all()
  const activeEmployees = allEmployees.filter(
    (e) => !e.resigned || !e.resigned_date || e.resigned_date.slice(0, 7) >= periodKey
  )
  const entries = await db
    .select()
    .from(attendanceDays)
    .where(and(gte(attendanceDays.date, fromDate), lte(attendanceDays.date, toDate)))
    .all()

  const byEmployee = new Map<string, Record<string, string>>()
  for (const e of entries) {
    const dayNumber = String(Number(e.date.slice(8, 10)))
    if (!byEmployee.has(e.employee_id)) byEmployee.set(e.employee_id, {})
    byEmployee.get(e.employee_id)![dayNumber] = e.code
  }

  const rows: AttendanceGridRow[] = activeEmployees
    .sort((a, b) => a.employee_code.localeCompare(b.employee_code))
    .map((emp) => ({
      employee_id: emp.id,
      employee_code: emp.employee_code,
      full_name: emp.full_name,
      days: byEmployee.get(emp.id) ?? {}
    }))

  return { year, month, daysInMonth: totalDays, periodId: period.id, periodStatus: period.status, rows }
}

export interface AttendanceCellUpdate {
  employee_id: string
  date: string // yyyy-mm-dd
  code: string // '' = xoa o nay
}

export interface SaveAttendanceResult {
  saved: number
  errors: Array<{ employee_id: string; date: string; error: string }>
}

/**
 * Luu danh sach o cham cong da thay doi. Moi (employee_id, date) la 1 upsert vao
 * attendance_days; code rong ('') se xoa ban ghi (coi nhu chua cham cong ngay do).
 * Khong ghi neu ky luong da khoa (LOCKED) - tra ve loi tung dong de UI bao cho dung.
 */
export async function saveAttendanceCells(
  db: AppDb,
  updates: AttendanceCellUpdate[],
  userId?: string
): Promise<SaveAttendanceResult> {
  if (updates.length === 0) return { saved: 0, errors: [] }

  const validCodes = new Set((await db.select({ code: attendanceCodes.code }).from(attendanceCodes).all()).map((c) => c.code))

  const periodKeys = new Set(updates.map((u) => u.date.slice(0, 7)))
  const lockedPeriods = new Set<string>()
  for (const key of periodKeys) {
    const [y, m] = key.split('-').map(Number)
    const period = await db
      .select()
      .from(payrollPeriods)
      .where(and(eq(payrollPeriods.year, y), eq(payrollPeriods.month, m)))
      .get()
    if (period?.status === 'LOCKED') lockedPeriods.add(key)
  }

  const errors: SaveAttendanceResult['errors'] = []
  let saved = 0

  for (const update of updates) {
    const periodKey = update.date.slice(0, 7)
    if (lockedPeriods.has(periodKey)) {
      errors.push({ employee_id: update.employee_id, date: update.date, error: 'Kỳ lương đã khóa' })
      continue
    }
    if (update.code && !validCodes.has(update.code)) {
      errors.push({ employee_id: update.employee_id, date: update.date, error: `Mã chấm công "${update.code}" không hợp lệ` })
      continue
    }

    const existing = await db
      .select()
      .from(attendanceDays)
      .where(and(eq(attendanceDays.employee_id, update.employee_id), eq(attendanceDays.date, update.date)))
      .get()

    if (!update.code) {
      if (existing) {
        await db.delete(attendanceDays).where(eq(attendanceDays.id, existing.id)).run()
      }
      saved++
      continue
    }

    if (existing) {
      await db
        .update(attendanceDays)
        .set({ code: update.code, updated_at: new Date().toISOString() })
        .where(eq(attendanceDays.id, existing.id))
        .run()
    } else {
      await db
        .insert(attendanceDays)
        .values({
          employee_id: update.employee_id,
          date: update.date,
          code: update.code,
          source: 'MANUAL',
          created_by: userId
        })
        .run()
    }
    saved++
  }

  return { saved, errors }
}

export async function listAttendanceCodes(db: AppDb) {
  return db.select().from(attendanceCodes).all()
}
