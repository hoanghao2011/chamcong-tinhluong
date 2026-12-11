import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openDatabase, closeDatabase, getRawSqlite, getDb } from '@main/db/client'
import { runMigrations } from '@main/db/migrate'
import { runSeedIfEmpty } from '@main/seed/index'
import { createEmployee } from '@main/modules/employeeService'
import { saveAttendanceCells } from '@main/modules/attendanceService'
import { saveAdvances } from '@main/modules/advanceService'
import { lockPayrollPeriod } from '@main/modules/payrollCalculationService'
import { exportPayslipsForPeriod } from '@main/modules/payslipService'
import { employeeAllowances } from '@main/db/schema'
import { updateCompanySettings } from '@main/modules/companyService'

let workDir: string

beforeEach(async () => {
  workDir = mkdtempSync(join(tmpdir(), 'chamcong-payslip-test-'))
  const db = openDatabase(join(workDir, 'chamcong.db'))
  runMigrations(getRawSqlite())
  await runSeedIfEmpty(db, workDir)
})

afterEach(() => {
  closeDatabase()
  rmSync(workDir, { recursive: true, force: true })
})

async function setupLockedPeriodWithOneEmployee(): Promise<void> {
  const db = getDb()
  const emp = await createEmployee(db, {
    full_name: 'Nguyễn Văn A',
    hired_date: '2020-01-01',
    employment_type: 'OFFICIAL',
    participate_insurance: true,
    dependents_count: 1
  })
  const allowanceValues: Array<[string, number]> = [
    ['LUONG_CHINH', 5_500_000],
    ['PC_COM', 1_820_000],
    ['PC_DONG_PHUC', 400_000],
    ['PC_DIEN_THOAI', 300_000],
    ['PC_DI_LAI', 900_000],
    ['LUONG_CONG_VIEC', 11_080_000]
  ]
  for (const [code, amount] of allowanceValues) {
    await db
      .insert(employeeAllowances)
      .values({ employee_id: emp.id, allowance_type_code: code, amount, effective_from: '2026-01-01' })
      .run()
  }
  const updates = Array.from({ length: 21 }, (_, i) => ({
    employee_id: emp.id,
    date: `2026-03-${String(i + 1).padStart(2, '0')}`,
    code: '8'
  }))
  updates.push({ employee_id: emp.id, date: '2026-03-22', code: 'K1/2' })
  await saveAttendanceCells(db, updates)
  await saveAdvances(db, 2026, 3, [{ employee_id: emp.id, tam_ung: 2_000_000 }])

  await updateCompanySettings(db, {
    ten_don_vi: 'Công ty TNHH Test',
    dia_chi: '123 Đường ABC',
    mst: '0123456789',
    dien_thoai: '0909xxxxxx',
    nguoi_dai_dien_danh_xung: 'Ông',
    nguoi_dai_dien_ten: 'Trần Văn B',
    nguoi_dai_dien_chuc_vu: 'Giám đốc',
    ke_toan_truong: 'Lê Thị C',
    nguoi_cham_cong: 'Phạm Văn D',
    nguoi_tinh_luong: 'Hoàng Thị E',
    nhan_su: 'Vũ Văn F',
    noi_ky: 'TP.HCM'
  })

  await lockPayrollPeriod(db, 2026, 3)
}

describe('Xuat phieu luong Excel', () => {
  it('bao loi neu ky chua khoa', async () => {
    const db = getDb()
    const emp = await createEmployee(db, { full_name: 'A', hired_date: '2026-01-01' })
    void emp
    const outPath = join(workDir, 'payslip.xlsx')
    await expect(exportPayslipsForPeriod(db, 2026, 3, outPath)).rejects.toThrow(/chưa tồn tại|đã khóa/)
  })

  it('xuat thanh cong 1 sheet cho 1 nhan vien voi du lieu dung', async () => {
    await setupLockedPeriodWithOneEmployee()
    const db = getDb()
    const outPath = join(workDir, 'payslip.xlsx')

    const result = await exportPayslipsForPeriod(db, 2026, 3, outPath)
    expect(result.count).toBe(1)

    const ExcelJS = (await import('exceljs')).default
    const workbook = new ExcelJS.Workbook()
    await workbook.xlsx.readFile(outPath)
    expect(workbook.worksheets).toHaveLength(1)

    const sheet = workbook.worksheets[0]
    expect(sheet.name).toBe('NV001')

    const allText = sheet.getSheetValues().flat().filter(Boolean).join(' | ')
    expect(allText).toContain('Công ty TNHH Test')
    expect(allText).toContain('Nguyễn Văn A')
    expect(allText).toContain('PHIẾU LƯƠNG')
  })

  it('chi hien thi khoan co show_in_payslip=true', async () => {
    await setupLockedPeriodWithOneEmployee()
    const db = getDb()
    const outPath = join(workDir, 'payslip.xlsx')
    await exportPayslipsForPeriod(db, 2026, 3, outPath)

    const ExcelJS = (await import('exceljs')).default
    const workbook = new ExcelJS.Workbook()
    await workbook.xlsx.readFile(outPath)
    const sheet = workbook.worksheets[0]
    const allText = sheet.getSheetValues().flat().filter(Boolean).join(' | ')

    // LUONG_NGAY, BHXH_NLD, BHYT_NLD, BHTN_NLD co show_in_payslip=false trong DEFAULT_PAYROLL_COMPONENTS
    expect(allText).not.toContain('Lương ngày')
    // THUC_NHAN co show_in_payslip=true
    expect(allText).toContain('Thực nhận')
  })
})
