import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openDatabase, closeDatabase, getRawSqlite, getDb } from '@main/db/client'
import { runMigrations } from '@main/db/migrate'
import { runSeedIfEmpty } from '@main/seed/index'
import {
  listUsers,
  getUserPermissions,
  createUser,
  updateUser,
  setUserActive,
  resetUserPassword,
  setUserPermission,
  canDeactivateUser
} from '@main/modules/userManagementService'
import { verifyPassword } from '@main/auth/authService'
import { users } from '@main/db/schema'
import { eq } from 'drizzle-orm'

let workDir: string

beforeEach(async () => {
  workDir = mkdtempSync(join(tmpdir(), 'chamcong-users-test-'))
  const db = openDatabase(join(workDir, 'chamcong.db'))
  runMigrations(getRawSqlite())
  await runSeedIfEmpty(db, workDir) // tao san 1 admin
})

afterEach(() => {
  closeDatabase()
  rmSync(workDir, { recursive: true, force: true })
})

describe('Quan ly tai khoan', () => {
  it('seed tao san dung 1 tai khoan admin', async () => {
    const db = getDb()
    const list = await listUsers(db)
    expect(list).toHaveLength(1)
    expect(list[0].role).toBe('ADMIN')
  })

  it('tao tai khoan STAFF moi voi mat khau tam, bat buoc doi mat khau', async () => {
    const db = getDb()
    const result = await createUser(db, { username: 'nhanvien1', full_name: 'Nhân viên A', role: 'STAFF' })
    expect(result.ok).toBe(true)
    expect(result.tempPassword).toBeTruthy()

    const user = await db.select().from(users).where(eq(users.id, result.id!)).get()
    expect(user?.must_change_password).toBe(true)
    expect(await verifyPassword(result.tempPassword!, user!.password_hash)).toBe(true)

    const list = await listUsers(db)
    expect(list).toHaveLength(2)
  })

  it('tu choi tao trung ten dang nhap', async () => {
    const db = getDb()
    const result = await createUser(db, { username: 'admin', full_name: 'Trùng tên', role: 'STAFF' })
    expect(result.ok).toBe(false)
    expect(result.error).toMatch(/đã tồn tại/)
  })

  it('cap nhat thong tin user', async () => {
    const db = getDb()
    const created = await createUser(db, { username: 'nhanvien1', full_name: 'Tên cũ', role: 'STAFF' })
    await updateUser(db, created.id!, { full_name: 'Tên mới' })
    const list = await listUsers(db)
    expect(list.find((u) => u.id === created.id)?.full_name).toBe('Tên mới')
  })

  it('dat lai mat khau tao mat khau tam moi va bat doi lai', async () => {
    const db = getDb()
    const created = await createUser(db, { username: 'nhanvien1', full_name: 'A', role: 'STAFF' })
    const result = await resetUserPassword(db, created.id!)
    expect(result.tempPassword).toBeTruthy()

    const user = await db.select().from(users).where(eq(users.id, created.id!)).get()
    expect(user?.must_change_password).toBe(true)
    expect(await verifyPassword(result.tempPassword, user!.password_hash)).toBe(true)
  })

  it('khong cho khoa ADMIN cuoi cung dang hoat dong', async () => {
    const db = getDb()
    const list = await listUsers(db)
    const admin = list.find((u) => u.role === 'ADMIN')!

    const check = await canDeactivateUser(db, admin.id)
    expect(check.ok).toBe(false)
    expect(check.error).toMatch(/cuối cùng/)
  })

  it('cho phep khoa ADMIN neu con admin khac dang hoat dong', async () => {
    const db = getDb()
    const admin2 = await createUser(db, { username: 'admin2', full_name: 'Admin phụ', role: 'ADMIN' })
    const list = await listUsers(db)
    const admin1 = list.find((u) => u.role === 'ADMIN' && u.id !== admin2.id)!

    const check = await canDeactivateUser(db, admin1.id)
    expect(check.ok).toBe(true)
  })

  it('cho phep khoa tai khoan STAFF binh thuong', async () => {
    const db = getDb()
    const created = await createUser(db, { username: 'nhanvien1', full_name: 'A', role: 'STAFF' })
    const check = await canDeactivateUser(db, created.id!)
    expect(check.ok).toBe(true)

    await setUserActive(db, created.id!, false)
    const list = await listUsers(db)
    expect(list.find((u) => u.id === created.id)?.is_active).toBe(false)
  })
})

describe('Phan quyen theo module', () => {
  it('user moi mac dinh khong co quyen nao', async () => {
    const db = getDb()
    const created = await createUser(db, { username: 'nhanvien1', full_name: 'A', role: 'STAFF' })
    const perms = await getUserPermissions(db, created.id!)
    expect(perms.every((p) => !p.can_view && !p.can_edit)).toBe(true)
    expect(perms).toHaveLength(11) // du 11 module
  })

  it('gan quyen cho 1 module roi doc lai dung', async () => {
    const db = getDb()
    const created = await createUser(db, { username: 'nhanvien1', full_name: 'A', role: 'STAFF' })
    await setUserPermission(db, created.id!, 'attendance', true, true)

    const perms = await getUserPermissions(db, created.id!)
    const attendancePerm = perms.find((p) => p.module === 'attendance')
    expect(attendancePerm?.can_view).toBe(true)
    expect(attendancePerm?.can_edit).toBe(true)
  })

  it('cap nhat quyen lan 2 ghi de, khong tao trung ban ghi', async () => {
    const db = getDb()
    const created = await createUser(db, { username: 'nhanvien1', full_name: 'A', role: 'STAFF' })
    await setUserPermission(db, created.id!, 'payroll', true, false)
    await setUserPermission(db, created.id!, 'payroll', true, true)

    const perms = await getUserPermissions(db, created.id!)
    expect(perms.filter((p) => p.module === 'payroll')).toHaveLength(1)
    expect(perms.find((p) => p.module === 'payroll')?.can_edit).toBe(true)
  })

  it('tao user voi danh sach quyen truyen san', async () => {
    const db = getDb()
    const created = await createUser(db, {
      username: 'nhanvien1',
      full_name: 'A',
      role: 'STAFF',
      permissions: [
        { module: 'attendance', can_view: true, can_edit: false },
        { module: 'payroll', can_view: true, can_edit: true }
      ]
    })
    const perms = await getUserPermissions(db, created.id!)
    expect(perms.find((p) => p.module === 'attendance')?.can_view).toBe(true)
    expect(perms.find((p) => p.module === 'payroll')?.can_edit).toBe(true)
    expect(perms.find((p) => p.module === 'employees')?.can_view).toBe(false)
  })
})
