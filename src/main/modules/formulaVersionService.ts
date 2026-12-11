import { eq, desc } from 'drizzle-orm'
import type { AppDb } from '../db/client'
import { getRawSqlite } from '../db/client'
import {
  formulaVersions,
  payrollComponents,
  allowanceTypes,
  taxBrackets,
  parameters,
  type PayrollComponentGroup
} from '../db/schema'
import { validateFormulaConfig, evaluatePayroll, type PayrollComponentDef } from '../formula-engine/evaluator'
import type { TaxBracket } from '../formula-engine/taxBracket'
import { buildKnownInputNames, DEFAULT_PARAMETERS } from '../seed/defaultData'

export async function listFormulaVersions(db: AppDb) {
  return db.select().from(formulaVersions).orderBy(desc(formulaVersions.version_no)).all()
}

export async function getActiveFormulaVersion(db: AppDb) {
  return (
    (await db
      .select()
      .from(formulaVersions)
      .where(eq(formulaVersions.is_active, true))
      .orderBy(desc(formulaVersions.effective_from))
      .get()) ?? null
  )
}

export interface PayrollComponentRow {
  id: string
  code: string
  display_name: string
  formula: string
  group: PayrollComponentGroup
  sort_order: number
  show_in_payroll_table: boolean
  show_in_payslip: boolean
  round_mode: 'NONE' | 'ROUND' | 'ROUNDUP' | 'ROUNDDOWN'
  round_digits: number
}

export async function listComponentsByVersion(db: AppDb, versionId: string): Promise<PayrollComponentRow[]> {
  return db
    .select()
    .from(payrollComponents)
    .where(eq(payrollComponents.version_id, versionId))
    .orderBy(payrollComponents.sort_order)
    .all()
}

export type PayrollComponentInput = Omit<PayrollComponentRow, 'id'>

async function getKnownInputNames(db: AppDb): Promise<Set<string>> {
  const types = await db.select({ code: allowanceTypes.code }).from(allowanceTypes).all()
  return buildKnownInputNames(types.map((t) => t.code))
}

async function getTaxBracketsAsOf(db: AppDb, effectiveFrom: string): Promise<TaxBracket[]> {
  const all = await db.select().from(taxBrackets).all()
  const applicable = all.filter((b) => b.effective_from <= effectiveFrom)
  const latestDate = applicable.reduce((max, b) => (b.effective_from > max ? b.effective_from : max), '')
  return applicable
    .filter((b) => b.effective_from === latestDate)
    .map((b) => ({ bac: b.bac, muc_tran: b.muc_tran, thue_suat: Number(b.thue_suat), tru_nhanh: b.tru_nhanh }))
}

export interface ValidateDraftResult {
  ok: boolean
  error?: string
  order?: string[]
}

