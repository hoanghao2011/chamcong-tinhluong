import type { AppDb } from '../db/client'
import { getContractById } from './contractService'
import { getEmployeeById } from './employeeService'
import { getCompanySettings } from './companyService'
import { listAllowanceTypes } from './allowanceTypeService'
import { getCurrentEmployeeAllowances } from './employeeAllowanceService'
import { soTienBangChu } from './numberToWords'

const GENDER_XUNG_HO: Record<string, string> = { NAM: 'Ông', NU: 'Bà', KHAC: 'Ông/Bà' }

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '…'
  const [y, m, d] = iso.split('-')
  if (!y || !m || !d) return iso
  return `${d}/${m}/${y}`
}

function formatMoney(n: number): string {
  return n.toLocaleString('vi-VN')
}

export interface ContractAllowanceLine {
  code: string
  name: string
  amount: number
}

export interface ContractDocumentData {
  contractId: string
  contractType: 'OFFICIAL' | 'PROBATION'
  tieuDe: string
  soHopDongDayDu: string
  ngayKy: string
  noiKy: string
  ngayBatDau: string
  ngayKetThuc: string
  thoiHanText: string
  employeeXungHo: string
  employeeFullName: string
  employeeGender: string
  employeeDob: string
  employeePermanentAddress: string
  employeeContactAddress: string
  employeeIdCard: string
  employeeIdCardIssueDate: string
  employeeIdCardIssuePlace: string
  employeePhone: string
  employeeBankAccount: string
  employeeBankName: string
  employeePosition: string
  companyName: string
  companyAddress: string
  companyPhone: string
  companyTaxCode: string
  companyRepXungHo: string
  companyRepName: string
  companyRepPosition: string
  luongChinh: number
  luongChinhChu: string
  phuCap: ContractAllowanceLine[]
  tongThuNhap: number
  isProbation: boolean
  warnings: string[]
}

/** Gom du lieu tron tu hop dong + ho so nhan vien + cai dat cong ty + phu cap hien tai, dung chung cho xem truoc va xuat file. */
export async function buildContractDocumentData(db: AppDb, contractId: string): Promise<ContractDocumentData> {
  const contract = await getContractById(db, contractId)
  if (!contract) throw new Error('Không tìm thấy hợp đồng')

  const employee = await getEmployeeById(db, contract.employee_id)
  if (!employee) throw new Error('Không tìm thấy nhân viên')

  const company = await getCompanySettings(db)
  const allowanceTypes = await listAllowanceTypes(db, true)
  const currentAllowances = await getCurrentEmployeeAllowances(db, employee.id)

  const warnings: string[] = []
  function req(value: string | null | undefined, label: string): string {
    if (!value || !value.trim()) {
      warnings.push(label)
      return '…'
    }
    return value
  }

  const luongChinh = currentAllowances['LUONG_CHINH'] ?? 0
  const phuCap: ContractAllowanceLine[] = allowanceTypes
    .filter((t) => t.code !== 'LUONG_CHINH')
    .map((t) => ({ code: t.code, name: t.name, amount: currentAllowances[t.code] ?? 0 }))
    .filter((l) => l.amount > 0)
  const tongThuNhap = luongChinh + phuCap.reduce((sum, l) => sum + l.amount, 0)

  const isProbation = contract.contract_type === 'PROBATION'
  const thoiHanText = contract.end_date
    ? `xác định thời hạn${contract.duration_months ? ` ${contract.duration_months} tháng` : ''}, từ ngày ${formatDate(contract.start_date)} đến hết ngày ${formatDate(contract.end_date)}`
    : `không xác định thời hạn, từ ngày ${formatDate(contract.start_date)}`

  return {
    contractId: contract.id,
    contractType: contract.contract_type,
    tieuDe: isProbation ? 'HỢP ĐỒNG LAO ĐỘNG THỬ VIỆC' : 'HỢP ĐỒNG LAO ĐỘNG',
    soHopDongDayDu: `${contract.contract_no}/${contract.sign_date.slice(0, 4)}/${isProbation ? 'HĐTV' : 'HĐLĐ'}`,
    ngayKy: formatDate(contract.sign_date),
    noiKy: req(contract.sign_place ?? company?.noi_ky, 'Nơi ký'),
    ngayBatDau: formatDate(contract.start_date),
    ngayKetThuc: contract.end_date ? formatDate(contract.end_date) : '',
    thoiHanText,
    employeeXungHo: GENDER_XUNG_HO[employee.gender ?? ''] ?? 'Ông/Bà',
    employeeFullName: req(employee.full_name, 'Họ tên nhân viên'),
    employeeGender: employee.gender === 'NU' ? 'Nữ' : employee.gender === 'NAM' ? 'Nam' : '…',
    employeeDob: formatDate(employee.dob),
    employeePermanentAddress: req(employee.permanent_address, 'Địa chỉ thường trú'),
    employeeContactAddress: req(employee.contact_address, 'Địa chỉ liên lạc'),
    employeeIdCard: req(employee.id_card_encrypted, 'Số CCCD/CMND'),
    employeeIdCardIssueDate: formatDate(employee.id_card_issue_date),
    employeeIdCardIssuePlace: req(employee.id_card_issue_place, 'Nơi cấp CCCD'),
    employeePhone: req(employee.phone, 'Số điện thoại'),
    employeeBankAccount: employee.bank_account_encrypted ?? '',
    employeeBankName: employee.bank_name ?? '',
    employeePosition: req(employee.position, 'Chức danh'),
    companyName: req(company?.ten_don_vi, 'Tên công ty'),
    companyAddress: req(company?.dia_chi, 'Địa chỉ công ty'),
    companyPhone: company?.dien_thoai ?? '',
    companyTaxCode: company?.mst ?? '',
    companyRepXungHo: company?.nguoi_dai_dien_danh_xung ?? 'Ông',
    companyRepName: req(company?.nguoi_dai_dien_ten, 'Tên người đại diện công ty'),
    companyRepPosition: req(company?.nguoi_dai_dien_chuc_vu, 'Chức vụ người đại diện công ty'),
    luongChinh,
    luongChinhChu: soTienBangChu(luongChinh),
    phuCap,
    tongThuNhap,
    isProbation,
    warnings
  }
}

export { formatMoney }
