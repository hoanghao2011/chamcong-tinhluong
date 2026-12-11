import { eq, and } from 'drizzle-orm'
import type { AppDb } from '../db/client'
import { userPermissions, type PermissionModule } from '../db/schema'
import { getCurrentSession } from '../auth/session'

export interface PermissionCheckResult {
  ok: boolean
  error?: string
}

/**
 * Kiem tra quyen cua user dang dang nhap (qua session trong main process) doi
 * voi 1 module cu the. ADMIN luon duoc bo qua kiem tra (toan quyen). Chua co
 * session (chua dang nhap) bi tu choi - cac kenh truoc dang nhap (auth:*,
 * app:getStatus, backup:*) khong duoc goi ham nay.
 */
export async function requirePermission(
  db: AppDb,
  module: PermissionModule,
  level: 'view' | 'edit'
): Promise<PermissionCheckResult> {
  const session = getCurrentSession()
  if (!session) {
    return { ok: false, error: 'Chưa đăng nhập' }
  }
  if (session.role === 'ADMIN') {
    return { ok: true }
  }

  const perm = await db
    .select()
    .from(userPermissions)
    .where(and(eq(userPermissions.user_id, session.userId), eq(userPermissions.module, module)))
    .get()

  const allowed = level === 'view' ? (perm?.can_view ?? false) : (perm?.can_edit ?? false)
  if (!allowed) {
    return { ok: false, error: 'Bạn không có quyền thực hiện thao tác này' }
  }
  return { ok: true }
}
