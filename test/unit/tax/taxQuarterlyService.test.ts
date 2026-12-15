import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openDatabase, closeDatabase, getRawSqlite, getDb } from '@main/db/client'
import { runMigrations } from '@main/db/migrate'
import { runSeedIfEmpty } from '@main/seed/index'
import { createEmployee } from '@main/modules/employeeService'
import { createContract } from '@main/modules/contractService'
import { saveAttendanceCells } from '@main/modules/attendanceService'
import { lockPayrollPeriod } from '@main/modules/payrollCalculationService'
import {
  buildQuarterlyTaxResult,
  determineTaxForm,
  monthsOfQuarter,
  saveTaxReturn,
  getLastTaxReturn,
  diffIndicators
} from '@main/modules/taxQuarterlyService'
import { employeeAllowances } from '@main/db/schema'

let workDir: string

beforeEach(async () => {
  workDir = mkdtempSync(join(tmpdir(), 'chamcong-tax-quarterly-test-'))
  const db = openDatabase(join(workDir, 'chamcong.db'))
  runMigrations(getRawSqlite())
  await runSeedIfEmpty(db, workDir)
})

afterEach(() => {
  closeDatabase()
  rmSync(workDir, { recursive: true, force: true })
})

async function setLuongChinh(employeeId: string, amount: number, effectiveFrom: string): Promise<void> {
  const db = getDb()
  await db.insert(employeeAllowances).values({ employee_id: employeeId, allowance_type_code: 'LUONG_CHINH', amount, effective_from: effectiveFrom }).run()
}

/** Cham cong du 1 thang (dung CONG_CHUAN mac dinh 26 ngay) de luong = dung LUONG_CHINH da khai. */
async function fillFullMonth(employeeId: string, year: number, month: number): Promise<void> {
  const db = getDb()
  const daysInMonth = new Date(year, month, 0).getDate()
  const updates = []
  for (let d = 1; d <= daysInMonth; d++) {
    const date = new Date(year, month - 1, d)
    const isWeekend = date.getDay() === 0
    if (isWeekend) continue
    updates.push({ employee_id: employeeId, date: `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`, code: '8' })
  }
  // Can du 26 "cong" de khop CONG_CHUAN=26; neu thang co it ngay lam viec hon thi lap lai
  // bang cach cham them cac ngay Chu nhat cho du 26 (don gian hoa, khong anh huong ket qua
  // vi ca kiem thu chi quan tam LUONG_CONG = LUONG_CHINH khi NGAY_CONG = CONG_CHUAN).
  let i = 0
  while (updates.length < 26) {
    const sunday = new Date(year, month - 1, 1 + i)
    i++
    if (sunday.getMonth() !== month - 1) break
    if (sunday.getDay() === 0) {
      updates.push({ employee_id: employeeId, date: `${year}-${String(month).padStart(2, '0')}-${String(sunday.getDate()).padStart(2, '0')}`, code: '8' })
    }
  }
  await saveAttendanceCells(db, updates.slice(0, 26))
}

describe('determineTaxForm', () => {
  it('tu quy 3/2026 tro di dung TT89', () => {
    expect(determineTaxForm(2026, 3)).toBe('TT89')
    expect(determineTaxForm(2026, 4)).toBe('TT89')
    expect(determineTaxForm(2027, 1)).toBe('TT89')
  })
  it('truoc quy 3/2026 dung TT80', () => {
    expect(determineTaxForm(2026, 2)).toBe('TT80')
    expect(determineTaxForm(2025, 4)).toBe('TT80')
  })
})

describe('monthsOfQuarter', () => {
  it('tra ve dung 3 thang cua tung quy', () => {
    expect(monthsOfQuarter(1)).toEqual([1, 2, 3])
    expect(monthsOfQuarter(4)).toEqual([10, 11, 12])
  })
})

/**
 * Dung dung 4 nhan vien A/B/C/D cua Ca kiem thu muc 8 dac ta thue TNCN, quy 4/2026
 * (thang 10,11,12), mau TT89. Chi tao du lieu cho thang 11 va 12 (nhu de bai), thang
 * 10 khong co ai lam -> khong khoa ky thang 10 nham, tranh anh huong ket qua.
 */
