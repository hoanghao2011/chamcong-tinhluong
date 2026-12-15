import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { eq, and } from 'drizzle-orm'
import { openDatabase, closeDatabase, getRawSqlite, getDb } from '@main/db/client'
import { runMigrations } from '@main/db/migrate'
import { runSeedIfEmpty } from '@main/seed/index'
import { createEmployee, setEmployeeResigned } from '@main/modules/employeeService'
import { saveAttendanceCells } from '@main/modules/attendanceService'
import { saveAdvances } from '@main/modules/advanceService'
import { createHoliday } from '@main/modules/holidayService'
import { previewPayroll, lockPayrollPeriod, unlockPayrollPeriod, getLockedPayroll } from '@main/modules/payrollCalculationService'
import { createContract } from '@main/modules/contractService'
import { employeeAllowances, payrollPeriods } from '@main/db/schema'

let workDir: string

beforeEach(async () => {
  workDir = mkdtempSync(join(tmpdir(), 'chamcong-calc-test-'))
  const db = openDatabase(join(workDir, 'chamcong.db'))
  runMigrations(getRawSqlite())
  await runSeedIfEmpty(db, workDir)
})

afterEach(() => {
  closeDatabase()
  rmSync(workDir, { recursive: true, force: true })
})

/** Tao du lieu nhu Ca kiem thu 1 cua payrollCases.test.ts (NV chinh thuc, co BH, 1 NPT) nhung qua DB that. */
async function setupTestCase1Employee(): Promise<{ id: string; employee_code: string }> {
  const db = getDb()
  const emp = await createEmployee(db, {
    full_name: 'Nguyễn Văn A',
    hired_date: '2020-01-01', // da lam lau, chac chan khong con thu viec
    employment_type: 'OFFICIAL',
    participate_insurance: true,
    dependents_count: 1
  })

  // HD chinh thuc khong xac dinh thoi han, dang hieu luc - de khong roi vao dien
  // khau tru 10% danh cho "khong ky HDLD hoac HDLD duoi 3 thang" (muc 3 dac ta thue).
  await createContract(db, emp.id, {
    contract_no: '01',
    contract_type: 'OFFICIAL',
    sign_date: '2020-01-01',
    start_date: '2020-01-01'
  })

  // Tong = 20_000_000 (khop dung TONG_MUC_LUONG cua Ca kiem thu 1 trong payrollCases.test.ts);
  // LUONG_CONG_VIEC la khoan "bu" de tong dung bang 20tr, khong anh huong cac dong kiem tra khac
  // vi no khong duoc tham chieu boi bat ky cong thuc nao trong DEFAULT_PAYROLL_COMPONENTS.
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

  // 21 ngay cong "8" (he so 1) + 1 ngay "K1/2" (he so 0.5) = 21.5 ngay cong
  const updates = Array.from({ length: 21 }, (_, i) => ({
    employee_id: emp.id,
    date: `2026-03-${String(i + 1).padStart(2, '0')}`,
    code: '8'
  }))
  updates.push({ employee_id: emp.id, date: '2026-03-22', code: 'K1/2' })
  await saveAttendanceCells(db, updates)

  await saveAdvances(db, 2026, 3, [{ employee_id: emp.id, tam_ung: 2_000_000 }])

  return emp
}

