import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openDatabase, closeDatabase, getRawSqlite, getDb } from '@main/db/client'
import { runMigrations } from '@main/db/migrate'
import { runSeedIfEmpty } from '@main/seed/index'
import { listTaxBrackets, replaceTaxBracketsForDate, deleteTaxBracketsForDate } from '@main/modules/taxBracketService'

let workDir: string

beforeEach(async () => {
  workDir = mkdtempSync(join(tmpdir(), 'chamcong-tax-test-'))
  const db = openDatabase(join(workDir, 'chamcong.db'))
  runMigrations(getRawSqlite())
  await runSeedIfEmpty(db, workDir)
})

afterEach(() => {
  closeDatabase()
  rmSync(workDir, { recursive: true, force: true })
})

describe('Quan ly bac thue', () => {
  it('seed tao san 5 bac thue mac dinh', async () => {
    const db = getDb()
    const list = await listTaxBrackets(db)
    expect(list).toHaveLength(5)
  })

  it('thay toan bo bieu thue cho 1 moc hieu luc moi (khong anh huong moc cu)', async () => {
    const db = getDb()
    await replaceTaxBracketsForDate(db, '2027-01-01', [
      { effective_from: '2027-01-01', bac: 1, muc_tran: 15_000_000, thue_suat: '5', tru_nhanh: 0 },
      { effective_from: '2027-01-01', bac: 2, muc_tran: null, thue_suat: '10', tru_nhanh: 750_000 }
    ])

    const list = await listTaxBrackets(db)
    expect(list).toHaveLength(7) // 5 cu + 2 moi
    const newBrackets = list.filter((b) => b.effective_from === '2027-01-01')
    expect(newBrackets).toHaveLength(2)
  })

  it('goi lai replaceTaxBracketsForDate tren cung 1 moc se thay the, khong cong don', async () => {
    const db = getDb()
    await replaceTaxBracketsForDate(db, '2027-01-01', [
      { effective_from: '2027-01-01', bac: 1, muc_tran: null, thue_suat: '5', tru_nhanh: 0 }
    ])
    await replaceTaxBracketsForDate(db, '2027-01-01', [
      { effective_from: '2027-01-01', bac: 1, muc_tran: 10_000_000, thue_suat: '5', tru_nhanh: 0 },
      { effective_from: '2027-01-01', bac: 2, muc_tran: null, thue_suat: '10', tru_nhanh: 500_000 }
    ])

    const list = await listTaxBrackets(db)
    const newBrackets = list.filter((b) => b.effective_from === '2027-01-01')
    expect(newBrackets).toHaveLength(2)
  })

  it('xoa toan bo bac thue cua 1 moc hieu luc', async () => {
    const db = getDb()
    await replaceTaxBracketsForDate(db, '2027-01-01', [
      { effective_from: '2027-01-01', bac: 1, muc_tran: null, thue_suat: '5', tru_nhanh: 0 }
    ])
    await deleteTaxBracketsForDate(db, '2027-01-01')

    const list = await listTaxBrackets(db)
    expect(list.filter((b) => b.effective_from === '2027-01-01')).toHaveLength(0)
    expect(list).toHaveLength(5) // van con 5 bac mac dinh
  })
})
