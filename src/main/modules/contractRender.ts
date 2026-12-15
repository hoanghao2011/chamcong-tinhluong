import type { ContractDocumentData } from './contractDocument'
import { formatMoney } from './contractDocument'
import type { DocxParagraph } from './simpleDocxBuilder'

/** Danh sach doan van ban cua hop dong, dung chung de xuat Word va xem truoc HTML. */
export function buildContractParagraphs(data: ContractDocumentData): DocxParagraph[] {
  const p: DocxParagraph[] = []
  const add = (text: string, opts: Partial<DocxParagraph> = {}): void => {
    p.push({ text, ...opts })
  }

  add(data.companyName, { bold: true, align: 'center' })
  add('CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM', { bold: true, align: 'center' })
  add('Độc lập - Tự do - Hạnh phúc', { align: 'center' })
  add('---------------------', { align: 'center' })
  add('')
  add(data.tieuDe, { bold: true, align: 'center', sizeHalfPoints: 32 })
  add(`Số: ${data.soHopDongDayDu}`, { align: 'center' })
  add(`${data.noiKy}, ngày ${data.ngayKy}`, { align: 'right' })
  add('')
  add('- Căn cứ theo Bộ Luật Lao Động số 45/2019/QH14 ngày 20/11/2019 của Quốc hội')
  add('- Căn cứ theo Nghị định 145/2020/NĐ-CP ngày 14/12/2020 của Chính phủ.')
  add('- Căn cứ theo Thông tư 10/2020/TT-BLĐTBXH ngày 12/11/2020 của Bộ Lao Động Thương Binh Xã Hội.')
  add('')
  add('BÊN SỬ DỤNG LAO ĐỘNG :', { bold: true })
  add(`Tên công ty: ${data.companyName}`)
  add(`Địa chỉ: ${data.companyAddress}`)
  add(`Điện thoại: ${data.companyPhone}    Mã số thuế: ${data.companyTaxCode}`)
  add(`Đại diện là: ${data.companyRepXungHo} ${data.companyRepName}    Chức vụ: ${data.companyRepPosition}`)
  add('')
  add('BÊN NGƯỜI LAO ĐỘNG :', { bold: true })
  add(`${data.employeeXungHo}: ${data.employeeFullName}    Giới tính: ${data.employeeGender}`)
  add(`Ngày sinh: ${data.employeeDob}`)
  add(`Địa chỉ thường trú: ${data.employeePermanentAddress}`)
  add(`Địa chỉ liên lạc: ${data.employeeContactAddress}`)
  add(
    `Số CMND/CCCD: ${data.employeeIdCard}    Ngày cấp: ${data.employeeIdCardIssueDate}    Nơi cấp: ${data.employeeIdCardIssuePlace}`
  )
  add(`Số điện thoại: ${data.employeePhone}`)
  if (data.employeeBankAccount) add(`Số tài khoản: ${data.employeeBankAccount}    Ngân hàng: ${data.employeeBankName}`)
  add('')
  add('Thỏa thuận ký kết Hợp đồng lao động và cam kết làm đúng những điều khoản sau đây :')
  add('')
  add('Điều 1: Thời hạn và công việc Hợp đồng', { bold: true })
  add(`- Loại hợp đồng: ${data.thoiHanText}.`)
  add('- Địa điểm làm việc: làm việc thường xuyên tại Văn phòng công ty.')
  add(`- Chức danh: ${data.employeePosition}`)
  add('- Công việc phải làm: chi tiết được quy định trong Bản mô tả công việc hoặc Điều khoản giao việc cho từng vị trí.')
  add('')
  add('Điều 2: Chế độ làm việc', { bold: true })
  add('- Thời gian làm việc: 6 ngày/tuần; 8h/ngày (48h/tuần).')
  add('- Sáng từ 7h30 đến 11h30 - chiều từ 13h30 đến 17h30.')
  add('- Ngoài ra có thể phải làm ngoài giờ hoặc ngày nghỉ theo yêu cầu công việc.')
  add('')
  add('Điều 3: Nghĩa vụ và quyền lợi của người lao động', { bold: true })
  add('1. Quyền lợi.', { bold: true })
  add(`- Mức lương chính: ${formatMoney(data.luongChinh)} đồng/tháng (${data.luongChinhChu}).`)
  if (data.phuCap.length > 0) {
    add('- Phụ cấp gồm:')
    for (const line of data.phuCap) {
      add(`  + ${line.name}: ${formatMoney(line.amount)} đồng/tháng.`)
    }
  }
  add(`- Tổng thu nhập: ${formatMoney(data.tongThuNhap)} đồng/tháng.`)
  if (data.isProbation) {
    add('- (Thời gian thử việc hưởng theo tỷ lệ % mức lương theo thỏa thuận.)')
  }
  add('- Hình thức trả lương: Thanh toán bằng Tiền mặt hoặc Chuyển khoản.')
  add('- Được trả lương mỗi tháng 1 lần vào cuối tháng (chậm nhất là ngày 15 của tháng kế tiếp).')
  add('- Bảo hiểm xã hội, bảo hiểm y tế, bảo hiểm thất nghiệp: theo quy định của pháp luật.')
  add('- Thuế Thu nhập cá nhân: mức lương trên đã bao gồm Thuế TNCN. Người lao động tự nộp Thuế TNCN theo quy định.')
  add('2. Nghĩa vụ.', { bold: true })
  add('- Hoàn thành những công việc đã cam kết trong hợp đồng lao động.')
  add('- Chấp hành lệnh điều hành sản xuất - kinh doanh, nội quy, kỷ luật lao động, an toàn lao động.')
  add('- Cam kết bảo mật thông tin kinh doanh của công ty.')
  add('')
  add('Điều 4: Nghĩa vụ và quyền hạn của người sử dụng lao động', { bold: true })
  add('- Bảo đảm việc làm và thực hiện đầy đủ những điều đã cam kết trong hợp đồng lao động.')
  add('- Thanh toán đầy đủ, đúng thời hạn các chế độ và quyền lợi cho người lao động theo hợp đồng.')
  add('')
  add('Điều 5: Điều khoản thi hành', { bold: true })
  add(
    '- Hợp đồng lao động được làm thành 02 bản có giá trị ngang nhau, mỗi bên giữ 01 bản và có hiệu lực từ ngày ký.'
  )
  add(`- Hợp đồng này được ký kết vào ngày ${data.ngayKy} và có hiệu lực kể từ ngày ký kết.`)
  add('')
  add('')
  add('NGƯỜI LAO ĐỘNG                                                    NGƯỜI SỬ DỤNG LAO ĐỘNG')
  add('(Ký, ghi rõ họ tên)                                               (Ký và ghi rõ họ tên, đóng dấu)')

  return p
}
