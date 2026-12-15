import { sqliteTable, text, integer, primaryKey, unique } from 'drizzle-orm/sqlite-core'
import { createId } from '@paralleldrive/cuid2'

// ===== Quy uoc chung =====
// - id: text (cuid2)
// - tien te: integer, don vi dong (khong dung so thuc de tranh sai so lam tron)
// - ngay gio: text ISO 8601 (vd "2026-12-01" hoac "2026-12-01T10:00:00+07:00")
// - boolean: integer 0/1 (mode: 'boolean' cua drizzle tu convert)

const id = () => text('id').primaryKey().$defaultFn(() => createId())
const timestamps = {
  created_at: text('created_at').notNull().$defaultFn(() => new Date().toISOString()),
  updated_at: text('updated_at').notNull().$defaultFn(() => new Date().toISOString())
}

// ===== Thong tin don vi & cai dat ung dung =====

export const companySettings = sqliteTable('company_settings', {
  id: id(),
  ten_don_vi: text('ten_don_vi').notNull().default(''),
  dia_chi: text('dia_chi').notNull().default(''),
  mst: text('mst').notNull().default(''),
  dien_thoai: text('dien_thoai').notNull().default(''),
  nguoi_dai_dien_danh_xung: text('nguoi_dai_dien_danh_xung').notNull().default('Ông'),
  nguoi_dai_dien_ten: text('nguoi_dai_dien_ten').notNull().default(''),
  nguoi_dai_dien_chuc_vu: text('nguoi_dai_dien_chuc_vu').notNull().default(''),
  ke_toan_truong: text('ke_toan_truong').notNull().default(''),
  nguoi_cham_cong: text('nguoi_cham_cong').notNull().default(''),
  nguoi_tinh_luong: text('nguoi_tinh_luong').notNull().default(''),
  nhan_su: text('nhan_su').notNull().default(''),
  noi_ky: text('noi_ky').notNull().default(''),
  logo_path: text('logo_path'),
  updated_at: text('updated_at').notNull().$defaultFn(() => new Date().toISOString())
})

export const appSettings = sqliteTable('app_settings', {
  id: id(),
  data_dir: text('data_dir').notNull(),
  backup_dir_secondary: text('backup_dir_secondary'),
  auto_lock_minutes: integer('auto_lock_minutes').notNull().default(15),
  backup_zip_password_hash: text('backup_zip_password_hash'),
  updated_at: text('updated_at').notNull().$defaultFn(() => new Date().toISOString())
})

// ===== Nguoi dung & phan quyen =====

export const users = sqliteTable('users', {
  id: id(),
  username: text('username').notNull().unique(),
  password_hash: text('password_hash').notNull(),
  full_name: text('full_name').notNull(),
  role: text('role', { enum: ['ADMIN', 'STAFF'] }).notNull().default('STAFF'),
  is_active: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  must_change_password: integer('must_change_password', { mode: 'boolean' }).notNull().default(false),
  recovery_code_hash: text('recovery_code_hash'),
  ...timestamps
})

export const PERMISSION_MODULES = [
  'attendance',
  'employees',
  'leave',
  'advances',
  'payroll',
  'insurance',
  'payslip',
  'contract',
  'tax',
  'formula',
  'settings'
] as const
export type PermissionModule = (typeof PERMISSION_MODULES)[number]

export const userPermissions = sqliteTable(
  'user_permissions',
  {
    id: id(),
    user_id: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    module: text('module', { enum: PERMISSION_MODULES }).notNull(),
    can_view: integer('can_view', { mode: 'boolean' }).notNull().default(false),
    can_edit: integer('can_edit', { mode: 'boolean' }).notNull().default(false)
  },
  (t) => ({
    uq: unique().on(t.user_id, t.module)
  })
)

// ===== Cau hinh cong thuc luong =====

export const parameters = sqliteTable(
  'parameters',
  {
    id: id(),
    code: text('code').notNull(),
    value: text('value').notNull(), // luu dang text, parse so khi dung (cho phep gia tri thap phan chinh xac)
    unit: text('unit'),
    effective_from: text('effective_from').notNull(),
    ghi_chu: text('ghi_chu'),
    created_at: text('created_at').notNull().$defaultFn(() => new Date().toISOString())
  },
  (t) => ({
    uq: unique().on(t.code, t.effective_from)
  })
)

export const taxBrackets = sqliteTable('tax_brackets', {
  id: id(),
  effective_from: text('effective_from').notNull(),
  bac: integer('bac').notNull(), // thu tu bac thue, tu 1
  muc_tran: integer('muc_tran'), // null = khong gioi han (bac cao nhat)
  thue_suat: text('thue_suat').notNull(), // % dang text de giu chinh xac (vd "5", "10")
  tru_nhanh: integer('tru_nhanh').notNull().default(0)
})

