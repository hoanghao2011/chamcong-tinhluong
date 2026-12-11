import { eq, asc } from 'drizzle-orm'
import type { AppDb } from '../db/client'
import { leaveRules } from '../db/schema'

export interface LeaveRuleInput {
  min_months: number
  max_months: number | null
  leave_days: number
  sort_order?: number
}

export async function listLeaveRules(db: AppDb) {
  return db.select().from(leaveRules).orderBy(asc(leaveRules.sort_order)).all()
}

export async function createLeaveRule(db: AppDb, input: LeaveRuleInput): Promise<{ id: string }> {
  return db.insert(leaveRules).values(input).returning({ id: leaveRules.id }).get()
}

export async function updateLeaveRule(db: AppDb, id: string, input: Partial<LeaveRuleInput>): Promise<void> {
  await db.update(leaveRules).set(input).where(eq(leaveRules.id, id)).run()
}

export async function deleteLeaveRule(db: AppDb, id: string): Promise<void> {
  await db.delete(leaveRules).where(eq(leaveRules.id, id)).run()
}
