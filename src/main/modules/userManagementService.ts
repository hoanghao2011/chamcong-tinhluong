import { eq, and } from 'drizzle-orm'
import { randomBytes } from 'node:crypto'
import type { AppDb } from '../db/client'
import { users, userPermissions, PERMISSION_MODULES, type PermissionModule } from '../db/schema'
import { hashPassword } from '../auth/authService'

export interface UserRow {
  id: string
  username: string
  full_name: string
  role: 'ADMIN' | 'STAFF'
  is_active: boolean
  must_change_password: boolean
}

export async function listUsers(db: AppDb): Promise<UserRow[]> {
  const rows = await db.select().from(users).all()
  return rows.map((r) => ({
    id: r.id,
    username: r.username,
    full_name: r.full_name,
    role: r.role,
    is_active: r.is_active,
    must_change_password: r.must_change_password
  }))
}

export interface PermissionEntry {
  module: PermissionModule
  can_view: boolean
  can_edit: boolean
}

export async function getUserPermissions(db: AppDb, userId: string): Promise<PermissionEntry[]> {
  const rows = await db.select().from(userPermissions).where(eq(userPermissions.user_id, userId)).all()
  const byModule = new Map(rows.map((r) => [r.module, r]))
  return PERMISSION_MODULES.map((module) => ({
    module,
    can_view: byModule.get(module)?.can_view ?? false,
    can_edit: byModule.get(module)?.can_edit ?? false
  }))
}

/** Sinh mat khau tam ngau nhien (12 ky tu, du man ky tu de khong trung nhau de doan). */
function generateTempPassword(): string {
  return randomBytes(9).toString('base64').replace(/[+/=]/g, '').slice(0, 12)
}

export interface CreateUserInput {
  username: string
  full_name: string
  role: 'ADMIN' | 'STAFF'
  permissions?: PermissionEntry[]
}

export interface CreateUserResult {
  ok: boolean
  error?: string
  id?: string
  tempPassword?: string
}

/** Tao tai khoan moi voi mat khau tam tu sinh, bat buoc doi mat khau lan dau dang nhap. */
export async function createUser(db: AppDb, input: CreateUserInput): Promise<CreateUserResult> {
  const existing = await db.select().from(users).where(eq(users.username, input.username)).get()
  if (existing) {
    return { ok: false, error: `Tên đăng nhập "${input.username}" đã tồn tại` }
  }

  const tempPassword = generateTempPassword()
  const password_hash = await hashPassword(tempPassword)

  const created = await db
    .insert(users)
    .values({
      username: input.username,
      full_name: input.full_name,
      role: input.role,
      password_hash,
      must_change_password: true,
      is_active: true
    })
    .returning({ id: users.id })
    .get()

  const permissions = input.permissions ?? PERMISSION_MODULES.map((m) => ({ module: m, can_view: false, can_edit: false }))
  for (const p of permissions) {
    await db.insert(userPermissions).values({ user_id: created.id, module: p.module, can_view: p.can_view, can_edit: p.can_edit }).run()
  }

  return { ok: true, id: created.id, tempPassword }
}

export interface UpdateUserInput {
  full_name?: string
  role?: 'ADMIN' | 'STAFF'
}

export async function updateUser(db: AppDb, id: string, input: UpdateUserInput): Promise<void> {
  await db.update(users).set(input).where(eq(users.id, id)).run()
}

export async function setUserActive(db: AppDb, id: string, isActive: boolean): Promise<void> {
  await db.update(users).set({ is_active: isActive }).where(eq(users.id, id)).run()
}

export interface ResetPasswordResult {
  tempPassword: string
}

/** Admin dat lai mat khau cho user khac thanh 1 mat khau tam moi, bat doi lai lan sau dang nhap. */
export async function resetUserPassword(db: AppDb, id: string): Promise<ResetPasswordResult> {
  const tempPassword = generateTempPassword()
  const password_hash = await hashPassword(tempPassword)
  await db.update(users).set({ password_hash, must_change_password: true }).where(eq(users.id, id)).run()
  return { tempPassword }
}

export async function setUserPermission(
  db: AppDb,
  userId: string,
  module: PermissionModule,
  canView: boolean,
  canEdit: boolean
): Promise<void> {
  const existing = await db
    .select()
    .from(userPermissions)
    .where(and(eq(userPermissions.user_id, userId), eq(userPermissions.module, module)))
    .get()
  if (existing) {
    await db
      .update(userPermissions)
      .set({ can_view: canView, can_edit: canEdit })
      .where(eq(userPermissions.id, existing.id))
      .run()
  } else {
    await db.insert(userPermissions).values({ user_id: userId, module, can_view: canView, can_edit: canEdit }).run()
  }
}

/** Khong cho xoa/khoa tai khoan ADMIN cuoi cung dang hoat dong - tranh tu khoa minh het duong vao he thong. */
export async function canDeactivateUser(db: AppDb, id: string): Promise<{ ok: boolean; error?: string }> {
  const target = await db.select().from(users).where(eq(users.id, id)).get()
  if (!target) return { ok: false, error: 'Không tìm thấy tài khoản' }
  if (target.role !== 'ADMIN') return { ok: true }

  const allActiveAdmins = await db.select().from(users).where(and(eq(users.role, 'ADMIN'), eq(users.is_active, true))).all()
  if (allActiveAdmins.length <= 1) {
    return { ok: false, error: 'Không thể khóa tài khoản ADMIN cuối cùng đang hoạt động' }
  }
  return { ok: true }
}
