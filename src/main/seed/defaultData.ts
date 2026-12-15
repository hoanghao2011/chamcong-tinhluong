/**
 * Toan bo du lieu mac dinh nap qua seed (muc 8.2, 7.4, 8.4, 9, 14 cua dac ta).
 * Tach rieng file nay (thuan data, khong dung Database) de de test va de doi
 * khi luat thay doi ma khong dung vao logic seed.
 */

export const DEFAULT_EFFECTIVE_FROM = '2026-01-01'

export const DEFAULT_PARAMETERS: Array<{ code: string; value: string; unit?: string; ghi_chu?: string }> = [
  { code: 'CONG_CHUAN', value: '26', unit: 'ngày', ghi_chu: 'Ngày công chuẩn/tháng' },
  { code: 'TL_THU_VIEC', value: '85', unit: '%', ghi_chu: '% lương thử việc' },
  { code: 'NGAY_THU_VIEC', value: '30', unit: 'ngày', ghi_chu: 'Số ngày thử việc khi hình thức "Tự động"' },
  { code: 'HS_LAM_THEM', value: '150', unit: '%', ghi_chu: '% lương làm thêm giờ' },
  { code: 'GIO_CHUAN', value: '8', unit: 'giờ', ghi_chu: 'Giờ làm chuẩn/ngày' },
  { code: 'NGHI_TRUA', value: '2', unit: 'giờ', ghi_chu: 'Giờ nghỉ trưa' },
  { code: 'BHXH_DN_TL', value: '17.5', unit: '%', ghi_chu: '% BHXH công ty đóng' },
  { code: 'BHYT_DN_TL', value: '3', unit: '%', ghi_chu: '% BHYT công ty đóng' },
  { code: 'BHTN_DN_TL', value: '1', unit: '%', ghi_chu: '% BHTN công ty đóng' },
  { code: 'BHXH_NLD_TL', value: '8', unit: '%', ghi_chu: '% BHXH người lao động đóng' },
  { code: 'BHYT_NLD_TL', value: '1.5', unit: '%', ghi_chu: '% BHYT người lao động đóng' },
  { code: 'BHTN_NLD_TL', value: '1', unit: '%', ghi_chu: '% BHTN người lao động đóng' },
  { code: 'GT_BAN_THAN', value: '15500000', unit: 'đồng', ghi_chu: 'Giảm trừ bản thân/tháng' },
  { code: 'GT_NPT', value: '6200000', unit: 'đồng', ghi_chu: 'Giảm trừ mỗi người phụ thuộc' },
  { code: 'TV_THUE', value: '10', unit: '%', ghi_chu: '% khấu trừ thuế NV thử việc/HĐ dưới 3 tháng' },
  { code: 'TV_THUE_MIN', value: '5000000', unit: 'đồng', ghi_chu: 'Mức thu nhập/lần chi trả bắt đầu khấu trừ 10%' },
  { code: 'THUE_KHONG_CU_TRU_TL', value: '20', unit: '%', ghi_chu: '% thuế TNCN cá nhân không cư trú (không giảm trừ)' },
  { code: 'BUOC_LAM_TRON_OT', value: '0.5', unit: 'giờ', ghi_chu: 'Bước làm tròn xuống giờ làm thêm' },
  { code: 'NGUONG_CONG_8', value: '75', unit: '%', ghi_chu: 'Ngưỡng % giờ chuẩn để tính công "8"' },
  { code: 'NGUONG_CONG_K12', value: '37.5', unit: '%', ghi_chu: 'Ngưỡng % giờ chuẩn để tính công "K1/2"' },
  { code: 'TRAN_PC_COM', value: '1200000', unit: 'đồng', ghi_chu: 'Mức trần phụ cấp cơm khi tự động chia lương' },
  {
    code: 'TRAN_PC_DONG_PHUC',
    value: '400000',
    unit: 'đồng',
    ghi_chu: 'Mức trần phụ cấp đồng phục khi tự động chia lương'
  },
  {
    code: 'TRAN_PC_DIEN_THOAI',
    value: '300000',
    unit: 'đồng',
    ghi_chu: 'Mức trần phụ cấp điện thoại khi tự động chia lương'
  },
  {
    code: 'TRAN_PC_DI_LAI',
    value: '900000',
    unit: 'đồng',
    ghi_chu: 'Mức trần phụ cấp đi lại khi tự động chia lương'
  },
  {
    code: 'TRAN_PC_LUONG_CONG_VIEC',
    value: '15000000',
    unit: 'đồng',
    ghi_chu: 'Mức trần lương công việc khi tự động chia lương'
  },
  {
    code: 'TRAN_PC_TRACH_NHIEM',
    value: '10000000',
    unit: 'đồng',
    ghi_chu: 'Mức trần phụ cấp trách nhiệm khi tự động chia lương'
  }
]