export const formulaVersions = sqliteTable('formula_versions', {
  id: id(),
  version_no: integer('version_no').notNull(),
  effective_from: text('effective_from').notNull(),
  note: text('note'),
  created_by: text('created_by').references(() => users.id),
  created_at: text('created_at').notNull().$defaultFn(() => new Date().toISOString()),
  is_active: integer('is_active', { mode: 'boolean' }).notNull().default(true)
})

export const PAYROLL_COMPONENT_GROUPS = ['INCOME', 'DEDUCTION', 'INTERMEDIATE'] as const
export type PayrollComponentGroup = (typeof PAYROLL_COMPONENT_GROUPS)[number]

export const payrollComponents = sqliteTable('payroll_components', {
  id: id(),
  version_id: text('version_id').notNull().references(() => formulaVersions.id, { onDelete: 'cascade' }),
  code: text('code').notNull(),
  display_name: text('display_name').notNull(),
  formula: text('formula').notNull(),
  group: text('group', { enum: PAYROLL_COMPONENT_GROUPS }).notNull(),
  sort_order: integer('sort_order').notNull().default(0),
  show_in_payroll_table: integer('show_in_payroll_table', { mode: 'boolean' }).notNull().default(true),
  show_in_payslip: integer('show_in_payslip', { mode: 'boolean' }).notNull().default(true),
  round_mode: text('round_mode', { enum: ['NONE', 'ROUND', 'ROUNDUP', 'ROUNDDOWN'] }).notNull().default('ROUND'),
  round_digits: integer('round_digits').notNull().default(0)
})

// ===== Danh muc dong =====

export const allowanceTypes = sqliteTable('allowance_types', {
  id: id(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  include_in_total_salary: integer('include_in_total_salary', { mode: 'boolean' }).notNull().default(true),
  is_tax_exempt: integer('is_tax_exempt', { mode: 'boolean' }).notNull().default(false),
  is_active: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  sort_order: integer('sort_order').notNull().default(0),
  default_amount: integer('default_amount').notNull().default(0)
})

export const attendanceCodes = sqliteTable('attendance_codes', {
  id: id(),
  code: text('code').notNull().unique(),
  meaning: text('meaning').notNull(),
  cong_coeff: text('cong_coeff').notNull().default('0'),
  phep_coeff: text('phep_coeff').notNull().default('0'),
  che_do_coeff: text('che_do_coeff').notNull().default('0'),
  is_active: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  sort_order: integer('sort_order').notNull().default(0)
})

export const leaveRules = sqliteTable('leave_rules', {
  id: id(),
  min_months: integer('min_months').notNull(),
  max_months: integer('max_months'), // null = khong gioi han tren
  leave_days: integer('leave_days').notNull(),
  sort_order: integer('sort_order').notNull().default(0)
})

export const holidays = sqliteTable(
  'holidays',
  {
    id: id(),
    year: integer('year').notNull(),
    date: text('date').notNull(),
    name: text('name').notNull()
  },
  (t) => ({
    uq: unique().on(t.date)
  })
)

// ===== Nhan vien =====

export const EMPLOYMENT_TYPES = ['AUTO', 'OFFICIAL', 'PROBATION'] as const
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number]

export const employees = sqliteTable('employees', {
  id: id(),
  employee_code: text('employee_code').notNull().unique(),
  full_name: text('full_name').notNull(),
  gender: text('gender', { enum: ['NAM', 'NU', 'KHAC'] }),
  dob: text('dob'),
  id_card_encrypted: text('id_card_encrypted'),
  id_card_issue_date: text('id_card_issue_date'),
  id_card_issue_place: text('id_card_issue_place'),
  permanent_address: text('permanent_address'),
  contact_address: text('contact_address'),
  phone: text('phone'),
  tax_code: text('tax_code'),
  social_insurance_no: text('social_insurance_no'),
  bank_account_encrypted: text('bank_account_encrypted'),
  bank_name: text('bank_name'),
  bank_branch: text('bank_branch'),
  position: text('position'),
  department: text('department'),
  hired_date: text('hired_date').notNull(),
  contract_duration_months: integer('contract_duration_months'), // null = khong thoi han
  contract_no: text('contract_no'),
  employment_type: text('employment_type', { enum: EMPLOYMENT_TYPES }).notNull().default('AUTO'),
  participate_insurance: integer('participate_insurance', { mode: 'boolean' }).notNull().default(true),
  dependents_count: integer('dependents_count').notNull().default(0),
  cu_tru: integer('cu_tru', { mode: 'boolean' }).notNull().default(true), // cu tru thue: that, khong cu tru: 20% khong giam tru
  co_cam_ket_08: integer('co_cam_ket_08', { mode: 'boolean' }).notNull().default(false), // cam ket 08/CK-TNCN: khong khau tru 10%
  leave_balance_start_of_year: integer('leave_balance_start_of_year').notNull().default(0),
  resigned: integer('resigned', { mode: 'boolean' }).notNull().default(false),
  resigned_date: text('resigned_date'),
  ...timestamps
})

