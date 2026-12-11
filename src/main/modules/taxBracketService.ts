import { eq, asc } from 'drizzle-orm'
import type { AppDb } from '../db/client'
import { taxBrackets } from '../db/schema'

export interface TaxBracketInput {
  effective_from: string
  bac: number
  muc_tran: number | null
  thue_suat: string
  tru_nhanh: number
}

export async function listTaxBrackets(db: AppDb) {
  return db.select().from(taxBrackets).orderBy(asc(taxBrackets.effective_from), asc(taxBrackets.bac)).all()
}

/** Thay toan bo bieu thue cho 1 moc hieu luc (xoa cac bac cu cung effective_from, chen bo moi). */
export async function replaceTaxBracketsForDate(
  db: AppDb,
  effectiveFrom: string,
  brackets: TaxBracketInput[]
): Promise<void> {
  const existing = await db.select().from(taxBrackets).where(eq(taxBrackets.effective_from, effectiveFrom)).all()
  for (const row of existing) {
    await db.delete(taxBrackets).where(eq(taxBrackets.id, row.id)).run()
  }
  for (const b of brackets) {
    await db.insert(taxBrackets).values(b).run()
  }
}

export async function deleteTaxBracketsForDate(db: AppDb, effectiveFrom: string): Promise<void> {
  const existing = await db.select().from(taxBrackets).where(eq(taxBrackets.effective_from, effectiveFrom)).all()
  for (const row of existing) {
    await db.delete(taxBrackets).where(eq(taxBrackets.id, row.id)).run()
  }
}