/** Kiem tra 1 bo cong thuc nhap thu (cu phap, bien ton tai, vong lap) truoc khi luu thanh phien ban moi. */
export async function validateDraftComponents(
  db: AppDb,
  components: PayrollComponentInput[],
  effectiveFrom: string
): Promise<ValidateDraftResult> {
  try {
    const knownInputNames = await getKnownInputNames(db)
    const brackets = await getTaxBracketsAsOf(db, effectiveFrom)
    const defs: PayrollComponentDef[] = components.map((c) => ({
      code: c.code,
      formula: c.formula,
      round_mode: c.round_mode,
      round_digits: c.round_digits
    }))
    const { order } = validateFormulaConfig(defs, knownInputNames, brackets)
    return { ok: true, order }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

export interface CreateFormulaVersionResult {
  ok: boolean
  error?: string
  id?: string
}

/**
 * Tao 1 phien ban cong thuc MOI (khong sua de len phien ban cu - cac ky da khoa
 * van tham chieu formula_version_id cu, giu nguyen lich su). Validate truoc khi
 * luu; neu loi thi KHONG tao gi ca. Phien ban moi duoc danh dau active, phien
 * ban active cu (neu co) bi tat active di (chi 1 phien ban active tai 1 thoi diem).
 */
export async function createFormulaVersion(
  db: AppDb,
  components: PayrollComponentInput[],
  effectiveFrom: string,
  note: string | undefined,
  userId: string | undefined
): Promise<CreateFormulaVersionResult> {
  const validation = await validateDraftComponents(db, components, effectiveFrom)
  if (!validation.ok) {
    return { ok: false, error: validation.error }
  }

  const existing = await listFormulaVersions(db)
  const nextVersionNo = existing.length > 0 ? Math.max(...existing.map((v) => v.version_no)) + 1 : 1

  // Boc toan bo thao tac ghi trong 1 transaction that (BEGIN/COMMIT/ROLLBACK qua
  // raw sqlite) - truoc day khong co transaction nen 1 loi giua chung (vd insert
  // component thu N bi UNIQUE constraint) de lai du lieu nua voi: 1 dong
  // formula_versions moi khong co component nao ben trong, VA khong bao gio chay
  // toi buoc tat active cac phien ban cu (no nam sau vong lap) -> nhieu phien ban
  // cung is_active=true cung luc.
  const sqlite = getRawSqlite()
  sqlite.exec('BEGIN')
  try {
    const version = await db
      .insert(formulaVersions)
      .values({ version_no: nextVersionNo, effective_from: effectiveFrom, note, created_by: userId, is_active: true })
      .returning({ id: formulaVersions.id })
      .get()

    for (const comp of components) {
      // Chi lay dung cac field hop le, KHONG spread nguyen "comp" - neu renderer lo
      // gui kem "id"/"version_id" cu (vd copy tu ban ghi phien ban truoc), spread se
      // de len gay trung id voi ban ghi cu, loi UNIQUE constraint.
      await db
        .insert(payrollComponents)
        .values({
          version_id: version.id,
          code: comp.code,
          display_name: comp.display_name,
          formula: comp.formula,
          group: comp.group,
          sort_order: comp.sort_order,
          show_in_payroll_table: comp.show_in_payroll_table,
          show_in_payslip: comp.show_in_payslip,
          round_mode: comp.round_mode,
          round_digits: comp.round_digits
        })
        .run()
    }

    // Chi giu 1 phien ban active tai 1 thoi diem - tat active cac phien ban khac
    const others = existing.filter((v) => v.is_active)
    for (const other of others) {
      await db.update(formulaVersions).set({ is_active: false }).where(eq(formulaVersions.id, other.id)).run()
    }

    sqlite.exec('COMMIT')
    return { ok: true, id: version.id }
  } catch (err) {
    sqlite.exec('ROLLBACK')
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

export interface DryRunResult {
  ok: boolean
  error?: string
  steps?: Array<{ code: string; formula: string; value: number }>
  values?: Record<string, number>
}

/** Chay thu bo cong thuc dang soan voi 1 scope mau (muc 8.6 "Chay thu") - khong luu gi vao DB. */
export async function dryRunComponents(
  db: AppDb,
  components: PayrollComponentInput[],
  sampleScope: Record<string, number>,
  effectiveFrom: string
): Promise<DryRunResult> {
  try {
    const brackets = await getTaxBracketsAsOf(db, effectiveFrom)
    const defs: PayrollComponentDef[] = components.map((c) => ({
      code: c.code,
      formula: c.formula,
      round_mode: c.round_mode,
      round_digits: c.round_digits
    }))

    const params = await db.select().from(parameters).all()
    const paramScope: Record<string, number> = {}
    for (const p of params.filter((p) => p.effective_from <= effectiveFrom)) {
      paramScope[p.code] = Number(p.value)
    }
    const fallbackParams: Record<string, number> = {}
    for (const p of DEFAULT_PARAMETERS) fallbackParams[p.code] = Number(p.value)

    const result = evaluatePayroll(defs, { ...fallbackParams, ...paramScope, ...sampleScope }, brackets)
    return { ok: true, steps: result.steps, values: result.values }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}
