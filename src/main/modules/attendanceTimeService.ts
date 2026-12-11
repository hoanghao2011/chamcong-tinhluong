import { eq, and } from 'drizzle-orm'
import type { AppDb } from '../db/client'
import { attendanceTimes, employees } from '../db/schema'

export interface AttendanceTimeRow {
  employee_id: string
  employee_code: string
  full_name: string
  time_in: string | null
  time_out: string | null
}

/** Lay gio vao/ra cua tat ca nhan vien dang lam cho 1 ngay cu the. */
export async function getAttendanceTimesForDate(db: AppDb, date: string): Promise<AttendanceTimeRow[]> {
  // Nhan vien nghi viec van hien cho cac ngay <= ngay nghi viec - chi an tu
  // ngay lien SAU ngay nghi viec.
  const allEmployees = await db.select().from(employees).all()
  const activeEmployees = allEmployees.filter((e) => !e.resigned || !e.resigned_date || e.resigned_date >= date)
  const entries = await db.select().from(attendanceTimes).where(eq(attendanceTimes.date, date)).all()
  const byEmployee = new Map(entries.map((e) => [e.employee_id, e]))

  return activeEmployees
    .sort((a, b) => a.employee_code.localeCompare(b.employee_code))
    .map((emp) => {
      const entry = byEmployee.get(emp.id)
      return {
        employee_id: emp.id,
        employee_code: emp.employee_code,
        full_name: emp.full_name,
        time_in: entry?.time_in ?? null,
        time_out: entry?.time_out ?? null
      }
    })
}

export interface AttendanceTimeUpdate {
  employee_id: string
  date: string
  time_in?: string | null
  time_out?: string | null
}

/** Luu (upsert) gio vao/ra. time_in/time_out rong (null hoac '') se duoc luu la null (chua co gio). */
export async function saveAttendanceTimes(db: AppDb, updates: AttendanceTimeUpdate[]): Promise<{ saved: number }> {
  let saved = 0
  for (const update of updates) {
    const existing = await db
      .select()
      .from(attendanceTimes)
      .where(and(eq(attendanceTimes.employee_id, update.employee_id), eq(attendanceTimes.date, update.date)))
      .get()

    const time_in = update.time_in || null
    const time_out = update.time_out || null

    if (!time_in && !time_out) {
      if (existing) {
        await db.delete(attendanceTimes).where(eq(attendanceTimes.id, existing.id)).run()
      }
      saved++
      continue
    }

    if (existing) {
      await db.update(attendanceTimes).set({ time_in, time_out }).where(eq(attendanceTimes.id, existing.id)).run()
    } else {
      await db
        .insert(attendanceTimes)
        .values({ employee_id: update.employee_id, date: update.date, time_in, time_out, source: 'MANUAL' })
        .run()
    }
    saved++
  }
  return { saved }
}
