import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openDatabase, closeDatabase, getRawSqlite, getDb } from '@main/db/client'
import { runMigrations } from '@main/db/migrate'
import { runSeedIfEmpty } from '@main/seed/index'
import { createEmployee } from '@main/modules/employeeService'
import { createContract } from '@main/modules/contractService'
import { lockPayrollPeriod } from '@main/modules/payrollCalculationService'
import { updateCompanySettings } from '@main/modules/companyService'
import { buildPayrollSummarySheet } from '@main/modules/payrollSummarySheet'
import { employeeAllowances } from '@main/db/schema'

let workDir: string

beforeEach(async () => {
  workDir = mkdtempSync(join(tmpdir(), 'chamcong-payroll-summary-test-'))
  const db = openDatabase(join(workDir, 'chamcong.db'))
  runMigrations(getRawSqlite())
  await runSeedIfEmpty(db, workDir)
})

afterEach(() => {
  closeDatabase()
  rmSync(workDir, { recursive: true, force: true })
})

async function setupEmployee(name: string, code_suffix: string, luongChinh: number): Promise<{ id: string }> {
  const db = getDb()
  const emp = await createEmployee(db, {
    full_name: name,
    hired_date: '2020-01-01',
    employment_type: 'OFFICIAL',
    participate_insurance: true,
    dependents_count: 0,
    department: 'Kế toán'
  })
  await createContract(db, emp.id, {
    contract_no: `C-${code_suffix}`,
    contract_type: 'OFFICIAL',
    sign_date: '2020-01-01',
    start_date: '2020-01-01'
  })
  await db
    .insert(employeeAllowances)
    .values({ employee_id: emp.id, allowance_type_code: 'LUONG_CHINH', amount: luongChinh, effective_from: '2026-01-01' })
    .run()
  return emp
}

describe('buildPayrollSummarySheet', () => {
  it('tra ve rong va isLocked=false khi ky chua khoa', async () => {
    const db = getDb()
    await setupEmployee('Nguyễn Văn A', 'A', 10_000_000)

    const result = await buildPayrollSummarySheet(db, 2026, 5)
    expect(result.isLocked).toBe(false)
    expect(result.rows).toHaveLength(0)
  })

  it('gom dung du lieu tu ky da khoa, dong TONG khop tong cac dong', async () => {
    const db = getDb()
    await updateCompanySettings(db, {
      ten_don_vi: 'Công ty TNHH Demo',
      dia_chi: 'Địa chỉ demo',
      mst: '0123456789',
      dien_thoai: '0909999999',
      nguoi_dai_dien_danh_xung: 'Ông',
      nguoi_dai_dien_ten: 'Trần Văn Giám Đốc',
      nguoi_dai_dien_chuc_vu: 'Tổng Giám đốc',
      ke_toan_truong: 'Lê Thị Kế Toán',
      nguoi_cham_cong: 'Phạm Chấm Công',
      nguoi_tinh_luong: 'Hoàng Tính Lương',
      nhan_su: 'Phòng Nhân sự',
      noi_ky: 'TP.HCM'
    })
    await setupEmployee('Nguyễn Văn A', 'A', 10_000_000)
    await setupEmployee('Trần Thị B', 'B', 20_000_000)

    const lockResult = await lockPayrollPeriod(db, 2026, 5)
    expect(lockResult.ok).toBe(true)

    const result = await buildPayrollSummarySheet(db, 2026, 5)
    expect(result.isLocked).toBe(true)
    expect(result.companyName).toBe('Công ty TNHH Demo')
    expect(result.rows).toHaveLength(2)

    const sumTongLuong = result.rows.reduce((s, r) => s + r.tong_luong, 0)
    expect(result.totals.tong_luong).toBe(sumTongLuong)
    const sumThucNhan = result.rows.reduce((s, r) => s + r.thuc_nhan, 0)
    expect(result.totals.thuc_nhan).toBe(sumThucNhan)

    expect(result.signature.nguoiLap).toBe('Hoàng Tính Lương')
    expect(result.signature.phongHcns).toBe('Phòng Nhân sự')
    expect(result.signature.ketoanTruong).toBe('Lê Thị Kế Toán')
    expect(result.signature.tongGiamDoc).toBe('Trần Văn Giám Đốc')
    expect(result.signature.noiKy).toBe('TP.HCM')
  })

  it('moi dong co du thong tin nhan vien (bo phan, ma so thue, hinh thuc)', async () => {
    const db = getDb()
    const emp = await setupEmployee('Nguyễn Văn A', 'A', 10_000_000)
    await lockPayrollPeriod(db, 2026, 5)

    const result = await buildPayrollSummarySheet(db, 2026, 5)
    const row = result.rows.find((r) => r.employee_id === emp.id)!
    expect(row.department).toBe('Kế toán')
    expect(row.employment_type_label).toBe('Chính thức')
    expect(row.luong_chinh).toBe(10_000_000)
  })
})
