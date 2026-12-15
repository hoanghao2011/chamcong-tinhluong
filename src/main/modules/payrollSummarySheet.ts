import { eq, and } from 'drizzle-orm'
import type { AppDb } from '../db/client'
import { employees, payrollItems, payrollPeriods } from '../db/schema'
import type { Scope } from '../formula-engine/evaluator'
import { getCompanySettings } from './companyService'

function num(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : 0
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

const EMPLOYMENT_TYPE_LABEL: Record<string, string> = {
  AUTO: 'Tự động',
  OFFICIAL: 'Chính thức',
  PROBATION: 'Thử việc'
}

function buildRow(employeeId: string, employeeCode: string, fullName: string, extra: {
  tax_code: string | null
  gender: string | null
  hired_date: string
  employment_type: string
  department: string | null
}, values: Scope): PayrollSummaryRow {
  return {
    employee_id: employeeId,
    employee_code: employeeCode,
    full_name: fullName,
    tax_code: extra.tax_code,
    gender: extra.gender,
    hired_date: extra.hired_date,
    employment_type_label: EMPLOYMENT_TYPE_LABEL[extra.employment_type] ?? extra.employment_type,
    department: extra.department,
    luong_thoa_thuan: num(values.TONG_MUC_LUONG),
    luong_chinh: num(values.LUONG_CHINH),
    pc_com: num(values.PC_COM),
    pc_dong_phuc: num(values.PC_DONG_PHUC),
    pc_dien_thoai: num(values.PC_DIEN_THOAI),
    pc_di_lai: num(values.PC_DI_LAI),
    luong_cong_viec: num(values.LUONG_CONG_VIEC),
    pc_trach_nhiem: num(values.PC_TRACH_NHIEM),
    pc_nha_o: num(values.PC_NHA_O),
    ngay_cong: num(values.NGAY_CONG),
    luong_cong: num(values.LUONG_CONG),
    luong_che_do: num(values.LUONG_CHE_DO),
    gio_lam_them: num(values.GIO_LAM_THEM),
    luong_lam_them: num(values.LUONG_LAM_THEM),
    hoa_hong: num(values.HOA_HONG),
    tong_luong: num(values.TONG_LUONG),
    bh_dn: num(values.BH_DN),
    bh_nld: num(values.BH_NLD),
    tam_ung: num(values.TAM_UNG),
    tru_khac: num(values.TRU_KHAC),
    cach_tinh_thue: null,
    giam_tru: num(values.GIAM_TRU_GC),
    tn_chiu_thue: num(values.TN_CHIU_THUE),
    tn_tinh_thue: num(values.TN_TINH_THUE),
    thue_tncn: num(values.THUE_TNCN),
    thuc_nhan: num(values.THUC_NHAN)
  }
}

function sumTotals(rows: PayrollSummaryRow[]): PayrollSummaryTotals {
  const totals: PayrollSummaryTotals = {
    luong_thoa_thuan: 0,
    luong_chinh: 0,
    pc_com: 0,
    pc_dong_phuc: 0,
    pc_dien_thoai: 0,
    pc_di_lai: 0,
    luong_cong_viec: 0,
    pc_trach_nhiem: 0,
    pc_nha_o: 0,
    luong_cong: 0,
    luong_che_do: 0,
    luong_lam_them: 0,
    hoa_hong: 0,
    tong_luong: 0,
    bh_dn: 0,
    bh_nld: 0,
    tam_ung: 0,
    tru_khac: 0,
    giam_tru: 0,
    tn_chiu_thue: 0,
    tn_tinh_thue: 0,
    thue_tncn: 0,
    thuc_nhan: 0
  }
  for (const r of rows) {
    totals.luong_thoa_thuan += r.luong_thoa_thuan
    totals.luong_chinh += r.luong_chinh
    totals.pc_com += r.pc_com
    totals.pc_dong_phuc += r.pc_dong_phuc
    totals.pc_dien_thoai += r.pc_dien_thoai
    totals.pc_di_lai += r.pc_di_lai
    totals.luong_cong_viec += r.luong_cong_viec
    totals.pc_trach_nhiem += r.pc_trach_nhiem
    totals.pc_nha_o += r.pc_nha_o
    totals.luong_cong += r.luong_cong
    totals.luong_che_do += r.luong_che_do
    totals.luong_lam_them += r.luong_lam_them
    totals.hoa_hong += r.hoa_hong
    totals.tong_luong += r.tong_luong
    totals.bh_dn += r.bh_dn
    totals.bh_nld += r.bh_nld
    totals.tam_ung += r.tam_ung
    totals.tru_khac += r.tru_khac
    totals.giam_tru += r.giam_tru
    totals.tn_chiu_thue += r.tn_chiu_thue
    totals.tn_tinh_thue += r.tn_tinh_thue
    totals.thue_tncn += r.thue_tncn
    totals.thuc_nhan += r.thuc_nhan
  }
  return totals
}

/** Lap bang luong tong hop theo dung bo cuc sheet BANG_LUONG cua file Excel goc, dung
 * cho ca man hinh xem truoc trong app va xuat Excel/in. Chi doc tu ky da khoa. */
export async function buildPayrollSummarySheet(db: AppDb, year: number, month: number): Promise<PayrollSummarySheet> {
  const company = await getCompanySettings(db)
  const period = await db
    .select()
    .from(payrollPeriods)
    .where(and(eq(payrollPeriods.year, year), eq(payrollPeriods.month, month)))
    .get()

  const signature = {
    noiKy: company?.noi_ky ?? '',
    nguoiLap: company?.nguoi_tinh_luong ?? '',
    phongHcns: company?.nhan_su ?? '',
    ketoanTruong: company?.ke_toan_truong ?? '',
    tongGiamDoc: company?.nguoi_dai_dien_ten ?? '',
    tongGiamDocChucVu: company?.nguoi_dai_dien_chuc_vu ?? ''
  }

  if (!period || period.status !== 'LOCKED') {
    return {
      year,
      month,
      isLocked: false,
      companyName: company?.ten_don_vi ?? '',
      rows: [],
      totals: sumTotals([]),
      signature
    }
  }

  const items = await db
    .select({
      employee_id: payrollItems.employee_id,
      snapshot_json: payrollItems.snapshot_json,
      cach_tinh_thue: payrollItems.cach_tinh_thue,
      employee_code: employees.employee_code,
      full_name: employees.full_name,
      tax_code: employees.tax_code,
      gender: employees.gender,
      hired_date: employees.hired_date,
      employment_type: employees.employment_type,
      department: employees.department
    })
    .from(payrollItems)
    .innerJoin(employees, eq(payrollItems.employee_id, employees.id))
    .where(eq(payrollItems.period_id, period.id))
    .all()

  const rows = items
    .sort((a, b) => a.employee_code.localeCompare(b.employee_code))
    .map((item) => {
      const values = JSON.parse(item.snapshot_json) as Scope
      const row = buildRow(
        item.employee_id,
        item.employee_code,
        item.full_name,
        {
          tax_code: item.tax_code,
          gender: item.gender,
          hired_date: item.hired_date,
          employment_type: item.employment_type,
          department: item.department
        },
        values
      )
      row.cach_tinh_thue = item.cach_tinh_thue
      return row
    })

  return {
    year,
    month,
    isLocked: true,
    companyName: company?.ten_don_vi ?? '',
    rows,
    totals: sumTotals(rows),
    signature
  }
}
