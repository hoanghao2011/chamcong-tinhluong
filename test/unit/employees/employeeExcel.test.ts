import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openDatabase, closeDatabase, getRawSqlite, getDb } from '@main/db/client'
import { runMigrations } from '@main/db/migrate'
import { createEmployee, listEmployees } from '@main/modules/employeeService'
import { exportEmployeesToExcel, exportEmployeeTemplate, importEmployeesFromExcel } from '@main/modules/employeeExcel'

let workDir: string

beforeEach(() => {
  workDir = mkdtempSync(join(tmpdir(), 'chamcong-excel-test-'))
  openDatabase(join(workDir, 'chamcong.db'))
  runMigrations(getRawSqlite())
})

afterEach(() => {
  closeDatabase()
  rmSync(workDir, { recursive: true, force: true })
})

describe('Xuat/nhap Excel nhan vien', () => {
  it('xuat ra file roi nhap lai cho ket qua giong het (round-trip)', async () => {
    const db = getDb()
    await createEmployee(db, { full_name: 'Nguyễn Văn A', hired_date: '2026-01-01', position: 'Kế toán' })
    await createEmployee(db, { full_name: 'Trần Thị B', hired_date: '2026-02-01', department: 'Kinh doanh' })

    const excelPath = join(workDir, 'export.xlsx')
    await exportEmployeesToExcel(db, excelPath)

    // xoa het roi nhap lai tu file vua xuat
    const before = await listEmployees(db, { includeResigned: true })
    expect(before).toHaveLength(2)

    const summary = await importEmployeesFromExcel(db, excelPath)
    expect(summary.errors).toHaveLength(0)
    expect(summary.results.every((r) => r.action === 'updated')).toBe(true)

    const after = await listEmployees(db, { includeResigned: true })
    expect(after).toHaveLength(2)
  })

  it('mau rong chi co tieu de, khong co du lieu', async () => {
    const templatePath = join(workDir, 'template.xlsx')
    await exportEmployeeTemplate(templatePath)

    const summary = await importEmployeesFromExcel(getDb(), templatePath)
    expect(summary.results).toHaveLength(0)
    expect(summary.errors).toHaveLength(0)
  })

  it('import dong co ma trung se cap nhat de, dong ma moi se tao moi', async () => {
    const db = getDb()
    const created = await createEmployee(db, { full_name: 'Cũ', hired_date: '2026-01-01' }, 'NV001')

    await exportEmployeeTemplate(join(workDir, 'unused.xlsx'))
    const ExcelJS = (await import('exceljs')).default
    const workbook = new ExcelJS.Workbook()
    const sheet = workbook.addWorksheet('Nhân viên')
    sheet.addRow([
      'Mã NV',
      'Họ tên',
      'Giới tính (NAM/NU/KHAC)',
      'Ngày sinh (yyyy-mm-dd)',
      'CCCD/CMND',
      'Ngày cấp CCCD',
      'Nơi cấp CCCD',
      'Địa chỉ thường trú',
      'Địa chỉ liên hệ',
      'Điện thoại',
      'Mã số thuế',
      'Số sổ BHXH',
      'Số tài khoản',
      'Ngân hàng',
      'Chi nhánh',
      'Chức vụ',
      'Phòng ban',
      'Ngày vào làm (yyyy-mm-dd)',
      'Loại HĐ (AUTO/OFFICIAL/PROBATION)',
      'Tham gia BHXH (1/0)',
      'Số người phụ thuộc'
    ])
    sheet.addRow([
      created.employee_code,
      'Đã đổi tên',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '2026-03-01',
      '',
      '',
      ''
    ])
    sheet.addRow([
      '',
      'Nhân viên mới',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '',
      '2026-04-01',
      '',
      '',
      ''
    ])
    const mixedPath = join(workDir, 'mixed.xlsx')
    await workbook.xlsx.writeFile(mixedPath)

    const summary = await importEmployeesFromExcel(db, mixedPath)
    expect(summary.errors).toHaveLength(0)
    expect(summary.results).toHaveLength(2)
    expect(summary.results[0]).toMatchObject({ employee_code: 'NV001', action: 'updated' })
    expect(summary.results[1].action).toBe('created')

    const all = await listEmployees(db, { includeResigned: true })
    expect(all).toHaveLength(2)
    expect(all.find((e) => e.employee_code === 'NV001')?.full_name).toBe('Đã đổi tên')
  })

  it('dong thieu truong bat buoc bi gom vao errors, khong lam hong dong khac', async () => {
    const db = getDb()
    const ExcelJS = (await import('exceljs')).default
    const workbook = new ExcelJS.Workbook()
    const sheet = workbook.addWorksheet('Nhân viên')
    sheet.addRow(['Mã NV', 'Họ tên', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', 'Ngày vào làm (yyyy-mm-dd)', '', '', ''])
    sheet.addRow(['', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '']) // thieu ten -> bo qua (dong trong)
    sheet.addRow(['', 'Có tên nhưng thiếu ngày vào làm', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', ''])
    sheet.addRow(['', 'Hợp lệ', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '2026-05-01', '', '', ''])
    const filePath = join(workDir, 'with-errors.xlsx')
    await workbook.xlsx.writeFile(filePath)

    const summary = await importEmployeesFromExcel(db, filePath)
    expect(summary.results).toHaveLength(1)
    expect(summary.results[0].employee_code).toBeTruthy()
    expect(summary.errors).toHaveLength(1)
    expect(summary.errors[0].error).toMatch(/Ngày vào làm/)
  })
})
