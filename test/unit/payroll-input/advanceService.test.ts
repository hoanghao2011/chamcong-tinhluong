import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { eq, and } from 'drizzle-orm'
import { openDatabase, closeDatabase, getRawSqlite, getDb } from '@main/db/client'
import { runMigrations } from '@main/db/migrate'
import { runSeedIfEmpty } from '@main/seed/index'
import { createEmployee } from '@main/modules/employeeService'
import { getAdvancesForPeriod, saveAdvances } from '@main/modules/advanceService'
import { payrollPeriods } from '@main/db/schema'

let workDir: string

beforeEach(async () => {
  workDir = mkdtempSync(join(tmpdir(), 'chamcong-adv-test-'))
  const db = openDatabase(join(workDir, 'chamcong.db'))
  runMigrations(getRawSqlite())
  await runSeedIfEmpty(db, workDir)
})

afterEach(() => {
  closeDatabase()
  rmSync(workDir, { recursive: true, force: true })
})

describe('Tam ung / hoa hong theo ky', () => {
  it('danh sach mac dinh gia tri 0 cho nhan vien chua nhap', async () => {
    const db = getDb()
    await createEmployee(db, { full_name: 'Nguyễn Văn A', hired_date: '2026-01-01' })

    const result = await getAdvancesForPeriod(db, 2026, 3)
    expect(result.rows).toHaveLength(1)
    expect(result.rows[0].tam_ung).toBe(0)
    expect(result.rows[0].pt_hoa_hong).toBe('0')
  })

  it('luu roi doc lai dung gia tri', async () => {
    const db = getDb()
    const emp = await createEmployee(db, { full_name: 'Nguyễn Văn A', hired_date: '2026-01-01' })

    const result = await saveAdvances(db, 2026, 3, [
      { employee_id: emp.id, tam_ung: 2000000, doanh_so: 50000000, pt_hoa_hong: '2.5', ghi_chu: 'ung truoc' }
    ])
    expect(result.saved).toBe(1)
    expect(result.errors).toHaveLength(0)

    const data = await getAdvancesForPeriod(db, 2026, 3)
    expect(data.rows[0].tam_ung).toBe(2000000)
    expect(data.rows[0].doanh_so).toBe(50000000)
    expect(data.rows[0].pt_hoa_hong).toBe('2.5')
    expect(data.rows[0].ghi_chu).toBe('ung truoc')
  })

  it('luu lan 2 chi cap nhat truong duoc truyen, giu nguyen truong khac', async () => {
    const db = getDb()
    const emp = await createEmployee(db, { full_name: 'Nguyễn Văn A', hired_date: '2026-01-01' })

    await saveAdvances(db, 2026, 3, [{ employee_id: emp.id, tam_ung: 1000000, doanh_so: 20000000 }])
    await saveAdvances(db, 2026, 3, [{ employee_id: emp.id, tam_ung: 1500000 }])

    const data = await getAdvancesForPeriod(db, 2026, 3)
    expect(data.rows[0].tam_ung).toBe(1500000)
    expect(data.rows[0].doanh_so).toBe(20000000) // van giu nguyen
  })

  it('khong cho luu khi ky da khoa', async () => {
    const db = getDb()
    const emp = await createEmployee(db, { full_name: 'Nguyễn Văn A', hired_date: '2026-01-01' })
    await getAdvancesForPeriod(db, 2026, 3)

    const period = await db
      .select()
      .from(payrollPeriods)
      .where(and(eq(payrollPeriods.year, 2026), eq(payrollPeriods.month, 3)))
      .get()
    await db.update(payrollPeriods).set({ status: 'LOCKED' }).where(eq(payrollPeriods.id, period!.id)).run()

    const result = await saveAdvances(db, 2026, 3, [{ employee_id: emp.id, tam_ung: 500000 }])
    expect(result.saved).toBe(0)
    expect(result.errors[0].error).toMatch(/đã khóa/)
  })
})
