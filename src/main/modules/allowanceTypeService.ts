import { eq, asc } from 'drizzle-orm'
import type { AppDb } from '../db/client'
import { allowanceTypes } from '../db/schema'

export interface AllowanceTypeInput {
  code: string
  name: string
  include_in_total_salary: boolean
  is_tax_exempt: boolean
  sort_order?: number
  default_amount?: number
}

export async function listAllowanceTypes(db: AppDb, includeInactive = false) {
  const rows = await db.select().from(allowanceTypes).orderBy(asc(allowanceTypes.sort_order)).all()
  return includeInactive ? rows : rows.filter((r) => r.is_active)
}

export async function createAllowanceType(db: AppDb, input: AllowanceTypeInput): Promise<{ id: string }> {
  const existing = await db.select().from(allowanceTypes).where(eq(allowanceTypes.code, input.code)).get()
  if (existing) {
    throw new Error(`Mã loại phụ cấp "${input.code}" đã tồn tại`)
  }
  return db.insert(allowanceTypes).values(input).returning({ id: allowanceTypes.id }).get()
}

export async function updateAllowanceType(
  db: AppDb,
  id: string,
  input: Partial<AllowanceTypeInput>
): Promise<void> {
  await db.update(allowanceTypes).set(input).where(eq(allowanceTypes.id, id)).run()
}

export async function setAllowanceTypeActive(db: AppDb, id: string, isActive: boolean): Promise<void> {
  await db.update(allowanceTypes).set({ is_active: isActive }).where(eq(allowanceTypes.id, id)).run()
}