/** Bieu thue luy tien mac dinh (5 bac/thang). tru_nhanh da duoc tinh de dam bao luy tien tung phan dung. */
export const DEFAULT_TAX_BRACKETS: Array<{
  bac: number
  muc_tran: number | null
  thue_suat: string
  tru_nhanh: number
}> = [
  { bac: 1, muc_tran: 10_000_000, thue_suat: '5', tru_nhanh: 0 },
  { bac: 2, muc_tran: 30_000_000, thue_suat: '10', tru_nhanh: 500_000 },
  { bac: 3, muc_tran: 60_000_000, thue_suat: '20', tru_nhanh: 3_500_000 },
  { bac: 4, muc_tran: 100_000_000, thue_suat: '30', tru_nhanh: 9_500_000 },
  { bac: 5, muc_tran: null, thue_suat: '35', tru_nhanh: 14_500_000 }
]

export const DEFAULT_ALLOWANCE_TYPES: Array<{
  code: string
  name: string
  include_in_total_salary: boolean
  is_tax_exempt: boolean
  sort_order: number
}> = [
  { code: 'LUONG_CHINH', name: 'Lương chính', include_in_total_salary: true, is_tax_exempt: false, sort_order: 1 },
  { code: 'PC_COM', name: 'Phụ cấp cơm', include_in_total_salary: true, is_tax_exempt: true, sort_order: 2 },
  { code: 'PC_DONG_PHUC', name: 'Phụ cấp đồng phục', include_in_total_salary: true, is_tax_exempt: true, sort_order: 3 },
  { code: 'PC_DIEN_THOAI', name: 'Phụ cấp điện thoại', include_in_total_salary: true, is_tax_exempt: true, sort_order: 4 },
  { code: 'PC_DI_LAI', name: 'Phụ cấp đi lại', include_in_total_salary: true, is_tax_exempt: true, sort_order: 5 },
  {
    code: 'LUONG_CONG_VIEC',
    name: 'Lương công việc',
    include_in_total_salary: true,
    is_tax_exempt: false,
    sort_order: 6
  },
  {
    code: 'PC_TRACH_NHIEM',
    name: 'Phụ cấp trách nhiệm/khác',
    include_in_total_salary: true,
    is_tax_exempt: false,
    sort_order: 7
  },
  { code: 'PC_NHA_O', name: 'Phụ cấp nhà ở', include_in_total_salary: true, is_tax_exempt: false, sort_order: 8 }
]

