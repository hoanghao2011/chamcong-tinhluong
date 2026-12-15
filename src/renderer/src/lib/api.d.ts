export interface LoginResponse {
  ok: boolean
  error?: string
  mustChangePassword?: boolean
  user?: { id: string; username: string; fullName: string; role: string } | null
  permissions?: Array<{ module: string; can_view: boolean; can_edit: boolean }>
}

export interface BackupFileInfo {
  filePath: string
  sizeBytes: number
  createdAt: string
}

export interface RestoreResponse {
  ok: boolean
  error?: string
}

export interface CompanySettings {
  id: string
  ten_don_vi: string
  dia_chi: string
  mst: string
  dien_thoai: string
  nguoi_dai_dien_danh_xung: string
  nguoi_dai_dien_ten: string
  nguoi_dai_dien_chuc_vu: string
  ke_toan_truong: string
  nguoi_cham_cong: string
  nguoi_tinh_luong: string
  nhan_su: string
  noi_ky: string
}

export type CompanySettingsInput = Omit<CompanySettings, 'id'>

export type EmploymentType = 'AUTO' | 'OFFICIAL' | 'PROBATION'

export interface Employee {
  id: string
  employee_code: string
  full_name: string
  gender?: 'NAM' | 'NU' | 'KHAC' | null
  dob?: string | null
  id_card_encrypted?: string | null
  id_card_issue_date?: string | null
  id_card_issue_place?: string | null
  permanent_address?: string | null
  contact_address?: string | null
  phone?: string | null
  tax_code?: string | null
  social_insurance_no?: string | null
  bank_account_encrypted?: string | null
  bank_name?: string | null
  bank_branch?: string | null
  position?: string | null
  department?: string | null
  hired_date: string
  employment_type: EmploymentType
  participate_insurance: boolean
  dependents_count: number
  resigned: boolean
  resigned_date?: string | null
  cu_tru: boolean
  co_cam_ket_08: boolean
}

export type EmployeeInput = Partial<Omit<Employee, 'id' | 'employee_code' | 'resigned' | 'resigned_date'>> & {
  full_name: string
  hired_date: string
}

export interface EmployeeAllowanceRow {
  id: string
  allowance_type_code: string
  allowance_type_name: string
  amount: number
  effective_from: string
  contract_appendix_id: string | null
}

export interface EmployeeAllowanceInput {
  allowance_type_code: string
  amount: number
  effective_from: string
  contract_appendix_id?: string
}

export interface SetAllowanceResult {
  ok: boolean
  error?: string
  id?: string
}

export interface AllowanceType {
  id: string
  code: string
  name: string
  include_in_total_salary: boolean
  is_tax_exempt: boolean
  is_active: boolean
  sort_order: number
  default_amount: number
}

export type AllowanceTypeInput = Omit<AllowanceType, 'id' | 'is_active'>

export interface ImportSummary {
  ok: boolean
  results: Array<{ row: number; employee_code: string; action: 'created' | 'updated' }>
  errors: Array<{ row: number; error: string }>
}

export interface AttendanceCode {
  id: string
  code: string
  meaning: string
  cong_coeff: string
  phep_coeff: string
  che_do_coeff: string
  is_active: boolean
  sort_order: number
}

export interface AttendanceGridRow {
  employee_id: string
  employee_code: string
  full_name: string
  days: Record<string, string>
}

export interface AttendanceGrid {
  year: number
  month: number
  daysInMonth: number
  periodId: string
  periodStatus: 'OPEN' | 'LOCKED'
  rows: AttendanceGridRow[]
}

export interface AttendanceCellUpdate {
  employee_id: string
  date: string
  code: string
}

export interface SaveAttendanceResult {
  saved: number
  errors: Array<{ employee_id: string; date: string; error: string }>
}

export interface AttendanceImportSummary {
  ok: boolean
  saved: number
  errors: Array<{ row: number; error: string }>
}

export interface AdvanceRow {
  employee_id: string
  employee_code: string
  full_name: string
  tam_ung: number
  doanh_so: number
  pt_hoa_hong: string
  hoa_hong_co_dinh: number
  tru_khac: number
  ghi_chu: string | null
}

