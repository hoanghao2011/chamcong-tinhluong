import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { eq, and } from 'drizzle-orm'
import { openDatabase, closeDatabase, getRawSqlite, getDb } from '@main/db/client'
import { runMigrations } from '@main/db/migrate'
import { runSeedIfEmpty } from '@main/seed/index'
import { createEmployee } from '@main/modules/employeeService'
import { getAttendanceGrid, saveAttendanceCells } from '@main/modules/attendanceService'
import { payrollPeriods } from '@main/db/schema'

let workDir: string

beforeEach(async () => {
  workDir = mkdtempSync(join(tmpdir(), 'chamcong-att-test-'))
  const db = openDatabase(join(workDir, 'chamcong.db'))
  runMigrations(getRawSqlite())
  await runSeedIfEmpty(db, workDir)
})

afterEach(() => {
  closeDatabase()
  rmSync(workDir, { recursive: true, force: true })
})

describe('Bang cham cong dang luoi', () => {
  it('tao ky luong tu dong khi lay luoi lan dau, luoi rong cho nhan vien chua cham cong', async () => {
    const db = getDb()
    await createEmployee(db, { full_name: 'Nguyễn Văn A', hired_date: '2026-01-01' })

    const grid = await getAttendanceGrid(db, 2026, 3)
    expect(grid.daysInMonth).toBe(31)
    expect(grid.periodStatus).toBe('OPEN')
    expect(grid.rows).toHaveLength(1)
    expect(grid.rows[0].days).toEqual({})

    const period = await db
      .select()
      .from(payrollPeriods)
      .where(and(eq(payrollPeriods.year, 2026), eq(payrollPeriods.month, 3)))
      .get()
    expect(period?.id).toBe(grid.periodId)
  })

  it('luu o cham cong roi doc lai dung gia tri', async () => {
    const db = getDb()
    const emp = await createEmployee(db, { full_name: 'Nguyễn Văn A', hired_date: '2026-01-01' })

    const result = await saveAttendanceCells(db, [
      { employee_id: emp.id, date: '2026-03-01', code: '8' },
      { employee_id: emp.id, date: '2026-03-02', code: 'PN' }
    ])
    expect(result.saved).toBe(2)
    expect(result.errors).toHaveLength(0)

    const grid = await getAttendanceGrid(db, 2026, 3)
    expect(grid.rows[0].days['1']).toBe('8')
    expect(grid.rows[0].days['2']).toBe('PN')
  })

  it('ma cham cong khong hop le bi bao loi, khong luu', async () => {
    const db = getDb()
    const emp = await createEmployee(db, { full_name: 'Nguyễn Văn A', hired_date: '2026-01-01' })

    const result = await saveAttendanceCells(db, [{ employee_id: emp.id, date: '2026-03-01', code: 'KHONG_TON_TAI' }])
    expect(result.saved).toBe(0)
    expect(result.errors).toHaveLength(1)
    expect(result.errors[0].error).toMatch(/không hợp lệ/)
  })

  it('code rong xoa ban ghi da co', async () => {
    const db = getDb()
    const emp = await createEmployee(db, { full_name: 'Nguyễn Văn A', hired_date: '2026-01-01' })

    await saveAttendanceCells(db, [{ employee_id: emp.id, date: '2026-03-01', code: '8' }])
    let grid = await getAttendanceGrid(db, 2026, 3)
    expect(grid.rows[0].days['1']).toBe('8')

    await saveAttendanceCells(db, [{ employee_id: emp.id, date: '2026-03-01', code: '' }])
    grid = await getAttendanceGrid(db, 2026, 3)
    expect(grid.rows[0].days['1']).toBeUndefined()
  })

  it('khong cho ghi vao ky luong da khoa', async () => {
    const db = getDb()
    const emp = await createEmployee(db, { full_name: 'Nguyễn Văn A', hired_date: '2026-01-01' })
    await getAttendanceGrid(db, 2026, 3) // dam bao ky luong da duoc tao
    await saveAttendanceCells(db, [{ employee_id: emp.id, date: '2026-03-01', code: '8' }])

    const period = await db
      .select()
      .from(payrollPeriods)
      .where(and(eq(payrollPeriods.year, 2026), eq(payrollPeriods.month, 3)))
      .get()
    await db.update(payrollPeriods).set({ status: 'LOCKED' }).where(eq(payrollPeriods.id, period!.id)).run()

    const result = await saveAttendanceCells(db, [{ employee_id: emp.id, date: '2026-03-02', code: 'PN' }])
    expect(result.saved).toBe(0)
    expect(result.errors[0].error).toMatch(/đã khóa/)
  })

  it('nhan vien nghi viec tu THANG TRUOC khong xuat hien trong luoi', async () => {
    const db = getDb()
    const emp = await createEmployee(db, { full_name: 'Nguyễn Văn A', hired_date: '2026-01-01' })
    const { setEmployeeResigned } = await import('@main/modules/employeeService')
    await setEmployeeResigned(db, emp.id, '2026-02-01')

    const grid = await getAttendanceGrid(db, 2026, 3)
    expect(grid.rows).toHaveLength(0)
  })

  it('nhan vien nghi viec TRONG thang dang xem van con xuat hien trong luoi (can tra cong thang do)', async () => {
    const db = getDb()
    const emp = await createEmployee(db, { full_name: 'Nghỉ giữa tháng', hired_date: '2026-01-01' })
    const { setEmployeeResigned } = await import('@main/modules/employeeService')
    await setEmployeeResigned(db, emp.id, '2026-03-15')

    const grid = await getAttendanceGrid(db, 2026, 3)
    expect(grid.rows.some((r) => r.employee_id === emp.id)).toBe(true)
  })
})