/** Ky hieu cham cong mac dinh (muc 7.4). He so luu dang text de giu chinh xac so thap phan (0.5). */
export const DEFAULT_ATTENDANCE_CODES: Array<{
  code: string
  meaning: string
  cong_coeff: string
  phep_coeff: string
  che_do_coeff: string
  sort_order: number
}> = [
  { code: '8', meaning: '1 ngày công', cong_coeff: '1', phep_coeff: '0', che_do_coeff: '0', sort_order: 1 },
  { code: '2C', meaning: 'Đi làm 2 ca', cong_coeff: '2', phep_coeff: '0', che_do_coeff: '0', sort_order: 2 },
  { code: '3C', meaning: 'Đi làm 3 ca', cong_coeff: '3', phep_coeff: '0', che_do_coeff: '0', sort_order: 3 },
  { code: 'K1/2', meaning: 'Đi làm 0,5 ca', cong_coeff: '0.5', phep_coeff: '0', che_do_coeff: '0', sort_order: 4 },
  { code: 'PN', meaning: '1 ngày phép năm', cong_coeff: '0', phep_coeff: '1', che_do_coeff: '0', sort_order: 5 },
  { code: 'PN1/2', meaning: 'Nửa phép + nửa công', cong_coeff: '0.5', phep_coeff: '0.5', che_do_coeff: '0', sort_order: 6 },
  { code: 'PK1/2', meaning: 'Phép nửa ngày', cong_coeff: '0', phep_coeff: '0.5', che_do_coeff: '0', sort_order: 7 },
  { code: 'KL', meaning: 'Nghỉ không lương', cong_coeff: '0', phep_coeff: '0', che_do_coeff: '0', sort_order: 8 },
  { code: 'TS', meaning: 'Thai sản', cong_coeff: '0', phep_coeff: '0', che_do_coeff: '0', sort_order: 9 },
  { code: 'NB', meaning: 'Nghỉ bù', cong_coeff: '0', phep_coeff: '0', che_do_coeff: '1', sort_order: 10 },
  { code: 'L', meaning: 'Lễ', cong_coeff: '0', phep_coeff: '0', che_do_coeff: '1', sort_order: 11 },
  { code: 'CT', meaning: 'Công tác', cong_coeff: '1', phep_coeff: '0', che_do_coeff: '0', sort_order: 12 },
  { code: 'TH', meaning: 'Tập huấn', cong_coeff: '1', phep_coeff: '0', che_do_coeff: '0', sort_order: 13 },
  { code: 'KS', meaning: 'Khảo sát', cong_coeff: '1', phep_coeff: '0', che_do_coeff: '0', sort_order: 14 },
  { code: 'C1', meaning: 'Ca 1', cong_coeff: '1', phep_coeff: '0', che_do_coeff: '0', sort_order: 15 },
  { code: 'C2', meaning: 'Ca 2', cong_coeff: '1', phep_coeff: '0', che_do_coeff: '0', sort_order: 16 },
  { code: 'C3', meaning: 'Ca 3', cong_coeff: '1', phep_coeff: '0', che_do_coeff: '0', sort_order: 17 },
  { code: '1&2', meaning: 'Làm ca 1 và ca 2', cong_coeff: '2', phep_coeff: '0', che_do_coeff: '0', sort_order: 18 },
  { code: '1&3', meaning: 'Làm ca 1 và ca 3', cong_coeff: '2', phep_coeff: '0', che_do_coeff: '0', sort_order: 19 },
  { code: '2&3', meaning: 'Làm ca 2 và ca 3', cong_coeff: '2', phep_coeff: '0', che_do_coeff: '0', sort_order: 20 }
]

/** Bang moc so thang lam viec -> so ngay phep nam (muc 9). */
export const DEFAULT_LEAVE_RULES: Array<{
  min_months: number
  max_months: number | null
  leave_days: number
  sort_order: number
}> = [
  { min_months: 0, max_months: 2, leave_days: 0, sort_order: 1 }, // < 3 thang = 0
  { min_months: 3, max_months: 12, leave_days: -1, sort_order: 2 }, // -1 = cong thuc dac biet: so_thang - 3
  { min_months: 13, max_months: 59, leave_days: 12, sort_order: 3 },
  { min_months: 60, max_months: 119, leave_days: 13, sort_order: 4 },
  { min_months: 120, max_months: 179, leave_days: 14, sort_order: 5 },
  { min_months: 180, max_months: null, leave_days: 15, sort_order: 6 }
]

