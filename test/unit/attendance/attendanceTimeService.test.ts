import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openDatabase, closeDatabase, getRawSqlite, getDb } from '@main/db/client'
import { runMigrations } from '@main/db/migrate'
import { runSeedIfEmpty } from '@main/seed/index'
import { createEmployee } from '@main/modules/employeeService'
import { getAttendanceTimesForDate, saveAttendanceTimes } from '@main/modules/attendanceTimeService'

let workDir: string

beforeEach(async () => {
  workDir = mkdtempSync(join(tmpdir(), 'chamcong-attime-test-'))
  const db = openDatabase(join(workDir, 'chamcong.db'))
  runMigrations(getRawSqlite())
  await runSeedIfEmpty(db, workDir)
})

afterEach(() => {
  closeDatabase()
  rmSync(workDir, { recursive: true, force: true })
})

describe('Gio vao/ra theo ngay', () => {
  it('danh sach mac dinh gio null cho nhan vien chua nhap', async () => {
    const db = getDb()
    await createEmployee(db, { full_name: 'Nguyễn Văn A', hired_date: '2026-01-01' })

    const rows = await getAttendanceTimesForDate(db, '2026-03-01')
    expect(rows).toHaveLength(1)
    expect(rows[0].time_in).toBeNull()
    expect(rows[0].time_out).toBeNull()
  })

  it('luu roi doc lai dung gio vao/ra', async () => {
    const db = getDb()
    const emp = await createEmployee(db, { full_name: 'Nguyễn Văn A', hired_date: '2026-01-01' })

    const result = await saveAttendanceTimes(db, [
      { employee_id: emp.id, date: '2026-03-01', time_in: '08:00', time_out: '17:30' }
    ])
    expect(result.saved).toBe(1)

    const rows = await getAttendanceTimesForDate(db, '2026-03-01')
    expect(rows[0].time_in).toBe('08:00')
    expect(rows[0].time_out).toBe('17:30')
  })

  it('luu voi ca 2 gio rong se xoa ban ghi da co', async () => {
    const db = getDb()
    const emp = await createEmployee(db, { full_name: 'Nguyễn Văn A', hired_date: '2026-01-01' })

    await saveAttendanceTimes(db, [{ employee_id: emp.id, date: '2026-03-01', time_in: '08:00', time_out: '17:00' }])
    await saveAttendanceTimes(db, [{ employee_id: emp.id, date: '2026-03-01', time_in: '', time_out: '' }])

    const rows = await getAttendanceTimesForDate(db, '2026-03-01')
    expect(rows[0].time_in).toBeNull()
    expect(rows[0].time_out).toBeNull()
  })

  it('cap nhat gio da co (khong tao trung ban ghi)', async () => {
    const db = getDb()
    const emp = await createEmployee(db, { full_name: 'Nguyễn Văn A', hired_date: '2026-01-01' })

    await saveAttendanceTimes(db, [{ employee_id: emp.id, date: '2026-03-01', time_in: '08:00', time_out: '17:00' }])
    await saveAttendanceTimes(db, [{ employee_id: emp.id, date: '2026-03-01', time_in: '08:15' }])

    const rows = await getAttendanceTimesForDate(db, '2026-03-01')
    expect(rows).toHaveLength(1)
    expect(rows[0].time_in).toBe('08:15')
  })

  it('du lieu ngay khac nhau khong anh huong lan nhau', async () => {
    const db = getDb()
    const emp = await createEmployee(db, { full_name: 'Nguyễn Văn A', hired_date: '2026-01-01' })

    await saveAttendanceTimes(db, [{ employee_id: emp.id, date: '2026-03-01', time_in: '08:00', time_out: '17:00' }])
    await saveAttendanceTimes(db, [{ employee_id: emp.id, date: '2026-03-02', time_in: '09:00', time_out: '18:00' }])

    const day1 = await getAttendanceTimesForDate(db, '2026-03-01')
    const day2 = await getAttendanceTimesForDate(db, '2026-03-02')
    expect(day1[0].time_in).toBe('08:00')
    expect(day2[0].time_in).toBe('09:00')
  })
})