export interface AdvanceListResult {
  periodId: string
  periodStatus: 'OPEN' | 'LOCKED'
  rows: AdvanceRow[]
}

export interface AdvanceUpdate {
  employee_id: string
  tam_ung?: number
  doanh_so?: number
  pt_hoa_hong?: string
  hoa_hong_co_dinh?: number
  tru_khac?: number
  ghi_chu?: string
}

export interface SaveAdvancesResult {
  saved: number
  errors: Array<{ employee_id: string; error: string }>
}

export interface OvertimeEntryRow {
  id: string
  employee_id: string
  employee_code: string
  full_name: string
  hours: string
  note: string | null
}

export interface OvertimeListResult {
  periodId: string
  periodStatus: 'OPEN' | 'LOCKED'
  entries: OvertimeEntryRow[]
}

export interface CreateOvertimeInput {
  employee_id: string
  hours: string
  note?: string
}

export interface AttendanceTimeRow {
  employee_id: string
  employee_code: string
  full_name: string
  time_in: string | null
  time_out: string | null
}

export interface AttendanceTimeUpdate {
  employee_id: string
  date: string
  time_in?: string | null
  time_out?: string | null
}

export type PayrollScope = Record<string, number>

export interface PayrollItemResult {
  employee_id: string
  employee_code: string
  full_name: string
  values: PayrollScope
  warnings: string[]
  error?: string
}

export interface CalculatePayrollResult {
  periodId: string
  formulaVersionId: string
  items: PayrollItemResult[]
}

export interface LockPayrollResult {
  ok: boolean
  error?: string
  savedCount?: number
}

export interface LockedPayrollRow {
  employee_id: string
  employee_code: string
  full_name: string
  values: PayrollScope
}

export interface PayrollSummaryRow {
  employee_id: string
  employee_code: string
  full_name: string
  tax_code: string | null
  gender: string | null
  hired_date: string
  employment_type_label: string
  department: string | null
  luong_thoa_thuan: number
  luong_chinh: number
  pc_com: number
  pc_dong_phuc: number
  pc_dien_thoai: number
  pc_di_lai: number
  luong_cong_viec: number
  pc_trach_nhiem: number
  pc_nha_o: number
  ngay_cong: number
  luong_cong: number
  luong_che_do: number
  gio_lam_them: number
  luong_lam_them: number
  hoa_hong: number
  tong_luong: number
  bh_dn: number
  bh_nld: number
  tam_ung: number
  tru_khac: number
  cach_tinh_thue: string | null
  giam_tru: number
  tn_chiu_thue: number
  tn_tinh_thue: number
  thue_tncn: number
  thuc_nhan: number
}

export interface PayrollSummaryTotals {
  luong_thoa_thuan: number
  luong_chinh: number
  pc_com: number
  pc_dong_phuc: number
  pc_dien_thoai: number
  pc_di_lai: number
  luong_cong_viec: number
  pc_trach_nhiem: number
  pc_nha_o: number
  luong_cong: number
  luong_che_do: number
  luong_lam_them: number
  hoa_hong: number
  tong_luong: number
  bh_dn: number
  bh_nld: number
  tam_ung: number
  tru_khac: number
  giam_tru: number
  tn_chiu_thue: number
  tn_tinh_thue: number
  thue_tncn: number
  thuc_nhan: number
}

export interface PayrollSummarySheet {
  year: number
  month: number
  isLocked: boolean
  companyName: string
  rows: PayrollSummaryRow[]
  totals: PayrollSummaryTotals
  signature: {
    noiKy: string
    nguoiLap: string
    phongHcns: string
    ketoanTruong: string
    tongGiamDoc: string
    tongGiamDocChucVu: string
  }
}

export type ContractType = 'OFFICIAL' | 'PROBATION'

export interface Contract {
  id: string
  employee_id: string
  contract_no: string
  contract_type: ContractType
  sign_date: string
  sign_place: string | null
  duration_months: number | null
  start_date: string
  end_date: string | null
  file_path: string | null
}

export interface ContractInput {
  contract_no: string
  contract_type: ContractType
  sign_date: string
  sign_place?: string
  duration_months?: number
  start_date: string
  end_date?: string
}

