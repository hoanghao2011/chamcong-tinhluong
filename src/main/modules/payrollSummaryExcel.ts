import ExcelJS from 'exceljs'
import type { PayrollSummarySheet } from './payrollSummarySheet'

function formatVnd(n: number): string {
  return n.toLocaleString('vi-VN')
}

/** Xuat bang luong tong hop ra Excel theo dung bo cuc sheet BANG_LUONG cua file goc:
 * tieu de, bang chi tiet tung nhan vien, dong TONG, dong noi/ngay ky, dong ky ten 4 cot. */
export async function exportPayrollSummaryToExcel(data: PayrollSummarySheet, filePath: string): Promise<void> {
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('Bang luong')

  const headers = [
    'STT',
    'Mã NV',
    'MST',
    'Họ tên',
    'Giới tính',
    'Ngày vào',
    'Hình thức',
    'Bộ phận',
    'Lương thỏa thuận',
    'Lương chính',
    'PC cơm',
    'PC đồng phục',
    'PC điện thoại',
    'PC đi lại',
    'Lương công việc',
    'PC trách nhiệm/khác',
    'PC nhà ở',
    'Số ngày công',
    'Lương công',
    'Lương chế độ',
    'Giờ làm thêm',
    'Lương làm thêm',
    'Hoa hồng',
    'Tổng lương',
    'BHXH/BHYT/BHTN (Cty)',
    'BHXH/BHYT/BHTN (NLĐ)',
    'Tạm ứng',
    'Trừ khác',
    'Cách tính thuế',
    'Giảm trừ',
    'TN chịu thuế',
    'TN tính thuế',
    'Thuế TNCN',
    'Thực nhận',
    'Ký tên'
  ]
  sheet.columns = headers.map((h) => ({ width: Math.max(10, Math.min(22, h.length + 4)) }))

  sheet.mergeCells(1, 1, 1, headers.length)
  sheet.getCell(1, 1).value = data.companyName
  sheet.getCell(1, 1).font = { bold: true }

  sheet.mergeCells(2, 1, 2, headers.length)
  sheet.getCell(2, 1).value = `BẢNG LƯƠNG THÁNG ${String(data.month).padStart(2, '0')} NĂM ${data.year}`
  sheet.getCell(2, 1).font = { bold: true, size: 14 }
  sheet.getCell(2, 1).alignment = { horizontal: 'center' }

  sheet.addRow([])
  const headerRow = sheet.addRow(headers)
  headerRow.font = { bold: true }

  data.rows.forEach((r, i) => {
    sheet.addRow([
      i + 1,
      r.employee_code,
      r.tax_code ?? '',
      r.full_name,
      r.gender ?? '',
      r.hired_date,
      r.employment_type_label,
      r.department ?? '',
      formatVnd(r.luong_thoa_thuan),
      formatVnd(r.luong_chinh),
      formatVnd(r.pc_com),
      formatVnd(r.pc_dong_phuc),
      formatVnd(r.pc_dien_thoai),
      formatVnd(r.pc_di_lai),
      formatVnd(r.luong_cong_viec),
      formatVnd(r.pc_trach_nhiem),
      formatVnd(r.pc_nha_o),
      r.ngay_cong,
      formatVnd(r.luong_cong),
      formatVnd(r.luong_che_do),
      r.gio_lam_them,
      formatVnd(r.luong_lam_them),
      formatVnd(r.hoa_hong),
      formatVnd(r.tong_luong),
      formatVnd(r.bh_dn),
      formatVnd(r.bh_nld),
      formatVnd(r.tam_ung),
      formatVnd(r.tru_khac),
      r.cach_tinh_thue ?? '',
      formatVnd(r.giam_tru),
      formatVnd(r.tn_chiu_thue),
      formatVnd(r.tn_tinh_thue),
      formatVnd(r.thue_tncn),
      formatVnd(r.thuc_nhan),
      ''
    ])
  })

  const t = data.totals
  const totalRow = sheet.addRow([
    '',
    'TỔNG',
    '',
    '',
    '',
    '',
    '',
    '',
    formatVnd(t.luong_thoa_thuan),
    formatVnd(t.luong_chinh),
    formatVnd(t.pc_com),
    formatVnd(t.pc_dong_phuc),
    formatVnd(t.pc_dien_thoai),
    formatVnd(t.pc_di_lai),
    formatVnd(t.luong_cong_viec),
    formatVnd(t.pc_trach_nhiem),
    formatVnd(t.pc_nha_o),
    '',
    formatVnd(t.luong_cong),
    formatVnd(t.luong_che_do),
    '',
    formatVnd(t.luong_lam_them),
    formatVnd(t.hoa_hong),
    formatVnd(t.tong_luong),
    formatVnd(t.bh_dn),
    formatVnd(t.bh_nld),
    formatVnd(t.tam_ung),
    formatVnd(t.tru_khac),
    '',
    formatVnd(t.giam_tru),
    formatVnd(t.tn_chiu_thue),
    formatVnd(t.tn_tinh_thue),
    formatVnd(t.thue_tncn),
    formatVnd(t.thuc_nhan),
    ''
  ])
  totalRow.font = { bold: true }

  sheet.addRow([])
  const today = new Date()
  const dateRow = sheet.addRow([
    '',
    '',
    '',
    '',
    `${data.signature.noiKy}, ngày ${today.getDate()} tháng ${today.getMonth() + 1} năm ${today.getFullYear()}`
  ])
  dateRow.getCell(5).alignment = { horizontal: 'right' }

  sheet.addRow([])
  sheet.addRow(['NGƯỜI LẬP', '', '', '', '', '', 'PHÒNG HCNS', '', '', '', '', '', '', '', '', '', '', '', '', '', 'KẾ TOÁN TRƯỞNG', '', '', '', '', '', 'CT.HĐQT. TỔNG GĐ']).font = {
    bold: true
  }
  sheet.addRow(['(Ký, ghi rõ họ tên)', '', '', '', '', '', '(Ký, ghi rõ họ tên)', '', '', '', '', '', '', '', '', '', '', '', '', '', '(Ký, ghi rõ họ tên)', '', '', '', '', '', '(Ký, ghi rõ họ tên)'])
  sheet.addRow([])
  sheet.addRow(['', '', '', '', '', '', data.signature.phongHcns, '', '', '', '', '', '', '', '', '', '', '', '', '', data.signature.ketoanTruong, '', '', '', '', '', data.signature.tongGiamDoc])

  await workbook.xlsx.writeFile(filePath)
}
