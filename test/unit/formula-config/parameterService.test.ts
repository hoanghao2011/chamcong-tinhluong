import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openDatabase, closeDatabase, getRawSqlite, getDb } from '@main/db/client'
import { runMigrations } from '@main/db/migrate'
import { runSeedIfEmpty } from '@main/seed/index'
import { listParameters, createParameter, deleteParameter, getCurrentParameterValues } from '@main/modules/parameterService'

let workDir: string

beforeEach(async () => {
  workDir = mkdtempSync(join(tmpdir(), 'chamcong-param-test-'))
  const db = openDatabase(join(workDir, 'chamcong.db'))
  runMigrations(getRawSqlite())
  await runSeedIfEmpty(db, workDir)
})

afterEach(() => {
  closeDatabase()
  rmSync(workDir, { recursive: true, force: true })
})

describe('Quan ly tham so', () => {
  it('seed tao san cac tham so mac dinh', async () => {
    const db = getDb()
    const list = await listParameters(db)
    expect(list.length).toBeGreaterThan(10)
    expect(list.some((p) => p.code === 'CONG_CHUAN')).toBe(true)
  })

  it('them gia tri moi cho tham so da co (lich su) thanh cong', async () => {
    const db = getDb()
    const result = await createParameter(db, {
      code: 'CONG_CHUAN',
      value: '24',
      effective_from: '2026-06-01',
      ghi_chu: 'Đổi ngày công chuẩn'
    })
    expect(result.ok).toBe(true)

    const list = await listParameters(db)
    const congChuanEntries = list.filter((p) => p.code === 'CONG_CHUAN')
    expect(congChuanEntries).toHaveLength(2)
  })

  it('tu choi tao trung (code, effective_from)', async () => {
    const db = getDb()
    const result = await createParameter(db, { code: 'CONG_CHUAN', value: '24', effective_from: '2026-01-01' })
    expect(result.ok).toBe(false)
    expect(result.error).toMatch(/đã có/)
  })

  it('getCurrentParameterValues lay dung gia tri hieu luc moi nhat', async () => {
    const db = getDb()
    await createParameter(db, { code: 'CONG_CHUAN', value: '24', effective_from: '2020-01-01' })
    const values = await getCurrentParameterValues(db)
    // ban moi nhat (2026-01-01, value=26) phai thang ban cu hon (2020-01-01, value=24)
    expect(values.CONG_CHUAN).toBe(26)
  })

  it('xoa tham so hoat dong dung', async () => {
    const db = getDb()
    const created = await createParameter(db, { code: 'CONG_CHUAN', value: '24', effective_from: '2026-06-01' })
    await deleteParameter(db, created.id!)
    const list = await listParameters(db)
    expect(list.filter((p) => p.code === 'CONG_CHUAN')).toHaveLength(1)
  })
})
