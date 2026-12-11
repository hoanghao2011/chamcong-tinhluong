import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { eq, and } from 'drizzle-orm'
import { openDatabase, closeDatabase, getRawSqlite, getDb } from '@main/db/client'
import { runMigrations } from '@main/db/migrate'
import { runSeedIfEmpty } from '@main/seed/index'
import { createEmployee } from '@main/modules/employeeService'
import { getOvertimeForPeriod, addOvertimeEntry, updateOvertimeEntry, deleteOvertimeEntry } from '@main/modules/overtimeService'
import { payrollPeriods } from '@main/db/schema'

let workDir: string

beforeEach(async () => {
  workDir = mkdtempSync(join(tmpdir(), 'chamcong-ot-test-'))
  const db = openDatabase(join(workDir, 'chamcong.db'))
  runMigrations(getRawSqlite())
  await runSeedIfEmpty(db, workDir)
})

afterEach(() => {
  closeDatabase()
  rmSync(workDir, { recursive: true, force: true })
})

describe('Tang ca theo ky', () => {
  it('them 1 ban ghi roi doc lai dung', async () => {
    const db = getDb()
    const emp = await createEmployee(db, { full_name: 'Nguyễn Văn A', hired_date: '2026-01-01' })

    const added = await addOvertimeEntry(db, 2026, 3, { employee_id: emp.id, hours: '2.5', note: 'làm thêm cuối tuần' })
    expect(added.ok).toBe(true)

    const data = await getOvertimeForPeriod(db, 2026, 3)
    expect(data.entries).toHaveLength(1)
    expect(data.entries[0].hours).toBe('2.5')
    expect(data.entries[0].note).toBe('làm thêm cuối tuần')
    expect(data.entries[0].employee_code).toBe(emp.employee_code)
  })

  it('1 nhan vien co nhieu ban ghi tang ca trong cung 1 ky (khong unique)', async () => {
    const db = getDb()
    const emp = await createEmployee(db, { full_name: 'Nguyễn Văn A', hired_date: '2026-01-01' })

    await addOvertimeEntry(db, 2026, 3, { employee_id: emp.id, hours: '2', note: 'ca 1' })
    await addOvertimeEntry(db, 2026, 3, { employee_id: emp.id, hours: '3', note: 'ca 2' })

    const data = await getOvertimeForPeriod(db, 2026, 3)
    expect(data.entries).toHaveLength(2)
  })

  it('sua va xoa ban ghi hoat dong dung', async () => {
    const db = getDb()
    const emp = await createEmployee(db, { full_name: 'Nguyễn Văn A', hired_date: '2026-01-01' })
    const added = await addOvertimeEntry(db, 2026, 3, { employee_id: emp.id, hours: '2', note: 'ban dau' })

    const updateResult = await updateOvertimeEntry(db, added.id!, { hours: '4', note: 'da sua' })
    expect(updateResult.ok).toBe(true)

    let data = await getOvertimeForPeriod(db, 2026, 3)
    expect(data.entries[0].hours).toBe('4')
    expect(data.entries[0].note).toBe('da sua')

    const deleteResult = await deleteOvertimeEntry(db, added.id!)
    expect(deleteResult.ok).toBe(true)

    data = await getOvertimeForPeriod(db, 2026, 3)
    expect(data.entries).toHaveLength(0)
  })

  it('khong cho them/sua/xoa khi ky da khoa', async () => {
    const db = getDb()
    const emp = await createEmployee(db, { full_name: 'Nguyễn Văn A', hired_date: '2026-01-01' })
    const added = await addOvertimeEntry(db, 2026, 3, { employee_id: emp.id, hours: '2' })

    const period = await db
      .select()
      .from(payrollPeriods)
      .where(and(eq(payrollPeriods.year, 2026), eq(payrollPeriods.month, 3)))
      .get()
    await db.update(payrollPeriods).set({ status: 'LOCKED' }).where(eq(payrollPeriods.id, period!.id)).run()

    const addResult = await addOvertimeEntry(db, 2026, 3, { employee_id: emp.id, hours: '1' })
    expect(addResult.ok).toBe(false)

    const updateResult = await updateOvertimeEntry(db, added.id!, { hours: '5' })
    expect(updateResult.ok).toBe(false)

    const deleteResult = await deleteOvertimeEntry(db, added.id!)
    expect(deleteResult.ok).toBe(false)
  })
})
