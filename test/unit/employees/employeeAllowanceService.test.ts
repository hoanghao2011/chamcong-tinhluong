import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openDatabase, closeDatabase, getRawSqlite, getDb } from '@main/db/client'
import { runMigrations } from '@main/db/migrate'
import { runSeedIfEmpty } from '@main/seed/index'
import { createEmployee } from '@main/modules/employeeService'
import {
  listEmployeeAllowances,
  getCurrentEmployeeAllowances,
  setEmployeeAllowance,
  deleteEmployeeAllowance,
  splitAgreedSalary,
  applyAgreedSalarySplit
} from '@main/modules/employeeAllowanceService'

let workDir: string

beforeEach(async () => {
  workDir = mkdtempSync(join(tmpdir(), 'chamcong-empallow-test-'))
  const db = openDatabase(join(workDir, 'chamcong.db'))
  runMigrations(getRawSqlite())
  await runSeedIfEmpty(db, workDir)
})

afterEach(() => {
  closeDatabase()
  rmSync(workDir, { recursive: true, force: true })
})

describe('Phu cap nhan vien', () => {
  it('nhan vien moi chua co phu cap nao', async () => {
    const db = getDb()
    const emp = await createEmployee(db, { full_name: 'Nguyễn Văn A', hired_date: '2020-01-01' })
    const list = await listEmployeeAllowances(db, emp.id)
    expect(list).toHaveLength(0)
  })

  it('them 1 khoan phu cap roi doc lai dung, kem ten hien thi', async () => {
    const db = getDb()
    const emp = await createEmployee(db, { full_name: 'Nguyễn Văn A', hired_date: '2020-01-01' })
    const result = await setEmployeeAllowance(db, emp.id, {
      allowance_type_code: 'LUONG_CHINH',
      amount: 5_500_000,
      effective_from: '2026-01-01'
    })
    expect(result.ok).toBe(true)

    const list = await listEmployeeAllowances(db, emp.id)
    expect(list).toHaveLength(1)
    expect(list[0].amount).toBe(5_500_000)
    expect(list[0].allowance_type_name).toBe('Lương chính')
  })

  it('tu choi tao trung (employee, loai, hieu luc)', async () => {
    const db = getDb()
    const emp = await createEmployee(db, { full_name: 'Nguyễn Văn A', hired_date: '2020-01-01' })
    await setEmployeeAllowance(db, emp.id, {
      allowance_type_code: 'LUONG_CHINH',
      amount: 5_000_000,
      effective_from: '2026-01-01'
    })
    const result = await setEmployeeAllowance(db, emp.id, {
      allowance_type_code: 'LUONG_CHINH',
      amount: 6_000_000,
      effective_from: '2026-01-01'
    })
    expect(result.ok).toBe(false)
    expect(result.error).toMatch(/đã có/)
  })

  it('cho phep nhieu moc hieu luc khac nhau cho cung 1 loai phu cap', async () => {
    const db = getDb()
    const emp = await createEmployee(db, { full_name: 'Nguyễn Văn A', hired_date: '2020-01-01' })
    await setEmployeeAllowance(db, emp.id, {
      allowance_type_code: 'LUONG_CHINH',
      amount: 5_000_000,
      effective_from: '2020-01-01'
    })
    await setEmployeeAllowance(db, emp.id, {
      allowance_type_code: 'LUONG_CHINH',
      amount: 6_000_000,
      effective_from: '2026-01-01'
    })
    const list = await listEmployeeAllowances(db, emp.id)
    expect(list).toHaveLength(2)
  })

  it('getCurrentEmployeeAllowances lay dung gia tri hieu luc moi nhat (<=hom nay)', async () => {
    const db = getDb()
    const emp = await createEmployee(db, { full_name: 'Nguyễn Văn A', hired_date: '2020-01-01' })
    await setEmployeeAllowance(db, emp.id, {
      allowance_type_code: 'LUONG_CHINH',
      amount: 5_000_000,
      effective_from: '2020-01-01'
    })
    await setEmployeeAllowance(db, emp.id, {
      allowance_type_code: 'PC_COM',
      amount: 1_000_000,
      effective_from: '2020-01-01'
    })
    const current = await getCurrentEmployeeAllowances(db, emp.id)
    expect(current.LUONG_CHINH).toBe(5_000_000)
    expect(current.PC_COM).toBe(1_000_000)
  })

  it('getCurrentEmployeeAllowances bo qua gia tri chua den hieu luc (tuong lai)', async () => {
    const db = getDb()
    const emp = await createEmployee(db, { full_name: 'Nguyễn Văn A', hired_date: '2020-01-01' })
    await setEmployeeAllowance(db, emp.id, {
      allowance_type_code: 'LUONG_CHINH',
      amount: 5_000_000,
      effective_from: '2020-01-01'
    })
    await setEmployeeAllowance(db, emp.id, {
      allowance_type_code: 'LUONG_CHINH',
      amount: 9_000_000,
      effective_from: '2099-01-01' // tuong lai xa, chua den hieu luc
    })
    const current = await getCurrentEmployeeAllowances(db, emp.id)
    expect(current.LUONG_CHINH).toBe(5_000_000)
  })

  it('xoa 1 khoan phu cap hoat dong dung', async () => {
    const db = getDb()
    const emp = await createEmployee(db, { full_name: 'Nguyễn Văn A', hired_date: '2020-01-01' })
    const created = await setEmployeeAllowance(db, emp.id, {
      allowance_type_code: 'LUONG_CHINH',
      amount: 5_000_000,
      effective_from: '2026-01-01'
    })
    await deleteEmployeeAllowance(db, created.id!)
    const list = await listEmployeeAllowances(db, emp.id)
    expect(list).toHaveLength(0)
  })

  it('phu cap cua nhan vien khac nhau khong anh huong lan nhau', async () => {
    const db = getDb()
    const emp1 = await createEmployee(db, { full_name: 'A', hired_date: '2020-01-01' })
    const emp2 = await createEmployee(db, { full_name: 'B', hired_date: '2020-01-01' })
    await setEmployeeAllowance(db, emp1.id, {
      allowance_type_code: 'LUONG_CHINH',
      amount: 5_000_000,
      effective_from: '2026-01-01'
    })
    const list2 = await listEmployeeAllowances(db, emp2.id)
    expect(list2).toHaveLength(0)
  })
})

