import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openDatabase, closeDatabase, getRawSqlite, getDb } from '@main/db/client'
import { runMigrations } from '@main/db/migrate'
import { runSeedIfEmpty } from '@main/seed/index'
import { createEmployee } from '@main/modules/employeeService'
import { saveAttendanceCells, getAttendanceGrid } from '@main/modules/attendanceService'
import { exportAttendanceToExcel, importAttendanceFromExcel } from '@main/modules/attendanceExcel'

let workDir: string

beforeEach(async () => {
  workDir = mkdtempSync(join(tmpdir(), 'chamcong-attexcel-test-'))
  const db = openDatabase(join(workDir, 'chamcong.db'))
  runMigrations(getRawSqlite())
  await runSeedIfEmpty(db, workDir)
})

afterEach(() => {
  closeDatabase()
  rmSync(workDir, { recursive: true, force: true })
})

describe('Xuat/nhap Excel bang cham cong (dang luoi)', () => {
  it('xuat ra file roi nhap lai cho ket qua giong het (round-trip)', async () => {
    const db = getDb()
    const emp1 = await createEmployee(db, { full_name: 'Nguyễn Văn A', hired_date: '2026-01-01' })
    const emp2 = await createEmployee(db, { full_name: 'Trần Thị B', hired_date: '2026-01-01' })

    await saveAttendanceCells(db, [
      { employee_id: emp1.id, date: '2026-03-01', code: '8' },
      { employee_id: emp1.id, date: '2026-03-02', code: 'PN' },
      { employee_id: emp2.id, date: '2026-03-01', code: 'KL' }
    ])

    const excelPath = join(workDir, 'export.xlsx')
    await exportAttendanceToExcel(db, 2026, 3, excelPath)

    const summary = await importAttendanceFromExcel(db, 2026, 3, excelPath)
    expect(summary.errors).toHaveLength(0)
    expect(summary.saved).toBeGreaterThan(0)

    const grid = await getAttendanceGrid(db, 2026, 3)
    const row1 = grid.rows.find((r) => r.employee_id === emp1.id)!
    const row2 = grid.rows.find((r) => r.employee_id === emp2.id)!
    expect(row1.days['1']).toBe('8')
    expect(row1.days['2']).toBe('PN')
    expect(row2.days['1']).toBe('KL')
  })

  it('ma nhan vien khong ton tai bi bao loi rieng, khong lam hong dong khac', async () => {
    const db = getDb()
    const emp = await createEmployee(db, { full_name: 'Nguyễn Văn A', hired_date: '2026-01-01' }, 'NV001')

    const ExcelJS = (await import('exceljs')).default
    const workbook = new ExcelJS.Workbook()
    const sheet = workbook.addWorksheet('Chấm công')
    const header = ['Mã NV', 'Họ tên', ...Array.from({ length: 31 }, (_, i) => String(i + 1))]
    sheet.addRow(header)
    const row1 = ['NV001', 'Nguyễn Văn A']
    row1[2] = '8'
    sheet.addRow(row1)
    const row2 = ['NV999', 'Không tồn tại']
    row2[2] = '8'
    sheet.addRow(row2)

    const filePath = join(workDir, 'with-unknown.xlsx')
    await workbook.xlsx.writeFile(filePath)

    const summary = await importAttendanceFromExcel(db, 2026, 3, filePath)
    expect(summary.errors).toHaveLength(1)
    expect(summary.errors[0].error).toMatch(/NV999/)

    const grid = await getAttendanceGrid(db, 2026, 3)
    const savedRow = grid.rows.find((r) => r.employee_id === emp.id)!
    expect(savedRow.days['1']).toBe('8')
  })

  it('o trong trong file import khong xoa du lieu da co', async () => {
    const db = getDb()
    const emp = await createEmployee(db, { full_name: 'Nguyễn Văn A', hired_date: '2026-01-01' }, 'NV001')
    await saveAttendanceCells(db, [{ employee_id: emp.id, date: '2026-03-05', code: 'PN' }])

    const ExcelJS = (await import('exceljs')).default
    const workbook = new ExcelJS.Workbook()
    const sheet = workbook.addWorksheet('Chấm công')
    const header = ['Mã NV', 'Họ tên', ...Array.from({ length: 31 }, (_, i) => String(i + 1))]
    sheet.addRow(header)
    const row = ['NV001', 'Nguyễn Văn A']
    row[2] = '8' // chi dien ngay 1, cac ngay khac de trong
    sheet.addRow(row)
    const filePath = join(workDir, 'partial.xlsx')
    await workbook.xlsx.writeFile(filePath)

    await importAttendanceFromExcel(db, 2026, 3, filePath)

    const grid = await getAttendanceGrid(db, 2026, 3)
    const savedRow = grid.rows.find((r) => r.employee_id === emp.id)!
    expect(savedRow.days['1']).toBe('8')
    expect(savedRow.days['5']).toBe('PN') // van con nguyen, khong bi xoa
  })
})
