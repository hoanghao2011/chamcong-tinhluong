import { eq, and } from 'drizzle-orm'
import type { AppDb } from '../db/client'
import { payrollPeriods } from '../db/schema'

export async function getOrCreatePayrollPeriod(db: AppDb, year: number, month: number): Promise<{ id: string; status: 'OPEN' | 'LOCKED' }> {
  const existing = await db
    .select()
    .from(payrollPeriods)
    .where(and(eq(payrollPeriods.year, year), eq(payrollPeriods.month, month)))
    .get()
  if (existing) {
    return { id: existing.id, status: existing.status }
  }
  const created = await db
    .insert(payrollPeriods)
    .values({ year, month })
    .returning({ id: payrollPeriods.id, status: payrollPeriods.status })
    .get()
  return created
}

export async function listPayrollPeriods(db: AppDb) {
  return db.select().from(payrollPeriods).all()
}