const DEFAULT_CAPS = {
  TRAN_PC_COM: 1_200_000,
  TRAN_PC_DONG_PHUC: 400_000,
  TRAN_PC_DIEN_THOAI: 300_000,
  TRAN_PC_DI_LAI: 900_000,
  TRAN_PC_LUONG_CONG_VIEC: 15_000_000,
  TRAN_PC_TRACH_NHIEM: 10_000_000
}

describe('splitAgreedSalary - chia luong thoa thuan thanh 8 khoan (thuan tuy, khong DB)', () => {
  it('luong 20 trieu: dung het cac khoan dau, Luong cong viec nhan phan con lai, Trach nhiem va Nha o = 0', () => {
    const result = splitAgreedSalary(20_000_000, 5_500_000, DEFAULT_CAPS)
    expect(result.LUONG_CHINH).toBe(5_500_000)
    expect(result.PC_COM).toBe(1_200_000)
    expect(result.PC_DONG_PHUC).toBe(400_000)
    expect(result.PC_DIEN_THOAI).toBe(300_000)
    expect(result.PC_DI_LAI).toBe(900_000)
    expect(result.LUONG_CONG_VIEC).toBe(11_700_000)
    expect(result.PC_TRACH_NHIEM).toBe(0)
    expect(result.PC_NHA_O).toBe(0)
    const sum = Object.values(result).reduce((a, b) => a + b, 0)
    expect(sum).toBe(20_000_000)
  })

  it('luong 40 trieu: dung het ca Trach nhiem, phan du vao Nha o', () => {
    const result = splitAgreedSalary(40_000_000, 5_500_000, DEFAULT_CAPS)
    expect(result.LUONG_CHINH).toBe(5_500_000)
    expect(result.PC_COM).toBe(1_200_000)
    expect(result.PC_DONG_PHUC).toBe(400_000)
    expect(result.PC_DIEN_THOAI).toBe(300_000)
    expect(result.PC_DI_LAI).toBe(900_000)
    expect(result.LUONG_CONG_VIEC).toBe(15_000_000)
    expect(result.PC_TRACH_NHIEM).toBe(10_000_000)
    expect(result.PC_NHA_O).toBe(6_700_000)
    const sum = Object.values(result).reduce((a, b) => a + b, 0)
    expect(sum).toBe(40_000_000)
  })

  it('luong thoa thuan bang dung luong CB: tat ca cac khoan con lai = 0', () => {
    const result = splitAgreedSalary(5_500_000, 5_500_000, DEFAULT_CAPS)
    expect(result.LUONG_CHINH).toBe(5_500_000)
    expect(result.PC_COM).toBe(0)
    expect(result.PC_NHA_O).toBe(0)
  })

  it('luong CB vuot qua luong thoa thuan: cac khoan con lai = 0, khong am', () => {
    const result = splitAgreedSalary(5_000_000, 5_500_000, DEFAULT_CAPS)
    expect(result.LUONG_CHINH).toBe(5_500_000)
    expect(result.PC_COM).toBe(0)
    expect(result.PC_NHA_O).toBe(0)
  })
})

describe('applyAgreedSalarySplit - ghi 8 khoan phu cap vao DB', () => {
  it('tao dung 8 dong voi cung 1 ngay hieu luc, giu lich su cu', async () => {
    const db = getDb()
    const emp = await createEmployee(db, { full_name: 'Nguyễn Văn A', hired_date: '2020-01-01' })
    // Seed mac dinh da co san 6 tham so TRAN_PC_* (xem DEFAULT_PARAMETERS), khong can tao them.

    const result = await applyAgreedSalarySplit(db, emp.id, 20_000_000, 5_500_000, '2026-02-01')
    expect(result.ok).toBe(true)

    const list = await listEmployeeAllowances(db, emp.id)
    expect(list).toHaveLength(8)
    const current = await getCurrentEmployeeAllowances(db, emp.id)
    expect(current.LUONG_CHINH).toBe(5_500_000)
    expect(current.LUONG_CONG_VIEC).toBe(11_700_000)
  })

  it('tu choi neu da co khoan voi cung ngay hieu luc do', async () => {
    const db = getDb()
    const emp = await createEmployee(db, { full_name: 'Nguyễn Văn A', hired_date: '2020-01-01' })
    await setEmployeeAllowance(db, emp.id, {
      allowance_type_code: 'LUONG_CHINH',
      amount: 5_000_000,
      effective_from: '2026-01-01'
    })

    const result = await applyAgreedSalarySplit(db, emp.id, 20_000_000, 5_500_000, '2026-01-01')
    expect(result.ok).toBe(false)
    expect(result.error).toMatch(/đã có/)

    const list = await listEmployeeAllowances(db, emp.id)
    expect(list).toHaveLength(1)
  })
})
