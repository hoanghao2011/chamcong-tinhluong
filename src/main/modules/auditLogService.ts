import { desc, eq } from 'drizzle-orm'
import type { AppDb } from '../db/client'
import { auditLogs } from '../db/schema'

export interface AuditLogInput {
  userId?: string
  action: string
  entity: string
  entityId?: string
  oldValue?: unknown
  newValue?: unknown
}

/** Ghi 1 dong nhat ky thao tac. Khong bao gio throw ra ngoai - loi ghi log khong
 * duoc phep lam hong thao tac nghiep vu chinh dang thuc hien, nhung van in ra
 * console de khong am tham mat du lieu audit ma khong ai hay biet. */
export async function recordAuditLog(db: AppDb, input: AuditLogInput): Promise<void> {
  try {
    await db
      .insert(auditLogs)
      .values({
        user_id: input.userId,
        action: input.action,
        entity: input.entity,
        entity_id: input.entityId,
        old_value_json: input.oldValue !== undefined ? JSON.stringify(input.oldValue) : undefined,
        new_value_json: input.newValue !== undefined ? JSON.stringify(input.newValue) : undefined
      })
      .run()
  } catch (err) {
    console.error('[audit-log] ghi log thất bại:', input.action, input.entity, err)
  }
}

export interface AuditLogRow {
  id: string
  user_id: string | null
  action: string
  entity: string
  entity_id: string | null
  old_value_json: string | null
  new_value_json: string | null
  created_at: string
}

export async function listAuditLogs(db: AppDb, limit = 200): Promise<AuditLogRow[]> {
  return db.select().from(auditLogs).orderBy(desc(auditLogs.created_at)).limit(limit).all()
}

export async function listAuditLogsByEntity(db: AppDb, entity: string, entityId: string): Promise<AuditLogRow[]> {
  const all = await db.select().from(auditLogs).where(eq(auditLogs.entity, entity)).orderBy(desc(auditLogs.created_at)).all()
  return all.filter((r) => r.entity_id === entityId)
}
