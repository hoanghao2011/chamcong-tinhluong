import { eq, and, desc, ne } from 'drizzle-orm'
import type { AppDb } from '../db/client'
import { parameters } from '../db/schema'

export interface ParameterInput {
  code: string
  value: string
  unit?: string
  effective_from: string
  ghi_chu?: string
}

export async function listParameters(db: AppDb) {
  return db.select().from(parameters).orderBy(desc(parameters.effective_from)).all()
}

/** Gia tri hien hanh (<=hom nay) cho moi ma tham so, lay ban ghi moi nhat. */
export async function getCurrentParameterValues(db: AppDb): Promise<Record<string, number>> {
  const today = new Date().toISOString().slice(0, 10)
  const all = await db.select().from(parameters).all()
  const byCode = new Map<string, { effective_from: string; value: string }>()
  for (const row of all.filter((r) => r.effective_from <= today)) {
    const existing = byCode.get(row.code)
    if (!existing || row.effective_from > existing.effective_from) byCode.set(row.code, row)
  }
  const result: Record<string, number> = {}
  for (const [code, row] of byCode) result[code] = Number(row.value)
  return result
}

export async function createParameter(db: AppDb, input: ParameterInput): Promise<{ ok: boolean; id?: string; error?: string }> {
  const existing = await db
    .select()
    .from(parameters)
    .where(eq(parameters.code, input.code))
    .all()
  if (existing.some((p) => p.effective_from === input.effective_from)) {
    return { ok: false, error: `Tham số "${input.code}" đã có giá trị hiệu lực từ ngày ${input.effective_from}` }
  }
  const created = await db.insert(parameters).values(input).returning({ id: parameters.id }).get()
  return { ok: true, id: created.id }
}

export async function updateParameter(
  db: AppDb,
  id: string,
  input: ParameterInput
): Promise<{ ok: boolean; error?: string }> {
  const existing = await db
    .select()
    .from(parameters)
    .where(and(eq(parameters.code, input.code), ne(parameters.id, id)))
    .all()
  if (existing.some((p) => p.effective_from === input.effective_from)) {
    return { ok: false, error: `Tham số "${input.code}" đã có giá trị hiệu lực từ ngày ${input.effective_from}` }
  }
  await db.update(parameters).set(input).where(eq(parameters.id, id)).run()
  return { ok: true }
}

export async function deleteParameter(db: AppDb, id: string): Promise<void> {
  await db.delete(parameters).where(eq(parameters.id, id)).run()
}
