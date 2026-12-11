import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openDatabase, closeDatabase, getRawSqlite, getDb } from '@main/db/client'
import { runMigrations } from '@main/db/migrate'
import { runSeedIfEmpty } from '@main/seed/index'
import { getCompanySettings, updateCompanySettings, type CompanySettingsInput } from '@main/modules/companyService'

let workDir: string

const VALID_INPUT: CompanySettingsInput = {
  ten_don_vi: 'Công ty TNHH Test',
  dia_chi: '123 Đường ABC',
  mst: '0123456789',
  dien_thoai: '0909xxxxxx',
  nguoi_dai_dien_danh_xung: 'Ông',
  nguoi_dai_dien_ten: 'Trần Văn B',
  nguoi_dai_dien_chuc_vu: 'Giám đốc',
  ke_toan_truong: 'Lê Thị C',
  nguoi_cham_cong: 'Phạm Văn D',
  nguoi_tinh_luong: 'Hoàng Thị E',
  nhan_su: 'Vũ Văn F',
  noi_ky: 'TP.HCM'
}

beforeEach(async () => {
  workDir = mkdtempSync(join(tmpdir(), 'chamcong-company-test-'))
  const db = openDatabase(join(workDir, 'chamcong.db'))
  runMigrations(getRawSqlite())
  await runSeedIfEmpty(db, workDir)
})

afterEach(() => {
  closeDatabase()
  rmSync(workDir, { recursive: true, force: true })
})

describe('Validate thong tin don vi', () => {
  it('luu thanh cong khi du ten don vi va dia chi', async () => {
    const db = getDb()
    const result = await updateCompanySettings(db, VALID_INPUT)
    expect(result.ok).toBe(true)

    const saved = await getCompanySettings(db)
    expect(saved?.ten_don_vi).toBe('Công ty TNHH Test')
  })

  it('tu choi luu neu ten don vi rong', async () => {
    const db = getDb()
    const result = await updateCompanySettings(db, { ...VALID_INPUT, ten_don_vi: '' })
    expect(result.ok).toBe(false)
    expect(result.error).toMatch(/Tên đơn vị/)
  })

  it('tu choi luu neu ten don vi chi co khoang trang', async () => {
    const db = getDb()
    const result = await updateCompanySettings(db, { ...VALID_INPUT, ten_don_vi: '   ' })
    expect(result.ok).toBe(false)
  })

  it('tu choi luu neu dia chi rong', async () => {
    const db = getDb()
    const result = await updateCompanySettings(db, { ...VALID_INPUT, dia_chi: '' })
    expect(result.ok).toBe(false)
    expect(result.error).toMatch(/Địa chỉ/)
  })

  it('khong ghi de du lieu cu khi validate that bai', async () => {
    const db = getDb()
    await updateCompanySettings(db, VALID_INPUT)
    await updateCompanySettings(db, { ...VALID_INPUT, ten_don_vi: '', dia_chi: 'Địa chỉ mới' })

    const saved = await getCompanySettings(db)
    expect(saved?.ten_don_vi).toBe('Công ty TNHH Test') // van giu gia tri cu, khong bi ghi de
  })
})