export const employeeAllowances = sqliteTable('employee_allowances', {
  id: id(),
  employee_id: text('employee_id').notNull().references(() => employees.id, { onDelete: 'cascade' }),
  allowance_type_code: text('allowance_type_code').notNull(),
  amount: integer('amount').notNull().default(0),
  effective_from: text('effective_from').notNull(),
  contract_appendix_id: text('contract_appendix_id')
})

export const salaryHistories = sqliteTable('salary_histories', {
  id: id(),
  employee_id: text('employee_id').notNull().references(() => employees.id, { onDelete: 'cascade' }),
  effective_from: text('effective_from').notNull(),
  snapshot_json: text('snapshot_json').notNull(), // { [allowanceCode]: amount }
  contract_appendix_id: text('contract_appendix_id'),
  created_at: text('created_at').notNull().$defaultFn(() => new Date().toISOString())
})

// ===== Hop dong =====

export const contracts = sqliteTable('contracts', {
  id: id(),
  employee_id: text('employee_id').notNull().references(() => employees.id, { onDelete: 'cascade' }),
  contract_no: text('contract_no').notNull(),
  contract_type: text('contract_type', { enum: ['OFFICIAL', 'PROBATION'] }).notNull(),
  sign_date: text('sign_date').notNull(),
  sign_place: text('sign_place'),
  duration_months: integer('duration_months'),
  start_date: text('start_date').notNull(),
  end_date: text('end_date'),
  file_path: text('file_path')
})

export const contractAppendices = sqliteTable('contract_appendices', {
  id: id(),
  contract_id: text('contract_id').notNull().references(() => contracts.id, { onDelete: 'cascade' }),
  appendix_no: text('appendix_no').notNull(),
  sign_date: text('sign_date').notNull(),
  effective_from: text('effective_from').notNull(),
  note: text('note')
})

// ===== Cham cong =====

export const attendanceDays = sqliteTable(
  'attendance_days',
  {
    id: id(),
    employee_id: text('employee_id').notNull().references(() => employees.id, { onDelete: 'cascade' }),
    date: text('date').notNull(),
    code: text('code').notNull(),
    source: text('source', { enum: ['MANUAL', 'IMPORT_SHEET', 'IMPORT_TIME'] }).notNull().default('MANUAL'),
    note: text('note'),
    created_by: text('created_by').references(() => users.id),
    updated_at: text('updated_at').notNull().$defaultFn(() => new Date().toISOString())
  },
  (t) => ({
    uq: unique().on(t.employee_id, t.date)
  })
)

export const attendanceTimes = sqliteTable('attendance_times', {
  id: id(),
  employee_id: text('employee_id').notNull().references(() => employees.id, { onDelete: 'cascade' }),
  date: text('date').notNull(),
  time_in: text('time_in'),
  time_out: text('time_out'),
  source: text('source', { enum: ['MANUAL', 'IMPORT_TIME'] }).notNull().default('MANUAL')
})

export const overtimeEntries = sqliteTable('overtime_entries', {
  id: id(),
  employee_id: text('employee_id').notNull().references(() => employees.id, { onDelete: 'cascade' }),
  period_id: text('period_id').notNull().references(() => payrollPeriods.id, { onDelete: 'cascade' }),
  hours: text('hours').notNull().default('0'), // text de giu so thap phan 0.5h chinh xac
  note: text('note'),
  entry_type: text('entry_type', { enum: ['MANUAL', 'AUTO'] }).notNull().default('MANUAL')
})

// ===== Tam ung, hoa hong =====

export const advances = sqliteTable(
  'advances',
  {
    id: id(),
    employee_id: text('employee_id').notNull().references(() => employees.id, { onDelete: 'cascade' }),
    period_id: text('period_id').notNull().references(() => payrollPeriods.id, { onDelete: 'cascade' }),
    tam_ung: integer('tam_ung').notNull().default(0),
    doanh_so: integer('doanh_so').notNull().default(0),
    pt_hoa_hong: text('pt_hoa_hong').notNull().default('0'),
    hoa_hong_co_dinh: integer('hoa_hong_co_dinh').notNull().default(0),
    tru_khac: integer('tru_khac').notNull().default(0),
    ghi_chu: text('ghi_chu')
  },
  (t) => ({
    uq: unique().on(t.employee_id, t.period_id)
  })
)

