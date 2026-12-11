export interface TaxBracket {
  bac: number
  muc_tran: number | null // null = bac cao nhat, khong gioi han
  thue_suat: number // phan tram, vd 5 nghia la 5%
  tru_nhanh: number
}

/**
 * Tinh thue TNCN luy tien tung phan theo cong thuc rut gon "tru nhanh":
 * Thue = TN_tinh_thue * thue_suat_cua_bac - tru_nhanh_cua_bac
 * (tru_nhanh la so da duoc tinh san sao cho ra dung ket qua luy tien tung phan).
 *
 * Bac duoc sap xep tang dan theo muc_tran; chon bac dau tien co muc_tran >= thu nhap,
 * hoac bac cuoi cung (muc_tran = null) neu vuot tat ca cac muc.
 */
export function calculateProgressiveTax(taxableIncome: number, brackets: TaxBracket[]): number {
  if (taxableIncome <= 0) return 0

  const sorted = [...brackets].sort((a, b) => a.bac - b.bac)
  const bracket =
    sorted.find((b) => b.muc_tran !== null && taxableIncome <= b.muc_tran) ??
    sorted[sorted.length - 1]

  if (!bracket) return 0

  const tax = Math.round((taxableIncome * bracket.thue_suat) / 100 - bracket.tru_nhanh)
  return Math.max(0, tax)
}
