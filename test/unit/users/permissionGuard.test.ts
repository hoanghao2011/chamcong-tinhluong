import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openDatabase, closeDatabase, getRawSqlite, getDb } from '@main/db/client'
import { runMigrations } from '@main/db/migrate'
import { runSeedIfEmpty } from '@main/seed/index'
import { createUser, setUserPermission } from '@main/modules/userManagementService'
import { setCurrentSession, getCurrentSession } from '@main/auth/session'
import { requirePermission } from '@main/ipc/permissionGuard'

let workDir: string

beforeEach(async () => {
  workDir = mkdtempSync(join(tmpdir(), 'chamcong-permguard-test-'))
  const db = openDatabase(join(workDir, 'chamcong.db'))
  runMigrations(getRawSqlite())
  await runSeedIfEmpty(db, workDir)
  setCurrentSession(null)
})

afterEach(() => {
  setCurrentSession(null)
  closeDatabase()
  rmSync(workDir, { recursive: true, force: true })
})

describe('Session (main process)', () => {
  it('mac dinh chua co session nao', () => {
    expect(getCurrentSession()).toBeNull()
  })

  it('set roi doc lai dung', () => {
    setCurrentSession({ userId: 'u1', username: 'admin', role: 'ADMIN' })
    expect(getCurrentSession()).toEqual({ userId: 'u1', username: 'admin', role: 'ADMIN' })
  })
})

describe('requirePermission', () => {
  it('tu choi neu chua dang nhap (session null)', async () => {
    const db = getDb()
    const result = await requirePermission(db, 'employees', 'view')
    expect(result.ok).toBe(false)
    expect(result.error).toMatch(/chưa đăng nhập|Chưa đăng nhập/i)
  })

  it('ADMIN luon duoc phep bat chap chua gan quyen gi', async () => {
    const db = getDb()
    setCurrentSession({ userId: 'admin-id', username: 'admin', role: 'ADMIN' })
    const result = await requirePermission(db, 'formula', 'edit')
    expect(result.ok).toBe(true)
  })

  it('STAFF khong co quyen bi tu choi', async () => {
    const db = getDb()
    const staff = await createUser(db, { username: 'nv1', full_name: 'NV', role: 'STAFF' })
    setCurrentSession({ userId: staff.id!, username: 'nv1', role: 'STAFF' })

    const result = await requirePermission(db, 'employees', 'view')
    expect(result.ok).toBe(false)
  })

  it('STAFF co quyen view nhung khong co edit: view pass, edit bi tu choi', async () => {
    const db = getDb()
    const staff = await createUser(db, { username: 'nv1', full_name: 'NV', role: 'STAFF' })
    await setUserPermission(db, staff.id!, 'employees', true, false)
    setCurrentSession({ userId: staff.id!, username: 'nv1', role: 'STAFF' })

    const viewResult = await requirePermission(db, 'employees', 'view')
    expect(viewResult.ok).toBe(true)

    const editResult = await requirePermission(db, 'employees', 'edit')
    expect(editResult.ok).toBe(false)
  })

  it('STAFF co quyen edit duoc phep ca view lan edit', async () => {
    const db = getDb()
    const staff = await createUser(db, { username: 'nv1', full_name: 'NV', role: 'STAFF' })
    await setUserPermission(db, staff.id!, 'payroll', true, true)
    setCurrentSession({ userId: staff.id!, username: 'nv1', role: 'STAFF' })

    expect((await requirePermission(db, 'payroll', 'view')).ok).toBe(true)
    expect((await requirePermission(db, 'payroll', 'edit')).ok).toBe(true)
  })
})