describe('Tinh luong end-to-end tu du lieu that (Ca kiem thu 1)', () => {
  it('previewPayroll tra ve ket qua khop voi ca kiem thu 1', async () => {
    const emp = await setupTestCase1Employee()
    const db = getDb()

    const result = await previewPayroll(db, 2026, 3)
    expect(result.items).toHaveLength(1)
    const item = result.items[0]
    expect(item.employee_id).toBe(emp.id)
    expect(item.error).toBeUndefined()

    expect(item.values.NGAY_CONG).toBe(21.5)
    expect(item.values.LUONG_CONG).toBe(16_538_462)
    expect(item.values.BH_NLD).toBe(577_500)
    expect(item.values.BH_DN).toBe(1_182_500)
    expect(item.values.MIEN_THUE).toBe(2_828_077)
    expect(item.values.TN_CHIU_THUE).toBe(13_710_385)
    expect(item.values.THUE_TNCN).toBe(0)
    expect(item.values.THUC_NHAN).toBe(13_960_962)
  })

  it('khoa ky luu dung snapshot, mo lai duoc, khong khoa 2 lan', async () => {
    await setupTestCase1Employee()
    const db = getDb()

    const lockResult = await lockPayrollPeriod(db, 2026, 3)
    expect(lockResult.ok).toBe(true)
    expect(lockResult.savedCount).toBe(1)

    const period = await db
      .select()
      .from(payrollPeriods)
      .where(and(eq(payrollPeriods.year, 2026), eq(payrollPeriods.month, 3)))
      .get()
    expect(period?.status).toBe('LOCKED')

    const locked = await getLockedPayroll(db, 2026, 3)
    expect(locked).toHaveLength(1)
    expect(locked[0].values.THUC_NHAN).toBe(13_960_962)

    const secondLock = await lockPayrollPeriod(db, 2026, 3)
    expect(secondLock.ok).toBe(false)

    const unlockResult = await unlockPayrollPeriod(db, 2026, 3)
    expect(unlockResult.ok).toBe(true)

    const periodAfterUnlock = await db
      .select()
      .from(payrollPeriods)
      .where(and(eq(payrollPeriods.year, 2026), eq(payrollPeriods.month, 3)))
      .get()
    expect(periodAfterUnlock?.status).toBe('OPEN')
  })

  it('khong cho khoa ky da khoa tu truoc', async () => {
    await setupTestCase1Employee()
    const db = getDb()
    await lockPayrollPeriod(db, 2026, 3)

    const result = await lockPayrollPeriod(db, 2026, 3)
    expect(result.ok).toBe(false)
    expect(result.error).toMatch(/đã khóa/)
  })

  it('mot nhan vien thu viec (AUTO, moi vao) duoc tinh dung LA_THU_VIEC=1', async () => {
    const db = getDb()
    const emp = await createEmployee(db, {
      full_name: 'Thử việc mới',
      hired_date: '2026-03-20', // moi vao, chua du NGAY_THU_VIEC (30 ngay mac dinh) tinh den cuoi thang 3
      employment_type: 'AUTO',
      participate_insurance: false,
      dependents_count: 0
    })
    await db
      .insert(employeeAllowances)
      .values({ employee_id: emp.id, allowance_type_code: 'LUONG_CHINH', amount: 5_000_000, effective_from: '2026-01-01' })
      .run()
    await saveAttendanceCells(db, [{ employee_id: emp.id, date: '2026-03-25', code: '8' }])

    const result = await previewPayroll(db, 2026, 3)
    const item = result.items.find((i) => i.employee_id === emp.id)!
    expect(item.values.LA_THU_VIEC).toBe(1)
  })

  it('nhan vien chinh thuc lau nam duoc tinh LA_THU_VIEC=0', async () => {
    const db = getDb()
    const emp = await createEmployee(db, {
      full_name: 'Lâu năm',
      hired_date: '2020-01-01',
      employment_type: 'AUTO',
      participate_insurance: false,
      dependents_count: 0
    })
    await db
      .insert(employeeAllowances)
      .values({ employee_id: emp.id, allowance_type_code: 'LUONG_CHINH', amount: 5_000_000, effective_from: '2026-01-01' })
      .run()

    const result = await previewPayroll(db, 2026, 3)
    const item = result.items.find((i) => i.employee_id === emp.id)!
    expect(item.values.LA_THU_VIEC).toBe(0)
  })

  it('nhan vien chi co LUONG_CHINH (thieu cac phu cap PC_COM, PC_DONG_PHUC...) van tinh duoc, khong bao loi', async () => {
    const db = getDb()
    const emp = await createEmployee(db, {
      full_name: 'Thiếu phụ cấp',
      hired_date: '2020-01-01',
      employment_type: 'OFFICIAL',
      participate_insurance: true,
      dependents_count: 0
    })
    // CHI gan LUONG_CHINH, co tinh khong gan PC_COM/PC_DONG_PHUC/PC_DIEN_THOAI/PC_DI_LAI
    // (truoc day se lam cong thuc MIEN_THUE bao loi "bien khong ton tai")
    await db
      .insert(employeeAllowances)
      .values({ employee_id: emp.id, allowance_type_code: 'LUONG_CHINH', amount: 10_000_000, effective_from: '2026-01-01' })
      .run()
    await saveAttendanceCells(db, [{ employee_id: emp.id, date: '2026-03-03', code: '8' }])

    const result = await previewPayroll(db, 2026, 3)
    const item = result.items.find((i) => i.employee_id === emp.id)!
    expect(item.error).toBeUndefined()
    expect(item.values.PC_COM).toBe(0)
    expect(item.values.PC_DONG_PHUC).toBe(0)
    expect(item.values.MIEN_THUE).toBeDefined()
  })
})

