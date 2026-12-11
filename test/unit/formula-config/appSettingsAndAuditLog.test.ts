import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openDatabase, closeDatabase, getRawSqlite, getDb } from '@main/db/client'
import { runMigrations } from '@main/db/migrate'
import { runSeedIfEmpty } from '@main/seed/index'
import { getAppSettings, setBackupDirSecondary } from '@main/modules/appSettingsService'
import { recordAuditLog, listAuditLogs, listAuditLogsByEntity } from '@main/modules/auditLogService'

let workDir: string

beforeEach(async () => {
  workDir = mkdtempSync(join(tmpdir(), 'chamcong-appsettings-test-'))
  const db = openDatabase(join(workDir, 'chamcong.db'))
  runMigrations(getRawSqlite())
  await runSeedIfEmpty(db, workDir)
})

afterEach(() => {
  closeDatabase()
  rmSync(workDir, { recursive: true, force: true })
})

describe('App settings', () => {
  it('seed tao san 1 dong voi data_dir dung', async () => {
    const db = getDb()
    const settings = await getAppSettings(db)
    expect(settings).not.toBeNull()
    expect(settings?.data_dir).toBe(workDir)
    expect(settings?.backup_dir_secondary).toBeNull()
  })

  it('dat thu muc sao luu phu roi doc lai dung', async () => {
    const db = getDb()
    await setBackupDirSecondary(db, 'D:\\Backup')
    const settings = await getAppSettings(db)
    expect(settings?.backup_dir_secondary).toBe('D:\\Backup')
  })

  it('bo thiet lap thu muc sao luu phu (set null)', async () => {
    const db = getDb()
    await setBackupDirSecondary(db, 'D:\\Backup')
    await setBackupDirSecondary(db, null)
    const settings = await getAppSettings(db)
    expect(settings?.backup_dir_secondary).toBeNull()
  })
})

describe('Audit log', () => {
  it('ghi 1 dong roi doc lai dung (khong gan user_id)', async () => {
    const db = getDb()
    await recordAuditLog(db, { action: 'DELETE', entity: 'employee', entityId: 'e1' })
    const logs = await listAuditLogs(db)
    expect(logs).toHaveLength(1)
    expect(logs[0].action).toBe('DELETE')
    expect(logs[0].entity).toBe('employee')
    expect(logs[0].entity_id).toBe('e1')
  })

  it('luu dung old_value_json va new_value_json dang chuoi JSON', async () => {
    const db = getDb()
    await recordAuditLog(db, {
      action: 'UPDATE',
      entity: 'employee',
      entityId: 'e1',
      oldValue: { name: 'A' },
      newValue: { name: 'B' }
    })
    const logs = await listAuditLogs(db)
    expect(JSON.parse(logs[0].old_value_json!)).toEqual({ name: 'A' })
    expect(JSON.parse(logs[0].new_value_json!)).toEqual({ name: 'B' })
  })

  it('danh sach sap xep moi nhat truoc', async () => {
    const db = getDb()
    await recordAuditLog(db, { action: 'CREATE', entity: 'employee', entityId: 'e1' })
    // 2 lenh ghi lien tiep co the trung timestamp (do phan giai milli-giay) tren may
    // nhanh - doi 1 nhip de dam bao created_at that su khac nhau, tranh test flaky.
    await new Promise((resolve) => setTimeout(resolve, 5))
    await recordAuditLog(db, { action: 'UPDATE', entity: 'employee', entityId: 'e1' })
    const logs = await listAuditLogs(db)
    expect(logs[0].action).toBe('UPDATE')
    expect(logs[1].action).toBe('CREATE')
  })

  it('loc dung theo entity + entityId', async () => {
    const db = getDb()
    await recordAuditLog(db, { action: 'CREATE', entity: 'employee', entityId: 'e1' })
    await recordAuditLog(db, { action: 'CREATE', entity: 'employee', entityId: 'e2' })
    const logs = await listAuditLogsByEntity(db, 'employee', 'e1')
    expect(logs).toHaveLength(1)
    expect(logs[0].entity_id).toBe('e1')
  })

  it('gioi han so dong theo limit', async () => {
    const db = getDb()
    for (let i = 0; i < 5; i++) {
      await recordAuditLog(db, { action: 'CREATE', entity: 'employee', entityId: `e${i}` })
    }
    const logs = await listAuditLogs(db, 3)
    expect(logs).toHaveLength(3)
  })
})
