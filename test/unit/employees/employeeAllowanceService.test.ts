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
  deleteEmployeeAllowance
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
