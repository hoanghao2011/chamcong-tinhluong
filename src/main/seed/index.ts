import type { AppDb } from '../db/client'
import {
  companySettings,
  appSettings,
  users,
  userPermissions,
  parameters,
  taxBrackets,
  formulaVersions,
  payrollComponents,
  allowanceTypes,
  attendanceCodes,
  leaveRules,
  PERMISSION_MODULES
} from '../db/schema'
import { hashPassword, generateRecoveryCode } from '../auth/authService'
import {
  DEFAULT_EFFECTIVE_FROM,
  DEFAULT_PARAMETERS,
  DEFAULT_TAX_BRACKETS,
  DEFAULT_ALLOWANCE_TYPES,
  DEFAULT_ATTENDANCE_CODES,
  DEFAULT_LEAVE_RULES,
  DEFAULT_PAYROLL_COMPONENTS
} from './defaultData'

export interface SeedResult {
  alreadySeeded: boolean
  adminUsername?: string
  adminTempPassword?: string
  recoveryCode?: string
}

const DEFAULT_ADMIN_USERNAME = 'admin'
const DEFAULT_ADMIN_PASSWORD = 'Admin@123'

/**
 * Nap toan bo du lieu mac dinh neu DB con trong (chua co users nao).
 * Idempotent: goi lai nhieu lan khong tao trung du lieu.
 */
export async function runSeedIfEmpty(db: AppDb, dataDir: string): Promise<SeedResult> {
  const existingUsers = await db.select().from(users).all()
  if (existingUsers.length > 0) {
    return { alreadySeeded: true }
  }

  await db.insert(companySettings).values({}).run()
  await db.insert(appSettings).values({ data_dir: dataDir }).run()

  for (const p of DEFAULT_PARAMETERS) {
    await db
      .insert(parameters)
      .values({ code: p.code, value: p.value, unit: p.unit, ghi_chu: p.ghi_chu, effective_from: DEFAULT_EFFECTIVE_FROM })
      .run()
  }

  for (const b of DEFAULT_TAX_BRACKETS) {
    await db
      .insert(taxBrackets)
      .values({
        effective_from: DEFAULT_EFFECTIVE_FROM,
        bac: b.bac,
        muc_tran: b.muc_tran,
        thue_suat: b.thue_suat,
        tru_nhanh: b.tru_nhanh
      })
      .run()
  }

  for (const a of DEFAULT_ALLOWANCE_TYPES) {
    await db
      .insert(allowanceTypes)
      .values({
        code: a.code,
        name: a.name,
        include_in_total_salary: a.include_in_total_salary,
        is_tax_exempt: a.is_tax_exempt,
        sort_order: a.sort_order
      })
      .run()
  }

  for (const c of DEFAULT_ATTENDANCE_CODES) {
    await db
      .insert(attendanceCodes)
      .values({
        code: c.code,
        meaning: c.meaning,
        cong_coeff: c.cong_coeff,
        phep_coeff: c.phep_coeff,
        che_do_coeff: c.che_do_coeff,
        sort_order: c.sort_order
      })
      .run()
  }

  for (const r of DEFAULT_LEAVE_RULES) {
    await db
      .insert(leaveRules)
      .values({
        min_months: r.min_months,
        max_months: r.max_months,
        leave_days: r.leave_days,
        sort_order: r.sort_order
      })
      .run()
  }

  const version = await db
    .insert(formulaVersions)
    .values({
      version_no: 1,
      effective_from: DEFAULT_EFFECTIVE_FROM,
      note: 'Phiên bản mặc định nạp từ seed',
      is_active: true
    })
    .returning()
    .get()

  for (const comp of DEFAULT_PAYROLL_COMPONENTS) {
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

  const adminPasswordHash = await hashPassword(DEFAULT_ADMIN_PASSWORD)
  const recoveryCode = generateRecoveryCode()
  const recoveryCodeHash = await hashPassword(recoveryCode)

  const admin = await db
    .insert(users)
    .values({
      username: DEFAULT_ADMIN_USERNAME,
      password_hash: adminPasswordHash,
      full_name: 'Quản trị viên',
      role: 'ADMIN',
      is_active: true,
      must_change_password: true,
      recovery_code_hash: recoveryCodeHash
    })
    .returning()
    .get()

  for (const module of PERMISSION_MODULES) {
    await db.insert(userPermissions).values({ user_id: admin.id, module, can_view: true, can_edit: true }).run()
  }

  return {
    alreadySeeded: false,
    adminUsername: DEFAULT_ADMIN_USERNAME,
    adminTempPassword: DEFAULT_ADMIN_PASSWORD,
    recoveryCode
  }
}