// ===== Bang luong, khoa ky =====

export const payrollPeriods = sqliteTable(
  'payroll_periods',
  {
    id: id(),
    year: integer('year').notNull(),
    month: integer('month').notNull(),
    status: text('status', { enum: ['OPEN', 'LOCKED'] }).notNull().default('OPEN'),
    locked_at: text('locked_at'),
    locked_by: text('locked_by').references(() => users.id),
    formula_version_id: text('formula_version_id').references(() => formulaVersions.id)
  },
  (t) => ({
    uq: unique().on(t.year, t.month)
  })
)

export const payrollItems = sqliteTable(
  'payroll_items',
  {
    id: id(),
    period_id: text('period_id').notNull().references(() => payrollPeriods.id, { onDelete: 'cascade' }),
    employee_id: text('employee_id').notNull().references(() => employees.id, { onDelete: 'cascade' }),
    snapshot_json: text('snapshot_json').notNull(), // { [componentCode]: number }
    formula_version_id: text('formula_version_id').notNull().references(() => formulaVersions.id),
    // Metadata thue TNCN tai thoi diem khoa ky (muc 3 dac ta thue TNCN), khong phai
    // output cong thuc nen luu rieng thay vi trong snapshot_json.
    loai_hd: text('loai_hd', { enum: ['TV', 'XDTH', 'KXDTH', 'DUOI_3_THANG', 'KHONG_HD'] }),
    cach_tinh_thue: text('cach_tinh_thue', { enum: ['LUY_TIEN', 'KHAU_TRU_10', 'KHONG_CU_TRU_20', 'CAM_KET_08'] }),
    created_at: text('created_at').notNull().$defaultFn(() => new Date().toISOString())
  },
  (t) => ({
    uq: unique().on(t.employee_id, t.period_id)
  })
)

// ===== Sao luu & nhat ky =====

export const BACKUP_KINDS = [
  'AUTO_DAILY',
  'AUTO_CLOSE',
  'BEFORE_LOCK',
  'BEFORE_MIGRATION',
  'BEFORE_RESTORE',
  'MANUAL'
] as const
export type BackupKind = (typeof BACKUP_KINDS)[number]

export const backups = sqliteTable('backups', {
  id: id(),
  file_path: text('file_path').notNull(),
  kind: text('kind', { enum: BACKUP_KINDS }).notNull(),
  created_at: text('created_at').notNull().$defaultFn(() => new Date().toISOString()),
  size_bytes: integer('size_bytes').notNull().default(0),
  employees_count: integer('employees_count').notNull().default(0),
  latest_period: text('latest_period')
})

export const auditLogs = sqliteTable('audit_logs', {
  id: id(),
  user_id: text('user_id').references(() => users.id),
  action: text('action').notNull(), // CREATE | UPDATE | DELETE | LOCK | UNLOCK | RESTORE ...
  entity: text('entity').notNull(),
  entity_id: text('entity_id'),
  old_value_json: text('old_value_json'),
  new_value_json: text('new_value_json'),
  created_at: text('created_at').notNull().$defaultFn(() => new Date().toISOString())
})

// ===== Thue TNCN theo quy (muc 4 dac ta thue TNCN) =====

export const TAX_FORM_CODES = ['TT80', 'TT89'] as const
export type TaxFormCode = (typeof TAX_FORM_CODES)[number]

export const taxReturns = sqliteTable(
  'tax_returns',
  {
    id: id(),
    year: integer('year').notNull(),
    quarter: integer('quarter').notNull(),
    form_code: text('form_code', { enum: TAX_FORM_CODES }).notNull(),
    lan_khai: integer('lan_khai').notNull().default(0), // 0 = lan dau, >=1 = bo sung lan thu N
    indicators_json: text('indicators_json').notNull(),
    ngay_nop: text('ngay_nop').notNull(),
    created_by: text('created_by').references(() => users.id),
    created_at: text('created_at').notNull().$defaultFn(() => new Date().toISOString())
  },
  (t) => ({
    uq: unique().on(t.year, t.quarter, t.lan_khai)
  })
)

export const schemaVersion = sqliteTable('schema_version', {
  id: id(),
  version: integer('version').notNull(),
  applied_at: text('applied_at').notNull().$defaultFn(() => new Date().toISOString())
})
