import { eq } from 'drizzle-orm'
import type { AppDb } from '../db/client'
import { appSettings } from '../db/schema'

export interface AppSettingsRow {
  id: string
  data_dir: string
  backup_dir_secondary: string | null
  auto_lock_minutes: number
}

export async function getAppSettings(db: AppDb): Promise<AppSettingsRow | null> {
  const row = await db.select().from(appSettings).get()
  if (!row) return null
  return {
    id: row.id,
    data_dir: row.data_dir,
    backup_dir_secondary: row.backup_dir_secondary,
    auto_lock_minutes: row.auto_lock_minutes
  }
}

export async function setBackupDirSecondary(db: AppDb, dir: string | null): Promise<void> {
  const existing = await db.select().from(appSettings).get()
  if (!existing) return
  await db
    .update(appSettings)
    .set({ backup_dir_secondary: dir, updated_at: new Date().toISOString() })
    .where(eq(appSettings.id, existing.id))
    .run()
}
