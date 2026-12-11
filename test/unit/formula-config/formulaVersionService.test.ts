import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { eq } from 'drizzle-orm'
import { openDatabase, closeDatabase, getRawSqlite, getDb } from '@main/db/client'
import { runMigrations } from '@main/db/migrate'
import { runSeedIfEmpty } from '@main/seed/index'
import {
  listFormulaVersions,
  getActiveFormulaVersion,
  listComponentsByVersion,
  createFormulaVersion,
  validateDraftComponents,
  dryRunComponents,
  type PayrollComponentInput
} from '@main/modules/formulaVersionService'
import { formulaVersions } from '@main/db/schema'

let workDir: string

beforeEach(async () => {
  workDir = mkdtempSync(join(tmpdir(), 'chamcong-formula-test-'))
  const db = openDatabase(join(workDir, 'chamcong.db'))
  runMigrations(getRawSqlite())
  await runSeedIfEmpty(db, workDir)
})

afterEach(() => {
  closeDatabase()
  rmSync(workDir, { recursive: true, force: true })
})

const SIMPLE_COMPONENT: PayrollComponentInput = {
  code: 'LUONG_CO_BAN',
  display_name: 'Lương cơ bản',
  formula: 'LUONG_CHINH * 2',
  group: 'INCOME',
  sort_order: 1,
  show_in_payroll_table: true,
  show_in_payslip: true,
  round_mode: 'ROUND',
  round_digits: 0
}

describe('Phien ban cong thuc da co san tu seed', () => {
  it('seed tao san 1 phien ban active voi day du payroll_components', async () => {
    const db = getDb()
    const active = await getActiveFormulaVersion(db)
    expect(active).not.toBeNull()
    expect(active?.version_no).toBe(1)

    const components = await listComponentsByVersion(db, active!.id)
    expect(components.length).toBeGreaterThan(10)
    expect(components.some((c) => c.code === 'THUC_NHAN')).toBe(true)
  })
})

describe('Validate cong thuc truoc khi luu', () => {
  it('cong thuc dung voi bien hop le se pass validate', async () => {
    const db = getDb()
    const result = await validateDraftComponents(db, [SIMPLE_COMPONENT], '2026-01-01')
    expect(result.ok).toBe(true)
    expect(result.order).toEqual(['LUONG_CO_BAN'])
  })

  it('cong thuc tham chieu bien la bi bao loi, khong pass', async () => {
    const db = getDb()
    const bad: PayrollComponentInput = { ...SIMPLE_COMPONENT, formula: 'BIEN_KHONG_TON_TAI * 2' }
    const result = await validateDraftComponents(db, [bad], '2026-01-01')
    expect(result.ok).toBe(false)
    expect(result.error).toMatch(/BIEN_KHONG_TON_TAI/)
  })

  it('vong lap phu thuoc giua 2 khoan bi phat hien', async () => {
    const db = getDb()
    const a: PayrollComponentInput = { ...SIMPLE_COMPONENT, code: 'A', formula: 'B + 1' }
    const b: PayrollComponentInput = { ...SIMPLE_COMPONENT, code: 'B', formula: 'A + 1' }
    const result = await validateDraftComponents(db, [a, b], '2026-01-01')
    expect(result.ok).toBe(false)
  })
})