export interface ContractAppendix {
  id: string
  contract_id: string
  appendix_no: string
  sign_date: string
  effective_from: string
  note: string | null
}

export interface ContractAppendixInput {
  appendix_no: string
  sign_date: string
  effective_from: string
  note?: string
}

export interface ContractParagraph {
  text: string
  bold?: boolean
  align?: 'left' | 'center' | 'right'
  sizeHalfPoints?: number
}

export interface FormulaVersion {
  id: string
  version_no: number
  effective_from: string
  note: string | null
  created_at: string
  is_active: boolean
}

export type RoundMode = 'NONE' | 'ROUND' | 'ROUNDUP' | 'ROUNDDOWN'
export type PayrollComponentGroup = 'INCOME' | 'DEDUCTION' | 'INTERMEDIATE'

export interface PayrollComponentRow {
  id: string
  code: string
  display_name: string
  formula: string
  group: PayrollComponentGroup
  sort_order: number
  show_in_payroll_table: boolean
  show_in_payslip: boolean
  round_mode: RoundMode
  round_digits: number
}

export type PayrollComponentInput = Omit<PayrollComponentRow, 'id'>

export interface CreateFormulaVersionResult {
  ok: boolean
  error?: string
  id?: string
}

export interface DryRunResult {
  ok: boolean
  error?: string
  steps?: Array<{ code: string; formula: string; value: number }>
  values?: Record<string, number>
}

export interface Parameter {
  id: string
  code: string
  value: string
  unit: string | null
  effective_from: string
  ghi_chu: string | null
}

export interface ParameterInput {
  code: string
  value: string
  unit?: string
  effective_from: string
  ghi_chu?: string
}

export interface TaxBracketRow {
  id: string
  effective_from: string
  bac: number
  muc_tran: number | null
  thue_suat: string
  tru_nhanh: number
}

export interface TaxBracketInput {
  effective_from: string
  bac: number
  muc_tran: number | null
  thue_suat: string
  tru_nhanh: number
}

export type UserRole = 'ADMIN' | 'STAFF'

export interface UserRow {
  id: string
  username: string
  full_name: string
  role: UserRole
  is_active: boolean
  must_change_password: boolean
}

export type PermissionModule =
  | 'attendance'
  | 'employees'
  | 'leave'
  | 'advances'
  | 'payroll'
  | 'insurance'
  | 'payslip'
  | 'contract'
  | 'tax'
  | 'formula'
  | 'settings'

export interface PermissionEntry {
  module: PermissionModule
  can_view: boolean
  can_edit: boolean
}

export interface CreateUserInput {
  username: string
  full_name: string
  role: UserRole
  permissions?: PermissionEntry[]
}

export interface CreateUserResult {
  ok: boolean
  error?: string
  id?: string
  tempPassword?: string
}

export interface UpdateUserInput {
  full_name?: string
  role?: UserRole
}

export interface Holiday {
  id: string
  year: number
  date: string
  name: string
}

export interface HolidayInput {
  year: number
  date: string
  name: string
}

export interface LeaveRule {
  id: string
  min_months: number
  max_months: number | null
  leave_days: number
  sort_order: number
}

export interface LeaveRuleInput {
  min_months: number
  max_months: number | null
  leave_days: number
  sort_order?: number
}

export interface AppSettingsRow {
  id: string
  data_dir: string
  backup_dir_secondary: string | null
  auto_lock_minutes: number
}

export interface AuditLogRow {
  id: string
  user_id: string | null
  action: string
  entity: string
  entity_id: string | null
  old_value_json: string | null
  new_value_json: string | null
  created_at: string
}

export type TaxFormCode = 'TT80' | 'TT89'

