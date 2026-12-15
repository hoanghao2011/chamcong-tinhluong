import ExcelJS from 'exceljs'
import type { AppDb } from '../db/client'
import { getCompanySettings } from './companyService'
import { TT89_INDICATOR_ROWS } from './taxQuarterlyForm'
import type { QuarterlyTaxResult } from './taxQuarterlyService'

function formatVnd(n: number): string {
  return n.toLocaleString('vi-VN')
}

/** Xuat to khai 05/KK-TNCN theo quy ra Excel (mau TT89, muc 4.1 "Xuat Excel"). */
export async function exportQuarterlyTaxToExcel(db: AppDb, result: QuarterlyTaxResult, filePath: string): Promise<void> {
  const company = await getCompanySettings(db)
  const workbook = new ExcelJS.Workbook()

  const sheet = workbook.addWorksheet('To khai')
  sheet.columns = [{ width: 8 }, { width: 55 }, { width: 10 }, { width: 20 }]

  sheet.addRow(['', 'TỜ KHAI THUẾ THU NHẬP CÁ NHÂN (05/KK-TNCN)']).font = { bold: true, size: 14 }
  sheet.addRow(['', `Mẫu áp dụng: ${result.formCode === 'TT89' ? 'Thông tư 89/2026/TT-BTC' : 'Thông tư 80/2021/TT-BTC'}`])
  sheet.addRow(['', `Kỳ tính thuế: Quý ${result.quarter} năm ${result.year}`])
  sheet.addRow([])
  sheet.addRow(['', 'Tên người nộp thuế', '', company?.ten_don_vi ?? ''])
  sheet.addRow(['', 'Mã số thuế', '', company?.mst ?? ''])
  sheet.addRow(['', 'Địa chỉ', '', company?.dia_chi ?? ''])
  sheet.addRow(['', 'Điện thoại', '', company?.dien_thoai ?? ''])
  sheet.addRow([])
  sheet.addRow(['Chỉ tiêu', 'Nội dung', 'Đơn vị', 'Giá trị']).font = { bold: true }

  const indicators = result.indicators as unknown as Record<string, number>
  for (const row of TT89_INDICATOR_ROWS) {
    const value = indicators[row.field]
    sheet.addRow([row.code, row.label, row.unit, row.unit === 'người' ? value : formatVnd(value)])
  }

  if (result.warnings.length > 0) {
    sheet.addRow([])
    sheet.addRow(['', 'CẢNH BÁO CẦN KIỂM TRA']).font = { bold: true, color: { argb: 'FFCC0000' } }
    for (const w of result.warnings) {
      sheet.addRow(['', w.message])
    }
  }

  const detailSheet = workbook.addWorksheet('Chi tiet theo NV')
  detailSheet.columns = [
    { width: 10 },
    { width: 22 },
    { width: 14 },
    { width: 8 },
    { width: 14 },
    { width: 16 },
    { width: 16 },
    { width: 14 },
    { width: 14 },
    { width: 16 },
    { width: 16 }
  ]
  detailSheet.addRow([
    'Mã NV',
    'Họ tên',
    'MST',
    'Cư trú',
    'Loại HĐ',
    'Cách tính thuế',
    'Tổng thu nhập',
    'Không tính TNCT',
    'TNCT',
    'BH NLĐ',
    'Giảm trừ',
    'TNTT',
    'Thuế đã khấu trừ'
  ]).font = { bold: true }

  for (const d of result.details) {
    detailSheet.addRow([
      d.employee_code,
      d.full_name,
      d.tax_code ?? '',
      d.cu_tru ? 'Có' : 'Không',
      d.loai_hd ?? '',
      d.cach_tinh_thue ?? '',
      formatVnd(d.tong_thu_nhap),
      formatVnd(d.khoan_khong_tinh_tnct),
      formatVnd(d.tnct),
      formatVnd(d.bh_nld),
      formatVnd(d.giam_tru),
      formatVnd(d.tntt),
      formatVnd(d.thue_da_khau_tru)
    ])
  }

  const tong = result.details.reduce(
    (acc, d) => ({
      tong_thu_nhap: acc.tong_thu_nhap + d.tong_thu_nhap,
      khoan_khong_tinh_tnct: acc.khoan_khong_tinh_tnct + d.khoan_khong_tinh_tnct,
      tnct: acc.tnct + d.tnct,
      bh_nld: acc.bh_nld + d.bh_nld,
      giam_tru: acc.giam_tru + d.giam_tru,
      tntt: acc.tntt + d.tntt,
      thue_da_khau_tru: acc.thue_da_khau_tru + d.thue_da_khau_tru
    }),
    { tong_thu_nhap: 0, khoan_khong_tinh_tnct: 0, tnct: 0, bh_nld: 0, giam_tru: 0, tntt: 0, thue_da_khau_tru: 0 }
  )
  detailSheet.addRow([
    '',
    'CỘNG',
    '',
    '',
    '',
    '',
    formatVnd(tong.tong_thu_nhap),
    formatVnd(tong.khoan_khong_tinh_tnct),
    formatVnd(tong.tnct),
    formatVnd(tong.bh_nld),
    formatVnd(tong.giam_tru),
    formatVnd(tong.tntt),
    formatVnd(tong.thue_da_khau_tru)
  ]).font = { bold: true }

  await workbook.xlsx.writeFile(filePath)
}