/** Cong thuc luong mac dinh (muc 8.4), da sua loi tru giam tru gia canh 2 lan cua file goc. */
export const DEFAULT_PAYROLL_COMPONENTS: Array<{
  code: string
  display_name: string
  formula: string
  group: 'INCOME' | 'DEDUCTION' | 'INTERMEDIATE'
  sort_order: number
  show_in_payroll_table: boolean
  show_in_payslip: boolean
  round_mode: 'NONE' | 'ROUND' | 'ROUNDUP' | 'ROUNDDOWN'
  round_digits: number
}> = [
  {
    code: 'LUONG_NGAY',
    display_name: 'Lương ngày',
    formula: 'TONG_MUC_LUONG / CONG_CHUAN',
    group: 'INTERMEDIATE',
    sort_order: 1,
    show_in_payroll_table: false,
    show_in_payslip: false,
    round_mode: 'NONE',
    round_digits: 0
  },
  {
    code: 'LUONG_CONG',
    display_name: 'Lương công',
    // Ngay le co di lam (NGAY_CONG_LE) duoc huong x4 luong ngay: 1 cong goc da
    // nam trong NGAY_CONG, cong them 3 cong nua cho moi ngay le co di lam.
    formula: 'ROUND(LUONG_NGAY * (NGAY_CONG + NGAY_CONG_LE * 3) * IF(LA_THU_VIEC, TL_THU_VIEC/100, 1))',
    group: 'INCOME',
    sort_order: 2,
    show_in_payroll_table: true,
    show_in_payslip: true,
    round_mode: 'ROUND',
    round_digits: 0
  },
  {
    code: 'LUONG_CHE_DO',
    display_name: 'Lương chế độ',
    formula: 'ROUND(LUONG_NGAY * (NGAY_PHEP + NGAY_CHE_DO))',
    group: 'INCOME',
    sort_order: 3,
    show_in_payroll_table: true,
    show_in_payslip: true,
    round_mode: 'ROUND',
    round_digits: 0
  },
  {
    code: 'LUONG_LAM_THEM',
    display_name: 'Lương làm thêm',
    formula: 'ROUND(GIO_LAM_THEM * LUONG_NGAY / GIO_CHUAN * HS_LAM_THEM/100)',
    group: 'INCOME',
    sort_order: 4,
    show_in_payroll_table: true,
    show_in_payslip: true,
    round_mode: 'ROUND',
    round_digits: 0
  },
  {
    code: 'HOA_HONG',
    display_name: 'Hoa hồng',
    formula: 'ROUND(DOANH_SO * PT_HOA_HONG/100) + HOA_HONG_CO_DINH',
    group: 'INCOME',
    sort_order: 5,
    show_in_payroll_table: true,
    show_in_payslip: true,
    round_mode: 'ROUND',
    round_digits: 0
  },
  {
    code: 'TONG_LUONG',
    display_name: 'Tổng lương',
    formula: 'LUONG_CONG + LUONG_CHE_DO + LUONG_LAM_THEM + HOA_HONG',
    group: 'INCOME',
    sort_order: 6,
    show_in_payroll_table: true,
    show_in_payslip: true,
    round_mode: 'ROUND',
    round_digits: 0
  },
  {
    code: 'BHXH_NLD',
    display_name: 'BHXH (NLĐ)',
    formula: 'IF(THAM_GIA_BH, ROUND(LUONG_CHINH * BHXH_NLD_TL/100), 0)',
    group: 'DEDUCTION',
    sort_order: 7,
    show_in_payroll_table: false,
    show_in_payslip: false,
    round_mode: 'ROUND',
    round_digits: 0
  },
  {
    code: 'BHYT_NLD',
    display_name: 'BHYT (NLĐ)',
    formula: 'IF(THAM_GIA_BH, ROUND(LUONG_CHINH * BHYT_NLD_TL/100), 0)',
    group: 'DEDUCTION',
    sort_order: 8,
    show_in_payroll_table: false,
    show_in_payslip: false,
    round_mode: 'ROUND',
    round_digits: 0
  },
  {
    code: 'BHTN_NLD',
    display_name: 'BHTN (NLĐ)',
    formula: 'IF(THAM_GIA_BH, ROUND(LUONG_CHINH * BHTN_NLD_TL/100), 0)',
    group: 'DEDUCTION',
    sort_order: 9,
    show_in_payroll_table: false,
    show_in_payslip: false,
    round_mode: 'ROUND',
    round_digits: 0
  },
  {
    code: 'BH_NLD',
    display_name: 'Tổng BHXH/BHYT/BHTN (NLĐ)',
    formula: 'BHXH_NLD + BHYT_NLD + BHTN_NLD',
    group: 'DEDUCTION',
    sort_order: 10,
    show_in_payroll_table: true,
    show_in_payslip: true,
    round_mode: 'ROUND',
    round_digits: 0
  },
  {
    code: 'BH_DN',
    display_name: 'Bảo hiểm công ty đóng',
    formula:
      'IF(THAM_GIA_BH, ROUND(LUONG_CHINH*BHXH_DN_TL/100) + ROUND(LUONG_CHINH*BHYT_DN_TL/100) + ROUND(LUONG_CHINH*BHTN_DN_TL/100), 0)',
    group: 'INTERMEDIATE',
    sort_order: 11,
    show_in_payroll_table: true,
    show_in_payslip: false,
    round_mode: 'ROUND',
    round_digits: 0
  },
  {
    code: 'TY_LE_HUONG',
    display_name: 'Tỷ lệ hưởng',
    formula: 'MIN(1, (NGAY_CONG + NGAY_PHEP + NGAY_CHE_DO) / CONG_CHUAN)',
    group: 'INTERMEDIATE',
    sort_order: 12,
    show_in_payroll_table: false,
    show_in_payslip: false,
    round_mode: 'NONE',
    round_digits: 0
  },
  {
    code: 'MIEN_THUE',
    display_name: 'Miễn thuế',
    formula:
      'MIN(TONG_LUONG, ROUND((PC_COM + PC_DONG_PHUC + PC_DIEN_THOAI + PC_DI_LAI) * TY_LE_HUONG) + ROUND(LUONG_LAM_THEM * (HS_LAM_THEM - 100) / HS_LAM_THEM))',
    group: 'INTERMEDIATE',
    sort_order: 13,
    show_in_payroll_table: false,
    show_in_payslip: false,
    round_mode: 'ROUND',
    round_digits: 0
  },
  {
    code: 'TN_CHIU_THUE',
    display_name: 'Thu nhập chịu thuế',
    formula: 'MAX(0, TONG_LUONG - MIEN_THUE)',
    group: 'INTERMEDIATE',
    sort_order: 14,
    show_in_payroll_table: true,
    show_in_payslip: false,
    round_mode: 'ROUND',
    round_digits: 0
  },
  {
    code: 'THUOC_DIEN_KHAU_TRU_10',
    display_name: 'Thuộc diện khấu trừ 10% (thử việc/HĐ dưới 3 tháng)',
    formula: 'IF(OR(LA_THU_VIEC, HD_DUOI_3_THANG), 1, 0)',
    group: 'INTERMEDIATE',
    sort_order: 14,
    show_in_payroll_table: false,
    show_in_payslip: false,
    round_mode: 'NONE',
    round_digits: 0
  },
  {
    code: 'GIAM_TRU_GC',
    display_name: 'Giảm trừ gia cảnh',
    formula: 'IF(OR(THUOC_DIEN_KHAU_TRU_10, NOT(CU_TRU)), 0, GT_BAN_THAN + SO_NPT * GT_NPT)',
    group: 'INTERMEDIATE',
    sort_order: 15,
    show_in_payroll_table: false,
    show_in_payslip: false,
    round_mode: 'NONE',
    round_digits: 0
  },
  {
    code: 'TN_TINH_THUE',
    display_name: 'Thu nhập tính thuế',
    formula: 'IF(THUOC_DIEN_KHAU_TRU_10, TONG_LUONG, MAX(0, TN_CHIU_THUE - BH_NLD - GIAM_TRU_GC))',
    group: 'INTERMEDIATE',
    sort_order: 16,
    show_in_payroll_table: true,
    show_in_payslip: false,
    round_mode: 'ROUND',
    round_digits: 0
  },
  {
    code: 'THUE_TNCN',
    display_name: 'Thuế TNCN',
    formula:
      'IF(CO_CAM_KET_08, 0, IF(THUOC_DIEN_KHAU_TRU_10, IF(TONG_LUONG >= TV_THUE_MIN, ROUND(TONG_LUONG * TV_THUE/100), 0), IF(NOT(CU_TRU), ROUND(TN_TINH_THUE * THUE_KHONG_CU_TRU_TL/100), THUE_LUY_TIEN(TN_TINH_THUE))))',
    group: 'DEDUCTION',
    sort_order: 17,
    show_in_payroll_table: true,
    show_in_payslip: true,
    round_mode: 'ROUND',
    round_digits: 0
  },
  {
    code: 'THUC_NHAN',
    display_name: 'Thực nhận',
    formula: 'TONG_LUONG - BH_NLD - TAM_UNG - TRU_KHAC - THUE_TNCN',
    group: 'INCOME',
    sort_order: 18,
    show_in_payroll_table: true,
    show_in_payslip: true,
    round_mode: 'ROUND',
    round_digits: 0
  }
]

/** Danh sach bien dau vao hop le (muc 8.3), dung de validate cong thuc khong tham chieu bien la. */
export function buildKnownInputNames(allowanceCodes: string[]): Set<string> {
  const base = [
    'NGAY_CONG',
    'NGAY_CONG_LE',
    'NGAY_PHEP',
    'NGAY_CHE_DO',
    'GIO_LAM_THEM',
    'TONG_MUC_LUONG',
    'LA_THU_VIEC',
    'THAM_GIA_BH',
    'SO_NPT',
    'TAM_UNG',
    'TRU_KHAC',
    'DOANH_SO',
    'PT_HOA_HONG',
    'HOA_HONG_CO_DINH',
    'CU_TRU',
    'CO_CAM_KET_08',
    'HD_DUOI_3_THANG'
  ]
  const paramCodes = DEFAULT_PARAMETERS.map((p) => p.code)
  return new Set([...base, ...paramCodes, ...allowanceCodes.map((c) => c.toUpperCase())])
}
