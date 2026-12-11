import { eq, asc } from 'drizzle-orm'
import type { AppDb } from '../db/client'
import { holidays } from '../db/schema'

export interface HolidayInput {
  year: number
  date: string
  name: string
}

export async function listHolidays(db: AppDb, year?: number) {
  const all = await db.select().from(holidays).orderBy(asc(holidays.date)).all()
  return year ? all.filter((h) => h.year === year) : all
}

export async function createHoliday(db: AppDb, input: HolidayInput): Promise<{ ok: boolean; id?: string; error?: string }> {
  const existing = await db.select().from(holidays).where(eq(holidays.date, input.date)).get()
  if (existing) {
    return { ok: false, error: `Ngày ${input.date} đã có trong danh sách ngày lễ` }
  }
  const created = await db.insert(holidays).values(input).returning({ id: holidays.id }).get()
  return { ok: true, id: created.id }
}

export async function deleteHoliday(db: AppDb, id: string): Promise<void> {
  await db.delete(holidays).where(eq(holidays.id, id)).run()
}