export interface QuarterlyIndicators {
  i15_tong_so_nld: number
  i16_cu_tru_co_hdld: number
  i17_tong_da_khau_tru: number
  i18_cu_tru: number
  i19_khong_cu_tru: number
  i20_tong_tnct: number
  i21_tnct_cu_tru: number
  i22_tnct_khong_cu_tru: number
  i23_tnct_phi_bh: number
  i24_tong_mien: number
  i25_mien_dau_khi: number
  i26_mien_khoa_hoc_cn: number
  i27_mien_chuyen_gia_khoi_nghiep: number
  i28_mien_khac: number
  i29_tong_tnct_khau_tru: number
  i30_tnct_khau_tru_cu_tru: number
  i31_tnct_khau_tru_khong_cu_tru: number
  i32_tntt: number
  i33_tntt_cu_tru: number
  i34_tntt_khong_cu_tru: number
  i35_thue_phai_khau_tru: number
  i36_tong_mien_thue: number
  i37_mien_thue_nhan_luc_so: number
  i38_mien_thue_nhan_luc_so_thuc_te: number
  i39_mien_thue_khac_1: number
  i40_mien_thue_khac_1_thuc_te: number
  i41_mien_thue_khac_2: number
  i42_tong_da_khau_tru_thue: number
  i43_da_khau_tru_cu_tru: number
  i44_da_khau_tru_khong_cu_tru: number
  i45_da_khau_tru_phi_bh: number
}

export interface QuarterlyWarning {
  code: string
  message: string
}

export interface QuarterlyDetailRow {
  employee_id: string
  employee_code: string
  full_name: string
  tax_code: string | null
  cu_tru: boolean
  loai_hd: string | null
  cach_tinh_thue: string | null
  tong_thu_nhap: number
  khoan_khong_tinh_tnct: number
  tnct: number
  bh_nld: number
  giam_tru: number
  tntt: number
  thue_da_khau_tru: number
  by_month: Record<number, { tong_thu_nhap: number; thue_da_khau_tru: number }>
  has_tax_code: boolean
  khauTru10AllBelowThreshold: boolean
}

export interface QuarterlyTaxResult {
  year: number
  quarter: number
  months: number[]
  formCode: TaxFormCode
  lockedMonths: number[]
  unlockedMonths: number[]
  indicators: QuarterlyIndicators
  details: QuarterlyDetailRow[]
  warnings: QuarterlyWarning[]
}

export interface SavedTaxReturn {
  id: string
  year: number
  quarter: number
  formCode: TaxFormCode
  lanKhai: number
  indicators: QuarterlyIndicators
  ngayNop: string
  createdAt: string
}

export interface IndicatorDiff {
  key: string
  savedValue: number
  currentValue: number
}