async function setupCase8Employees(): Promise<void> {
  const db = getDb()

  // NV A: HDLD 12 thang, cu tru, 0 NPT, 15.000.000 x 3 thang nhung de bai chi dung
  // thang 11+12 de khop voi du lieu demo da co - o day tao rieng ca 3 thang theo dung de bai.
  const a = await createEmployee(db, {
    full_name: 'Nhân viên A',
    hired_date: '2020-01-01',
    employment_type: 'OFFICIAL',
    participate_insurance: true,
    dependents_count: 0,
    tax_code: 'MST-A'
  })
  await createContract(db, a.id, { contract_no: 'A01', contract_type: 'OFFICIAL', sign_date: '2026-01-01', start_date: '2026-01-01', duration_months: 12, end_date: '2026-12-31' })
  await setLuongChinh(a.id, 15_000_000, '2026-01-01')

  // NV B: HDLD khong thoi han, cu tru, 0 NPT, 30.000.000 x 3 thang
  const b = await createEmployee(db, {
    full_name: 'Nhân viên B',
    hired_date: '2019-01-01',
    employment_type: 'OFFICIAL',
    participate_insurance: true,
    dependents_count: 0,
    tax_code: 'MST-B'
  })
  await createContract(db, b.id, { contract_no: 'B01', contract_type: 'OFFICIAL', sign_date: '2019-01-01', start_date: '2019-01-01' })
  await setLuongChinh(b.id, 30_000_000, '2026-01-01')

  // NV C: HD 2 thang, cu tru, khong cam ket 08, 6.000.000 chi thang 11
  const c = await createEmployee(db, {
    full_name: 'Nhân viên C',
    hired_date: '2026-11-01',
    employment_type: 'OFFICIAL',
    participate_insurance: false,
    dependents_count: 0,
    tax_code: 'MST-C'
  })
  await createContract(db, c.id, { contract_no: 'C01', contract_type: 'OFFICIAL', sign_date: '2026-11-01', start_date: '2026-11-01', duration_months: 2, end_date: '2026-12-31' })
  await setLuongChinh(c.id, 6_000_000, '2026-01-01')

  // NV D: HD 2 thang, cu tru, 4.000.000 chi thang 12
  const d = await createEmployee(db, {
    full_name: 'Nhân viên D',
    hired_date: '2026-12-01',
    employment_type: 'OFFICIAL',
    participate_insurance: false,
    dependents_count: 0,
    tax_code: 'MST-D'
  })
  await createContract(db, d.id, { contract_no: 'D01', contract_type: 'OFFICIAL', sign_date: '2026-12-01', start_date: '2026-12-01', duration_months: 2, end_date: '2027-01-31' })
  await setLuongChinh(d.id, 4_000_000, '2026-01-01')

  // A, B lam viec du ca 3 thang cua quy (dung theo gia dinh de bai "x3 thang").
  // Thang 11 them C, thang 12 them D (het HD sau 30/11/2026 nen C khong con thang 12).
  await fillFullMonth(a.id, 2026, 10)
  await fillFullMonth(b.id, 2026, 10)
  await fillFullMonth(a.id, 2026, 11)
  await fillFullMonth(b.id, 2026, 11)
  await fillFullMonth(c.id, 2026, 11)
  await fillFullMonth(a.id, 2026, 12)
  await fillFullMonth(b.id, 2026, 12)
  await fillFullMonth(d.id, 2026, 12)

  const lockOct = await lockPayrollPeriod(db, 2026, 10)
  expect(lockOct.ok).toBe(true)
  const lockNov = await lockPayrollPeriod(db, 2026, 11)
  expect(lockNov.ok).toBe(true)
  const lockDec = await lockPayrollPeriod(db, 2026, 12)
  expect(lockDec.ok).toBe(true)
}

