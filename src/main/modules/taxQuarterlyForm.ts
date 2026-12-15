import type { QuarterlyIndicators } from './taxQuarterlyService'

export interface IndicatorRowDef {
  code: string
  label: string
  unit: 'người' | 'đồng'
  field: keyof QuarterlyIndicators
  editable: boolean // true = cho nhap tay (nen vang, muc 4.3), false = tinh tu dong (nen xam)
}

/**
 * Dinh nghia hien thi cac chi tieu [15]-[45] mau 05/KK-TNCN theo Thong tu 89/2026/TT-BTC
 * (muc 4.3 dac ta thue TNCN), dung chung cho man hinh va xuat Excel. Khi lam them mau TT80
 * se tach thanh file cau hinh JSON rieng (muc 4.4), gio chi co 1 mau nen de truc tiep o day.
 */
export const TT89_INDICATOR_ROWS: IndicatorRowDef[] = [
  { code: '[15]', label: 'Tổng số người lao động', unit: 'người', field: 'i15_tong_so_nld', editable: false },
  { code: '[16]', label: 'Trong đó: cá nhân cư trú có HĐLĐ', unit: 'người', field: 'i16_cu_tru_co_hdld', editable: false },
  { code: '[17]', label: 'Tổng số cá nhân đã khấu trừ thuế', unit: 'người', field: 'i17_tong_da_khau_tru', editable: false },
  { code: '[18]', label: 'Trong đó: cá nhân cư trú', unit: 'người', field: 'i18_cu_tru', editable: false },
  { code: '[19]', label: 'Cá nhân không cư trú', unit: 'người', field: 'i19_khong_cu_tru', editable: false },
  { code: '[20]', label: 'Tổng thu nhập chịu thuế trả cho cá nhân', unit: 'đồng', field: 'i20_tong_tnct', editable: false },
  { code: '[21]', label: 'Trong đó: cá nhân cư trú', unit: 'đồng', field: 'i21_tnct_cu_tru', editable: false },
  { code: '[22]', label: 'Cá nhân không cư trú', unit: 'đồng', field: 'i22_tnct_khong_cu_tru', editable: false },
  {
    code: '[23]',
    label: 'Trong đó: TNCT từ phí mua bảo hiểm nhân thọ, bảo hiểm không bắt buộc của DN bảo hiểm nước ngoài',
    unit: 'đồng',
    field: 'i23_tnct_phi_bh',
    editable: true
  },
  { code: '[24]', label: 'Tổng thu nhập được miễn', unit: 'đồng', field: 'i24_tong_mien', editable: false },
  { code: '[25]', label: 'Trong đó: miễn theo hợp đồng dầu khí', unit: 'đồng', field: 'i25_mien_dau_khi', editable: true },
  { code: '[26]', label: 'Miễn theo nhiệm vụ khoa học công nghệ', unit: 'đồng', field: 'i26_mien_khoa_hoc_cn', editable: true },
  {
    code: '[27]',
    label: 'Miễn theo chuyên gia hỗ trợ khởi nghiệp sáng tạo',
    unit: 'đồng',
    field: 'i27_mien_chuyen_gia_khoi_nghiep',
    editable: true
  },
  { code: '[28]', label: 'Thu nhập được miễn khác', unit: 'đồng', field: 'i28_mien_khac', editable: true },
  { code: '[29]', label: 'Tổng TNCT thuộc diện khấu trừ', unit: 'đồng', field: 'i29_tong_tnct_khau_tru', editable: false },
  { code: '[30]', label: 'Trong đó: cá nhân cư trú', unit: 'đồng', field: 'i30_tnct_khau_tru_cu_tru', editable: false },
  { code: '[31]', label: 'Cá nhân không cư trú', unit: 'đồng', field: 'i31_tnct_khau_tru_khong_cu_tru', editable: false },
  { code: '[32]', label: 'Thu nhập tính thuế', unit: 'đồng', field: 'i32_tntt', editable: false },
  { code: '[33]', label: 'Trong đó: cá nhân cư trú', unit: 'đồng', field: 'i33_tntt_cu_tru', editable: false },
  { code: '[34]', label: 'Cá nhân không cư trú', unit: 'đồng', field: 'i34_tntt_khong_cu_tru', editable: false },
  { code: '[35]', label: 'Số thuế TNCN phải khấu trừ trong kỳ', unit: 'đồng', field: 'i35_thue_phai_khau_tru', editable: false },
  { code: '[36]', label: 'Số thuế được miễn trong kỳ', unit: 'đồng', field: 'i36_tong_mien_thue', editable: false },
  {
    code: '[37]',
    label: 'Miễn thuế cho nhân lực công nghiệp số, công nghệ cao, R&D (mức được miễn tối đa)',
    unit: 'đồng',
    field: 'i37_mien_thue_nhan_luc_so',
    editable: true
  },
  {
    code: '[38]',
    label: 'Số thuế thực tế được miễn tương ứng [37]',
    unit: 'đồng',
    field: 'i38_mien_thue_nhan_luc_so_thuc_te',
    editable: true
  },
  { code: '[39]', label: 'Miễn thuế khác (mức được miễn tối đa)', unit: 'đồng', field: 'i39_mien_thue_khac_1', editable: true },
  {
    code: '[40]',
    label: 'Số thuế thực tế được miễn tương ứng [39]',
    unit: 'đồng',
    field: 'i40_mien_thue_khac_1_thuc_te',
    editable: true
  },
  { code: '[41]', label: 'Miễn thuế khác', unit: 'đồng', field: 'i41_mien_thue_khac_2', editable: true },
  { code: '[42]', label: 'Tổng số thuế TNCN đã khấu trừ', unit: 'đồng', field: 'i42_tong_da_khau_tru_thue', editable: false },
  { code: '[43]', label: 'Trong đó: cá nhân cư trú', unit: 'đồng', field: 'i43_da_khau_tru_cu_tru', editable: false },
  { code: '[44]', label: 'Cá nhân không cư trú', unit: 'đồng', field: 'i44_da_khau_tru_khong_cu_tru', editable: false },
  {
    code: '[45]',
    label: 'Trong đó: thuế đã khấu trừ trên phí bảo hiểm ở [23]',
    unit: 'đồng',
    field: 'i45_da_khau_tru_phi_bh',
    editable: true
  }
]