describe('Tao phien ban cong thuc moi', () => {
  it('tao thanh cong, phien ban moi tro thanh active, phien ban cu bi tat active', async () => {
    const db = getDb()
    const oldActive = await getActiveFormulaVersion(db)

    const result = await createFormulaVersion(db, [SIMPLE_COMPONENT], '2026-06-01', 'Sửa thử', undefined)
    expect(result.ok).toBe(true)
    expect(result.id).toBeTruthy()

    const newActive = await getActiveFormulaVersion(db)
    expect(newActive?.id).toBe(result.id)
    expect(newActive?.version_no).toBe(2)

    const oldVersionRow = await db.select().from(formulaVersions).where(eq(formulaVersions.id, oldActive!.id)).get()
    expect(oldVersionRow?.is_active).toBe(false)

    const components = await listComponentsByVersion(db, result.id!)
    expect(components).toHaveLength(1)
    expect(components[0].code).toBe('LUONG_CO_BAN')
  })

  it('khong tao phien ban neu cong thuc khong hop le (khong ghi gi vao DB)', async () => {
    const db = getDb()
    const before = await listFormulaVersions(db)

    const bad: PayrollComponentInput = { ...SIMPLE_COMPONENT, formula: 'BIEN_LA * 2' }
    const result = await createFormulaVersion(db, [bad], '2026-06-01', undefined, undefined)
    expect(result.ok).toBe(false)

    const after = await listFormulaVersions(db)
    expect(after).toHaveLength(before.length)
  })

  it('component input co kem "id" la (vd renderer lo gui lai id cua ban ghi cu) khong gay trung id, van tao dung', async () => {
    // Mo phong dung bug da gap: renderer nap component tu phien ban dang active ve
    // de sua (co san "id" tu DB), roi gui nguyen len createVersion ma khong bo id
    // di. Truoc day spread "...comp" de id cu de len id moi DB tu sinh, gay loi
    // UNIQUE constraint vi id do con thuoc ve ban ghi cu. Gio phai loc bo, khong
    // con loi du dau vao co "id" thua.
    const db = getDb()
    const componentWithStaleId = { ...SIMPLE_COMPONENT, id: 'some-old-id-from-previous-version' } as PayrollComponentInput

    const result = await createFormulaVersion(db, [componentWithStaleId], '2026-06-01', undefined, undefined)
    expect(result.ok).toBe(true)

    const components = await listComponentsByVersion(db, result.id!)
    expect(components).toHaveLength(1)
    expect(components[0].id).not.toBe('some-old-id-from-previous-version')
  })

  it('loi giua chung luc insert component duoc rollback het, khong de lai phien ban rong hay nhieu ban cung active', async () => {
    // Mo phong dung lop loi tung gay ra 12 phien ban rac trong du lieu that: 1
    // trong nhieu component insert giua chung bi loi DB (o day ep "code" = null,
    // vi pham NOT NULL constraint that su cua cot). Truoc day (khong co
    // transaction) se de lai: 1 dong formula_versions moi KHONG co component nao
    // hoan chinh, VA khong chay toi buoc tat active cac ban cu (no nam sau vong
    // lap) -> ket qua nhieu ban cung active. Gio phai rollback sach, tra ve
    // ok:false, KHONG de lai dau vet gi.
    const db = getDb()
    const before = await listFormulaVersions(db)
    const activeBefore = await getActiveFormulaVersion(db)

    const comp1 = { ...SIMPLE_COMPONENT, code: 'A' }
    const comp2 = { ...SIMPLE_COMPONENT, code: null } as unknown as PayrollComponentInput

    const result = await createFormulaVersion(db, [comp1, comp2], '2026-06-01', undefined, undefined)
    expect(result.ok).toBe(false)

    const after = await listFormulaVersions(db)
    expect(after).toHaveLength(before.length) // khong de lai phien ban rac nao

    const activeAfter = await getActiveFormulaVersion(db)
    expect(activeAfter?.id).toBe(activeBefore?.id) // phien ban active cu khong bi doi

    const activeOnes = after.filter((v) => v.is_active)
    expect(activeOnes).toHaveLength(1) // van chi dung 1 ban active
  })
})

describe('Chay thu (dry run)', () => {
  it('tinh dung voi scope mau, khong ghi gi vao DB', async () => {
    const db = getDb()
    const result = await dryRunComponents(db, [SIMPLE_COMPONENT], { LUONG_CHINH: 5_000_000 }, '2026-01-01')
    expect(result.ok).toBe(true)
    expect(result.values?.LUONG_CO_BAN).toBe(10_000_000)

    const versionsAfter = await listFormulaVersions(db)
    expect(versionsAfter).toHaveLength(1) // van chi co 1 ban tu seed, khong tao them
  })

  it('bao loi neu cong thuc mau sai, khong throw ra ngoai', async () => {
    const db = getDb()
    const bad: PayrollComponentInput = { ...SIMPLE_COMPONENT, formula: 'BIEN_LA_KHAC' }
    const result = await dryRunComponents(db, [bad], {}, '2026-01-01')
    expect(result.ok).toBe(false)
    expect(result.error).toBeTruthy()
  })
})