describe('buildQuarterlyTaxResult - Ca kiem thu muc 8 (quy 4/2026, mau TT89)', () => {
  it('tinh dung cac chi tieu [15]-[45] theo vi du A/B/C/D', async () => {
    await setupCase8Employees()
    const db = getDb()

    const result = await buildQuarterlyTaxResult(db, 2026, 4)

    expect(result.formCode).toBe('TT89')
    expect(result.unlockedMonths).toEqual([])
    expect(result.lockedMonths).toEqual([10, 11, 12])

    const i = result.indicators
    expect(i.i15_tong_so_nld).toBe(4)
    expect(i.i16_cu_tru_co_hdld).toBe(2)
    expect(i.i17_tong_da_khau_tru).toBe(2)
    expect(i.i18_cu_tru).toBe(2)
    expect(i.i19_khong_cu_tru).toBe(0)
    expect(i.i20_tong_tnct).toBe(145_000_000)
    expect(i.i21_tnct_cu_tru).toBe(145_000_000)
    expect(i.i22_tnct_khong_cu_tru).toBe(0)
    expect(i.i29_tong_tnct_khau_tru).toBe(96_000_000)
    expect(i.i30_tnct_khau_tru_cu_tru).toBe(96_000_000)
    expect(i.i32_tntt).toBe(40_050_000)
    expect(i.i33_tntt_cu_tru).toBe(40_050_000)
    expect(i.i35_thue_phai_khau_tru).toBe(2_505_000)
    expect(i.i42_tong_da_khau_tru_thue).toBe(2_505_000)
    expect(i.i43_da_khau_tru_cu_tru).toBe(2_505_000)
    expect(i.i44_da_khau_tru_khong_cu_tru).toBe(0)
  })

  it('bang chi tiet co 4 dong, khop voi tung nguoi', async () => {
    await setupCase8Employees()
    const db = getDb()
    const result = await buildQuarterlyTaxResult(db, 2026, 4)

    expect(result.details).toHaveLength(4)
    const b = result.details.find((d) => d.full_name === 'Nhân viên B')!
    expect(b.tong_thu_nhap).toBe(90_000_000)
    expect(b.thue_da_khau_tru).toBe(1_905_000)
    const c = result.details.find((d) => d.full_name === 'Nhân viên C')!
    expect(c.tong_thu_nhap).toBe(6_000_000)
    expect(c.thue_da_khau_tru).toBe(600_000)
    const a = result.details.find((d) => d.full_name === 'Nhân viên A')!
    expect(a.thue_da_khau_tru).toBe(0)
    const d = result.details.find((d) => d.full_name === 'Nhân viên D')!
    expect(d.thue_da_khau_tru).toBe(0)
  })

  it('KHONG canh bao KHAU_TRU_10_ZERO cho NV D (duoi nguong 5tr, thue=0 la dung)', async () => {
    await setupCase8Employees()
    const db = getDb()
    const result = await buildQuarterlyTaxResult(db, 2026, 4)
    expect(result.warnings.some((w) => w.code === 'KHAU_TRU_10_ZERO')).toBe(false)
  })

  it('canh bao khi co thang chua khoa trong quy', async () => {
    const db = getDb()
    const emp = await createEmployee(db, {
      full_name: 'Chỉ 1 tháng',
      hired_date: '2020-01-01',
      employment_type: 'OFFICIAL',
      participate_insurance: false,
      dependents_count: 0,
      tax_code: 'MST-X'
    })
    await createContract(db, emp.id, { contract_no: 'X01', contract_type: 'OFFICIAL', sign_date: '2020-01-01', start_date: '2020-01-01' })
    await setLuongChinh(emp.id, 10_000_000, '2026-01-01')
    await fillFullMonth(emp.id, 2026, 11)
    const lockResult = await lockPayrollPeriod(db, 2026, 11)
    expect(lockResult.ok).toBe(true)
    // Thang 10, 12 khong khoa -> chi quy con thieu du lieu, phai co canh bao.

    const result = await buildQuarterlyTaxResult(db, 2026, 4)
    expect(result.warnings.some((w) => w.code === 'UNLOCKED_MONTH')).toBe(true)
  })
})

describe('saveTaxReturn / diffIndicators (muc 4.7 Luu ban da nop)', () => {
  it('lan dau luu lan_khai = 0, lan sau tu tang', async () => {
    await setupCase8Employees()
    const db = getDb()
    const result = await buildQuarterlyTaxResult(db, 2026, 4)

    const first = await saveTaxReturn(db, 2026, 4, result.formCode, result.indicators, '2027-01-20')
    expect(first.lanKhai).toBe(0)

    const second = await saveTaxReturn(db, 2026, 4, result.formCode, result.indicators, '2027-02-05')
    expect(second.lanKhai).toBe(1)

    const last = await getLastTaxReturn(db, 2026, 4)
    expect(last?.lanKhai).toBe(1)
  })

  it('diffIndicators phat hien chenh lech khi so lieu doi sau khi da luu', async () => {
    await setupCase8Employees()
    const db = getDb()
    const before = await buildQuarterlyTaxResult(db, 2026, 4)
    const saved = await saveTaxReturn(db, 2026, 4, before.formCode, before.indicators, '2027-01-20')

    const diffsNone = diffIndicators(saved.indicators, before.indicators)
    expect(diffsNone).toHaveLength(0)

    const changed = { ...before.indicators, i35_thue_phai_khau_tru: before.indicators.i35_thue_phai_khau_tru + 100_000 }
    const diffs = diffIndicators(saved.indicators, changed)
    expect(diffs).toHaveLength(1)
    expect(diffs[0].key).toBe('i35_thue_phai_khau_tru')
  })
})
