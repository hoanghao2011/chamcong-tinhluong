import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openDatabase, closeDatabase, getRawSqlite, getDb } from '@main/db/client'
import { runMigrations } from '@main/db/migrate'
import { runSeedIfEmpty } from '@main/seed/index'
import { listHolidays, createHoliday, deleteHoliday } from '@main/modules/holidayService'
import { listLeaveRules, createLeaveRule, updateLeaveRule, deleteLeaveRule } from '@main/modules/leaveRuleService'

let workDir: string

beforeEach(async () => {
  workDir = mkdtempSync(join(tmpdir(), 'chamcong-holiday-test-'))
  const db = openDatabase(join(workDir, 'chamcong.db'))
  runMigrations(getRawSqlite())
  await runSeedIfEmpty(db, workDir)
})

afterEach(() => {
  closeDatabase()
  rmSync(workDir, { recursive: true, force: true })
})

describe('Ngay le', () => {
  it('danh sach rong luc dau (khong seed san)', async () => {
    const db = getDb()
    const list = await listHolidays(db)
    expect(list).toHaveLength(0)
  })

  it('them 1 ngay le roi doc lai dung', async () => {
    const db = getDb()
    const result = await createHoliday(db, { year: 2026, date: '2026-04-30', name: 'Giải phóng miền Nam' })
    expect(result.ok).toBe(true)

    const list = await listHolidays(db)
    expect(list).toHaveLength(1)
    expect(list[0].name).toBe('Giải phóng miền Nam')
  })

  it('tu choi tao trung ngay', async () => {
    const db = getDb()
    await createHoliday(db, { year: 2026, date: '2026-04-30', name: 'A' })
    const result = await createHoliday(db, { year: 2026, date: '2026-04-30', name: 'B' })
    expect(result.ok).toBe(false)
    expect(result.error).toMatch(/đã có/)
  })

  it('loc theo nam dung', async () => {
    const db = getDb()
    await createHoliday(db, { year: 2026, date: '2026-01-01', name: 'Tết dương lịch 2026' })
    await createHoliday(db, { year: 2027, date: '2027-01-01', name: 'Tết dương lịch 2027' })

    const list2026 = await listHolidays(db, 2026)
    expect(list2026).toHaveLength(1)
    expect(list2026[0].name).toBe('Tết dương lịch 2026')
  })

  it('xoa ngay le hoat dong dung', async () => {
    const db = getDb()
    const created = await createHoliday(db, { year: 2026, date: '2026-01-01', name: 'A' })
    await deleteHoliday(db, created.id!)
    const list = await listHolidays(db)
    expect(list).toHaveLength(0)
  })
})

describe('Quy tac nghi phep theo tham nien', () => {
  it('seed tao san 6 muc', async () => {
    const db = getDb()
    const list = await listLeaveRules(db)
    expect(list).toHaveLength(6)
  })

  it('them, sua, xoa 1 muc', async () => {
    const db = getDb()
    const created = await createLeaveRule(db, { min_months: 0, max_months: 11, leave_days: 10, sort_order: 100 })

    let list = await listLeaveRules(db)
    expect(list.some((r) => r.id === created.id)).toBe(true)

    await updateLeaveRule(db, created.id, { leave_days: 12 })
    list = await listLeaveRules(db)
    expect(list.find((r) => r.id === created.id)?.leave_days).toBe(12)

    await deleteLeaveRule(db, created.id)
    list = await listLeaveRules(db)
    expect(list.some((r) => r.id === created.id)).toBe(false)
  })
})
