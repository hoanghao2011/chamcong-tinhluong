import { eq } from 'drizzle-orm'
import type { AppDb } from '../db/client'
import { companySettings } from '../db/schema'

export interface CompanySettingsInput {
  ten_don_vi: string
  dia_chi: string
  mst: string
  dien_thoai: string
  nguoi_dai_dien_danh_xung: string
  nguoi_dai_dien_ten: string
  nguoi_dai_dien_chuc_vu: string
  ke_toan_truong: string
  nguoi_cham_cong: string
  nguoi_tinh_luong: string
  nhan_su: string
  noi_ky: string
}

/** Luon chi co 1 dong duy nhat trong company_settings (tao san luc seed). */
export async function getCompanySettings(db: AppDb) {
  const row = await db.select().from(companySettings).get()
  return row ?? null
}

export interface UpdateCompanySettingsResult {
  ok: boolean
  error?: string
}

export async function updateCompanySettings(
  db: AppDb,
  input: CompanySettingsInput
): Promise<UpdateCompanySettingsResult> {
  if (!input.ten_don_vi.trim()) {
    return { ok: false, error: 'Tên đơn vị không được để trống' }
  }
  if (!input.dia_chi.trim()) {
    return { ok: false, error: 'Địa chỉ không được để trống' }
  }

  const existing = await db.select().from(companySettings).get()
  if (!existing) {
    await db.insert(companySettings).values(input).run()
    return { ok: true }
  }
  await db
    .update(companySettings)
    .set({ ...input, updated_at: new Date().toISOString() })
    .where(eq(companySettings.id, existing.id))
    .run()
  return { ok: true }
}