describe('Di lam ngay le duoc tinh x4 luong cong', () => {
  async function setupHolidayEmployee(): Promise<{ id: string }> {
    const db = getDb()
    const emp = await createEmployee(db, {
      full_name: 'Test ngày lễ',
      hired_date: '2020-01-01',
      employment_type: 'OFFICIAL',
      participate_insurance: false,
      dependents_count: 0
    })
    // CONG_CHUAN mac dinh = 26 ngay, dat LUONG_CHINH = 26_000_000 de LUONG_NGAY = 1_000_000,
    // de tinh tay cho de kiem chung.
    await db
      .insert(employeeAllowances)
      .values({ employee_id: emp.id, allowance_type_code: 'LUONG_CHINH', amount: 26_000_000, effective_from: '2026-01-01' })
      .run()
    return emp
  }

  it('ngay le co di lam (ma cham cong la ngay cong) duoc tinh 4 cong thay 1 cong', async () => {
    const db = getDb()
    const emp = await setupHolidayEmployee()
    await createHoliday(db, { year: 2026, date: '2026-04-30', name: 'Giải phóng miền Nam' })
    // 1 ngay thuong + 1 ngay le co di lam = 1 + 1 = 2 "cong goc", nhung ngay le
    // duoc quy doi thanh 4 cong nen tong NGAY_CONG_LE*3 + NGAY_CONG = 2 + 1*3 = 5 cong
    await saveAttendanceCells(db, [
      { employee_id: emp.id, date: '2026-04-29', code: '8' },
      { employee_id: emp.id, date: '2026-04-30', code: '8' }
    ])

    const result = await previewPayroll(db, 2026, 4)
    const item = result.items.find((i) => i.employee_id === emp.id)!
    expect(item.error).toBeUndefined()
    expect(item.values.NGAY_CONG).toBe(2)
    expect(item.values.NGAY_CONG_LE).toBe(1)
    expect(item.values.LUONG_CONG).toBe(5_000_000) // LUONG_NGAY(1tr) * (NGAY_CONG(2) + NGAY_CONG_LE(1)*3)
  })

  it('ngay le nhung nghi phep (khong di lam) thi KHONG duoc tinh x4', async () => {
    const db = getDb()
    const emp = await setupHolidayEmployee()
    await createHoliday(db, { year: 2026, date: '2026-04-30', name: 'Giải phóng miền Nam' })
    await saveAttendanceCells(db, [{ employee_id: emp.id, date: '2026-04-30', code: 'PN' }])

    const result = await previewPayroll(db, 2026, 4)
    const item = result.items.find((i) => i.employee_id === emp.id)!
    expect(item.values.NGAY_CONG_LE).toBe(0)
    expect(item.values.NGAY_CONG).toBe(0)
    expect(item.values.LUONG_CONG).toBe(0)
  })

  it('ty le huong phu cap mien thue KHONG bi day sai len boi ngay le x4 (van dung tren NGAY_CONG goc)', async () => {
    const db = getDb()
    const emp = await setupHolidayEmployee()
    await createHoliday(db, { year: 2026, date: '2026-04-30', name: 'Giải phóng miền Nam' })
    // Chi di lam dung 1 ngay le trong ca thang (26 cong chuan) → NGAY_CONG goc = 1,
    // rat nho so CONG_CHUAN. Neu NGAY_CONG bi "an" nhan 4 thi TY_LE_HUONG se bi day
    // sai len gan 1 (4/26), dung phai van ~1/26.
    await saveAttendanceCells(db, [{ employee_id: emp.id, date: '2026-04-30', code: '8' }])

    const result = await previewPayroll(db, 2026, 4)
    const item = result.items.find((i) => i.employee_id === emp.id)!
    expect(item.values.NGAY_CONG).toBe(1)
    expect(item.values.NGAY_CONG_LE).toBe(1)
  })

  it('ngay thuong (khong phai ngay le) van tinh 1 cong binh thuong, khong bi anh huong', async () => {
    const db = getDb()
    const emp = await setupHolidayEmployee()
    await createHoliday(db, { year: 2026, date: '2026-04-30', name: 'Giải phóng miền Nam' })
    await saveAttendanceCells(db, [{ employee_id: emp.id, date: '2026-04-15', code: '8' }])

    const result = await previewPayroll(db, 2026, 4)
    const item = result.items.find((i) => i.employee_id === emp.id)!
    expect(item.values.NGAY_CONG).toBe(1)
    expect(item.values.NGAY_CONG_LE).toBe(0)
    expect(item.values.LUONG_CONG).toBe(1_000_000)
  })
})