export interface AppApi {
  app: {
    getStatus: () => Promise<{ dbCorrupted: boolean }>
  }
  auth: {
    login: (username: string, password: string) => Promise<LoginResponse>
    changePassword: (userId: string, newPassword: string) => Promise<{ ok: boolean }>
    logout: () => Promise<{ ok: boolean }>
  }
  backup: {
    list: () => Promise<BackupFileInfo[]>
    createManual: () => Promise<{ ok: boolean; filePath: string; sizeBytes: number; createdAt: string }>
    restore: (backupFilePath: string) => Promise<RestoreResponse>
    delete: (filePath: string) => Promise<{ ok: boolean; error?: string }>
  }
  company: {
    get: () => Promise<CompanySettings | null>
    update: (input: CompanySettingsInput) => Promise<{ ok: boolean; error?: string }>
  }
  employees: {
    list: (args?: { search?: string; includeResigned?: boolean }) => Promise<Employee[]>
    get: (id: string) => Promise<Employee | null>
    create: (
      input: EmployeeInput
    ) => Promise<{ ok: boolean; id?: string; employee_code?: string; error?: string }>
    update: (id: string, input: Partial<EmployeeInput>) => Promise<{ ok: boolean; error?: string }>
    setResigned: (id: string, resignedDate: string) => Promise<{ ok: boolean; error?: string }>
    delete: (id: string) => Promise<{ ok: boolean; error?: string }>
    exportExcel: () => Promise<{ ok: boolean; canceled?: boolean; filePath?: string }>
    exportExcelTemplate: () => Promise<{ ok: boolean; canceled?: boolean; filePath?: string }>
    importExcel: () => Promise<({ ok: true; canceled?: false } & ImportSummary) | { ok: false; canceled: true }>
  }
  employeeAllowances: {
    list: (employeeId: string) => Promise<EmployeeAllowanceRow[]>
    set: (employeeId: string, input: EmployeeAllowanceInput) => Promise<SetAllowanceResult>
    update: (id: string, input: EmployeeAllowanceInput) => Promise<SetAllowanceResult>
    applyAgreedSalarySplit: (
      employeeId: string,
      agreedSalary: number,
      baseSalary: number,
      effectiveFrom: string
    ) => Promise<{ ok: boolean; error?: string }>
    delete: (id: string) => Promise<{ ok: boolean; error?: string }>
  }
  allowanceTypes: {
    list: (args?: { includeInactive?: boolean }) => Promise<AllowanceType[]>
    create: (input: AllowanceTypeInput) => Promise<{ ok: boolean; id?: string; error?: string }>
    update: (id: string, input: Partial<AllowanceTypeInput>) => Promise<{ ok: boolean; error?: string }>
    setActive: (id: string, isActive: boolean) => Promise<{ ok: boolean; error?: string }>
  }
  attendance: {
    getGrid: (year: number, month: number) => Promise<AttendanceGrid>
    saveCells: (updates: AttendanceCellUpdate[], userId?: string) => Promise<SaveAttendanceResult>
    listCodes: () => Promise<AttendanceCode[]>
    exportExcel: (year: number, month: number) => Promise<{ ok: boolean; canceled?: boolean; filePath?: string }>
    importExcel: (
      year: number,
      month: number,
      userId?: string
    ) => Promise<({ ok: true; canceled?: false } & AttendanceImportSummary) | { ok: false; canceled: true }>
  }
  advances: {
    getForPeriod: (year: number, month: number) => Promise<AdvanceListResult>
    save: (year: number, month: number, updates: AdvanceUpdate[]) => Promise<SaveAdvancesResult>
  }
  overtime: {
    getForPeriod: (year: number, month: number) => Promise<OvertimeListResult>
    add: (year: number, month: number, input: CreateOvertimeInput) => Promise<{ ok: boolean; id?: string; error?: string }>
    update: (id: string, input: Partial<CreateOvertimeInput>) => Promise<{ ok: boolean; error?: string }>
    delete: (id: string) => Promise<{ ok: boolean; error?: string }>
  }
  attendanceTimes: {
    getForDate: (date: string) => Promise<AttendanceTimeRow[]>
    save: (updates: AttendanceTimeUpdate[]) => Promise<{ saved: number }>
  }
  payroll: {
    preview: (year: number, month: number) => Promise<CalculatePayrollResult>
    lock: (year: number, month: number, userId?: string) => Promise<LockPayrollResult>
    unlock: (year: number, month: number) => Promise<{ ok: boolean; error?: string }>
    getLocked: (year: number, month: number) => Promise<LockedPayrollRow[]>
    exportPayslips: (
      year: number,
      month: number
    ) => Promise<{ ok: boolean; canceled?: boolean; error?: string; filePath?: string; count?: number }>
    getSummarySheet: (
      year: number,
      month: number
    ) => Promise<{ ok: boolean; error?: string; result?: PayrollSummarySheet }>
    exportSummaryExcel: (
      year: number,
      month: number
    ) => Promise<{ ok: boolean; canceled?: boolean; error?: string; filePath?: string }>
  }
  contracts: {
    listByEmployee: (employeeId: string) => Promise<Contract[]>
    create: (employeeId: string, input: ContractInput) => Promise<{ ok: boolean; id?: string; error?: string }>
    update: (id: string, input: Partial<ContractInput>) => Promise<{ ok: boolean; error?: string }>
    delete: (id: string) => Promise<{ ok: boolean; error?: string }>
    attachFile: (
      contractId: string
    ) => Promise<{ ok: boolean; canceled?: boolean; filePath?: string; error?: string }>
    openFile: (contractId: string) => Promise<{ ok: boolean; error?: string }>
    listAppendices: (contractId: string) => Promise<ContractAppendix[]>
    createAppendix: (
      contractId: string,
      input: ContractAppendixInput
    ) => Promise<{ ok: boolean; id?: string; error?: string }>
    updateAppendix: (id: string, input: Partial<ContractAppendixInput>) => Promise<{ ok: boolean; error?: string }>
    deleteAppendix: (id: string) => Promise<{ ok: boolean; error?: string }>
    preview: (contractId: string) => Promise<{
      ok: boolean
      error?: string
      paragraphs?: ContractParagraph[]
      warnings?: string[]
    }>
    exportWord: (
      contractId: string,
      paragraphs?: ContractParagraph[]
    ) => Promise<{ ok: boolean; canceled?: boolean; filePath?: string; error?: string }>
  }
  formula: {
    listVersions: () => Promise<FormulaVersion[]>
    getActiveVersion: () => Promise<FormulaVersion | null>
    listComponents: (versionId: string) => Promise<PayrollComponentRow[]>
    createVersion: (
      components: PayrollComponentInput[],
      effectiveFrom: string,
      note?: string,
      userId?: string
    ) => Promise<CreateFormulaVersionResult>
    dryRun: (
      components: PayrollComponentInput[],
      sampleScope: Record<string, number>,
      effectiveFrom: string
    ) => Promise<DryRunResult>
  }
  parameters: {
    list: () => Promise<Parameter[]>
    create: (input: ParameterInput) => Promise<{ ok: boolean; id?: string; error?: string }>
    update: (id: string, input: ParameterInput) => Promise<{ ok: boolean; error?: string }>
    delete: (id: string) => Promise<{ ok: boolean; error?: string }>
  }
  taxBrackets: {
    list: () => Promise<TaxBracketRow[]>
    replaceForDate: (
      effectiveFrom: string,
      brackets: TaxBracketInput[]
    ) => Promise<{ ok: boolean; error?: string }>
    deleteForDate: (effectiveFrom: string) => Promise<{ ok: boolean; error?: string }>
  }
  users: {
    list: () => Promise<UserRow[]>
    getPermissions: (userId: string) => Promise<PermissionEntry[]>
    create: (input: CreateUserInput) => Promise<CreateUserResult>
    update: (id: string, input: UpdateUserInput) => Promise<{ ok: boolean; error?: string }>
    setActive: (id: string, isActive: boolean) => Promise<{ ok: boolean; error?: string }>
    resetPassword: (id: string) => Promise<{ ok: boolean; tempPassword?: string; error?: string }>
    setPermission: (
      userId: string,
      module: PermissionModule,
      canView: boolean,
      canEdit: boolean
    ) => Promise<{ ok: boolean; error?: string }>
  }
  holidays: {
    list: (year?: number) => Promise<Holiday[]>
    create: (input: HolidayInput) => Promise<{ ok: boolean; id?: string; error?: string }>
    delete: (id: string) => Promise<{ ok: boolean; error?: string }>
  }
  leaveRules: {
    list: () => Promise<LeaveRule[]>
    create: (input: LeaveRuleInput) => Promise<{ ok: boolean; id?: string; error?: string }>
    update: (id: string, input: Partial<LeaveRuleInput>) => Promise<{ ok: boolean; error?: string }>
    delete: (id: string) => Promise<{ ok: boolean; error?: string }>
  }
  appSettings: {
    get: () => Promise<AppSettingsRow | null>
    chooseBackupDirSecondary: () => Promise<{ ok: boolean; canceled?: boolean; error?: string; dir?: string }>
    clearBackupDirSecondary: () => Promise<{ ok: boolean; error?: string }>
  }
  auditLogs: {
    list: (limit?: number) => Promise<AuditLogRow[]>
  }
  tax: {
    getQuarterly: (
      year: number,
      quarter: number
    ) => Promise<{
      ok: boolean
      error?: string
      result?: QuarterlyTaxResult
      lastReturn?: SavedTaxReturn | null
      diffs?: IndicatorDiff[]
    }>
    saveQuarterlyReturn: (
      year: number,
      quarter: number,
      ngayNop: string
    ) => Promise<{ ok: boolean; error?: string; saved?: SavedTaxReturn }>
    exportQuarterlyExcel: (
      year: number,
      quarter: number
    ) => Promise<{ ok: boolean; canceled?: boolean; error?: string; filePath?: string }>
  }
}

declare global {
  interface Window {
    api: AppApi
  }
}
