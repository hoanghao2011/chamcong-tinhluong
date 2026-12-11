import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openDatabase, closeDatabase, getRawSqlite, getDb } from '@main/db/client'
import { runMigrations } from '@main/db/migrate'
import {
  generateNextEmployeeCode,
  createEmployee,
  listEmployees,
  updateEmployee,
  setEmployeeResigned
} from '@main/modules/employeeService'

let workDir: string

beforeEach(() => {
  workDir = mkdtempSync(join(tmpdir(), 'chamcong-emp-test-'))
  const db = openDatabase(join(workDir, 'chamcong.db'))
  runMigrations(getRawSqlite())
  void db
})

afterEach(() => {
  closeDatabase()
  rmSync(workDir, { recursive: true, force: true })
})

describe('Sinh ma nhan vien tu dong', () => {
  it('sinh NV001 khi chua co nhan vien nao', async () => {
    const db = getDb()
    expect(await generateNextEmployeeCode(db)).toBe('NV001')
  })

  it('sinh ma ke tiep dua tren ma lon nhat hien co', async () => {
    const db = getDb()
    await createEmployee(db, { full_name: 'A', hired_date: '2026-01-01' })
    await createEmployee(db, { full_name: 'B', hired_date: '2026-01-01' })
    expect(await generateNextEmployeeCode(db)).toBe('NV003')
  })

  it('tao nhan vien voi ma trung bao loi', async () => {
    const db = getDb()
    await createEmployee(db, { full_name: 'A', hired_date: '2026-01-01' }, 'NV001')
    await expect(createEmployee(db, { full_name: 'B', hired_date: '2026-01-01' }, 'NV001')).rejects.toThrow(
      /đã tồn tại/
    )
  })
})

describe('CRUD nhan vien', () => {
  it('tao, cap nhat, nghi viec, va loc danh sach dung', async () => {
    const db = getDb()
    const created = await createEmployee(db, { full_name: 'Nguyễn Văn A', hired_date: '2026-01-01' })
    expect(created.employee_code).toBe('NV001')

    await updateEmployee(db, created.id, { position: 'Kế toán' })
    const afterUpdate = await listEmployees(db)
    expect(afterUpdate[0].position).toBe('Kế toán')

    await setEmployeeResigned(db, created.id, '2026-06-01')
    const activeOnly = await listEmployees(db)
    expect(activeOnly).toHaveLength(0)

    const withResigned = await listEmployees(db, { includeResigned: true })
    expect(withResigned).toHaveLength(1)
    expect(withResigned[0].resigned).toBe(true)
  })

  it('tim kiem theo ma hoac ten khong phan biet hoa thuong', async () => {
    const db = getDb()
    await createEmployee(db, { full_name: 'Nguyễn Văn A', hired_date: '2026-01-01' })
    await createEmployee(db, { full_name: 'Trần Thị B', hired_date: '2026-01-01' })

    const bySearch = await listEmployees(db, { search: 'văn a' })
    expect(bySearch).toHaveLength(1)
    expect(bySearch[0].full_name).toBe('Nguyễn Văn A')

    const byCode = await listEmployees(db, { search: 'nv002' })
    expect(byCode).toHaveLength(1)
    expect(byCode[0].full_name).toBe('Trần Thị B')
  })

  it('danh sach luon sap xep theo ma nhan vien, khong phu thuoc thu tu tao', async () => {
    const db = getDb()
    // Tao theo thu tu B, roi A, roi C - ma tu sinh se la NV001=B, NV002=A, NV003=C
    // nhung ket qua PHAI sap theo ma (NV001, NV002, NV003), khong phai theo thoi gian tao
    await createEmployee(db, { full_name: 'Nhân viên B', hired_date: '2026-01-01' })
    await createEmployee(db, { full_name: 'Nhân viên A', hired_date: '2026-01-01' })
    await createEmployee(db, { full_name: 'Nhân viên C', hired_date: '2026-01-01' })

    const list = await listEmployees(db)
    expect(list.map((e) => e.employee_code)).toEqual(['NV001', 'NV002', 'NV003'])
  })
})