describe('Nhan vien nghi viec van duoc tinh luong cho ky truoc/trong thang nghi, chi an tu ky sau', () => {
  it('nghi viec GIUA thang dang tinh (vd nghi ngay 15/4) van xuat hien trong bang luong thang 4', async () => {
    const db = getDb()
    const emp = await createEmployee(db, {
      full_name: 'Nghỉ giữa tháng',
      hired_date: '2020-01-01',
      employment_type: 'OFFICIAL',
      participate_insurance: false,
      dependents_count: 0
    })
    await db
      .insert(employeeAllowances)
      .values({ employee_id: emp.id, allowance_type_code: 'LUONG_CHINH', amount: 10_000_000, effective_from: '2026-01-01' })
      .run()
    await saveAttendanceCells(db, [{ employee_id: emp.id, date: '2026-04-10', code: '8' }])
    await setEmployeeResigned(db, emp.id, '2026-04-15')

    const result = await previewPayroll(db, 2026, 4)
    const item = result.items.find((i) => i.employee_id === emp.id)
    expect(item).toBeDefined()
    expect(item?.error).toBeUndefined()
  })

  it('nghi viec tu THANG TRUOC se KHONG xuat hien trong bang luong thang sau', async () => {
    const db = getDb()
    const emp = await createEmployee(db, {
      full_name: 'Nghỉ từ tháng trước',
      hired_date: '2020-01-01',
      employment_type: 'OFFICIAL',
      participate_insurance: false,
      dependents_count: 0
    })
    await db
      .insert(employeeAllowances)
      .values({ employee_id: emp.id, allowance_type_code: 'LUONG_CHINH', amount: 10_000_000, effective_from: '2026-01-01' })
      .run()
    await setEmployeeResigned(db, emp.id, '2026-04-15')

    const resultApril = await previewPayroll(db, 2026, 4)
    expect(resultApril.items.some((i) => i.employee_id === emp.id)).toBe(true)

    const resultMay = await previewPayroll(db, 2026, 5)
    expect(resultMay.items.some((i) => i.employee_id === emp.id)).toBe(false)
  })
})
