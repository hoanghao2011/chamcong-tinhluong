import bcrypt from 'bcryptjs'
import { randomBytes } from 'node:crypto'
import { eq } from 'drizzle-orm'
import type { AppDb } from '../db/client'
import { users } from '../db/schema'

const SALT_ROUNDS = 12

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, SALT_ROUNDS)
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash)
}

/** Sinh ma khoi phuc 1 lan (dang XXXX-XXXX-XXXX) de in/cat giu luc cai dat lan dau. */
export function generateRecoveryCode(): string {
  const bytes = randomBytes(6)
  const hex = bytes.toString('hex').toUpperCase()
  return `${hex.slice(0, 4)}-${hex.slice(4, 8)}-${hex.slice(8, 12)}`
}

export interface LoginResult {
  ok: boolean
  userId?: string
  mustChangePassword?: boolean
  error?: string
}

export async function login(db: AppDb, username: string, password: string): Promise<LoginResult> {
  const user = await db.select().from(users).where(eq(users.username, username)).get()
  if (!user || !user.is_active) {
    return { ok: false, error: 'Sai tên đăng nhập hoặc mật khẩu' }
  }
  const valid = await verifyPassword(password, user.password_hash)
  if (!valid) {
    return { ok: false, error: 'Sai tên đăng nhập hoặc mật khẩu' }
  }
  return { ok: true, userId: user.id, mustChangePassword: user.must_change_password }
}

export async function changePassword(db: AppDb, userId: string, newPassword: string): Promise<void> {
  const password_hash = await hashPassword(newPassword)
  await db.update(users).set({ password_hash, must_change_password: false }).where(eq(users.id, userId)).run()
}

/** Khoi phuc mat khau Admin bang ma khoi phuc da cap luc cai dat lan dau. */
export async function resetPasswordWithRecoveryCode(
  db: AppDb,
  username: string,
  recoveryCode: string,
  newPassword: string
): Promise<{ ok: boolean; error?: string }> {
  const user = await db.select().from(users).where(eq(users.username, username)).get()
  if (!user || !user.recovery_code_hash) {
    return { ok: false, error: 'Không tìm thấy tài khoản hoặc mã khôi phục' }
  }
  const valid = await bcrypt.compare(recoveryCode, user.recovery_code_hash)
  if (!valid) {
    return { ok: false, error: 'Mã khôi phục không đúng' }
  }
  const password_hash = await hashPassword(newPassword)
  await db.update(users)
    .set({ password_hash, must_change_password: true })
    .where(eq(users.id, user.id))
    .run()
  return { ok: true }
}
