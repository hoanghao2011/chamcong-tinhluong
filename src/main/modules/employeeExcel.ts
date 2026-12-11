import ExcelJS from 'exceljs'
import type { AppDb } from '../db/client'
import { listEmployees, createEmployee, updateEmployee, generateNextEmployeeCode } from './employeeService'
import { eq } from 'drizzle-orm'
import { employees } from '../db/schema'

/**
 * Thu tu cot CO DINH - dong 1 la tieu de tieng Viet, dong 2 tro di la du lieu.
 * Giu dung thu tu nay ca luc export lan import de khop cot <-> truong.
 */
const COLUMNS: Array<{ header: string; key: string }> = [
  { header: 'Mã NV', key: 'employee_code' },
  { header: 'Họ tên', key: 'full_name' },
  { header: 'Giới tính (NAM/NU/KHAC)', key: 'gender' },
  { header: 'Ngày sinh (yyyy-mm-dd)', key: 'dob' },
  { header: 'CCCD/CMND', key: 'id_card_encrypted' },
  { header: 'Ngày cấp CCCD', key: 'id_card_issue_date' },
  { header: 'Nơi cấp CCCD', key: 'id_card_issue_place' },
  { header: 'Địa chỉ thường trú', key: 'permanent_address' },
  { header: 'Địa chỉ liên hệ', key: 'contact_address' },
  { header: 'Điện thoại', key: 'phone' },
  { header: 'Mã số thuế', key: 'tax_code' },
  { header: 'Số sổ BHXH', key: 'social_insurance_no' },
  { header: 'Số tài khoản', key: 'bank_account_encrypted' },
  { header: 'Ngân hàng', key: 'bank_name' },
  { header: 'Chi nhánh', key: 'bank_branch' },
  { header: 'Chức vụ', key: 'position' },
  { header: 'Phòng ban', key: 'department' },
  { header: 'Ngày vào làm (yyyy-mm-dd)', key: 'hired_date' },
  { header: 'Loại HĐ (AUTO/OFFICIAL/PROBATION)', key: 'employment_type' },
  { header: 'Tham gia BHXH (1/0)', key: 'participate_insurance' },
  { header: 'Số người phụ thuộc', key: 'dependents_count' }
]

export async function exportEmployeesToExcel(db: AppDb, filePath: string): Promise<void> {
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('Nhân viên')
  sheet.columns = COLUMNS.map((c) => ({ header: c.header, key: c.key, width: 20 }))

  const allEmployees = await listEmployees(db, { includeResigned: true })
  for (const emp of allEmployees) {
    sheet.addRow({
      employee_code: emp.employee_code,
      full_name: emp.full_name,
      gender: emp.gender ?? '',
      dob: emp.dob ?? '',
      id_card_encrypted: emp.id_card_encrypted ?? '',
      id_card_issue_date: emp.id_card_issue_date ?? '',
      id_card_issue_place: emp.id_card_issue_place ?? '',
      permanent_address: emp.permanent_address ?? '',
      contact_address: emp.contact_address ?? '',
      phone: emp.phone ?? '',
      tax_code: emp.tax_code ?? '',
      social_insurance_no: emp.social_insurance_no ?? '',
      bank_account_encrypted: emp.bank_account_encrypted ?? '',
      bank_name: emp.bank_name ?? '',
      bank_branch: emp.bank_branch ?? '',
      position: emp.position ?? '',
      department: emp.department ?? '',
      hired_date: emp.hired_date,
      employment_type: emp.employment_type,
      participate_insurance: emp.participate_insurance ? 1 : 0,
      dependents_count: emp.dependents_count
    })
  }

  await workbook.xlsx.writeFile(filePath)
}

/** Mau rong (chi tieu de) de admin dien tay roi import lai, khong phu thuoc du lieu hien co. */
export async function exportEmployeeTemplate(filePath: string): Promise<void> {
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet('Nhân viên')
  sheet.columns = COLUMNS.map((c) => ({ header: c.header, key: c.key, width: 20 }))
  await workbook.xlsx.writeFile(filePath)
}

export interface ImportRowResult {
  row: number
  employee_code: string
  action: 'created' | 'updated'
}

export interface ImportErrorResult {
  row: number
  error: string
}

export interface ImportSummary {
  results: ImportRowResult[]
  errors: ImportErrorResult[]
}

function cellText(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'object' && 'text' in value) return String((value as { text: unknown }).text ?? '')
  if (typeof value === 'object' && 'result' in value) return String((value as { result: unknown }).result ?? '')
  return String(value).trim()
}

const VALID_GENDERS = new Set(['NAM', 'NU', 'KHAC'])
const VALID_EMPLOYMENT_TYPES = new Set(['AUTO', 'OFFICIAL', 'PROBATION'])

/**
 * Import tu file Excel dung dinh dang export (cung thu tu cot). Dong trung ma NV
 * se CAP NHAT DE len ho so cu; dong ma moi (hoac trong) se tao nhan vien moi voi
 * ma tu sinh. Loi o 1 dong (thieu truong bat buoc, enum sai...) khong lam hong
 * cac dong khac - duoc gom lai tra ve trong errors.
 */
export async function importEmployeesFromExcel(db: AppDb, filePath: string): Promise<ImportSummary> {
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.readFile(filePath)
  const sheet = workbook.worksheets[0]
  if (!sheet) {
    throw new Error('File Excel không có sheet nào')
  }

  const results: ImportRowResult[] = []
  const errors: ImportErrorResult[] = []

  const headerRow = sheet.getRow(1)
  const colIndexByKey = new Map<string, number>()
  headerRow.eachCell((cell, colNumber) => {
    const text = cellText(cell.value)
    const match = COLUMNS.find((c) => c.header === text)
    if (match) colIndexByKey.set(match.key, colNumber)
  })

  for (let rowNumber = 2; rowNumber <= sheet.rowCount; rowNumber++) {
    const row = sheet.getRow(rowNumber)
    if (row.cellCount === 0 || !cellText(row.getCell(colIndexByKey.get('full_name') ?? 2).value)) {
      continue // dong trong, bo qua
    }

    const get = (key: string): string => {
      const idx = colIndexByKey.get(key)
      return idx ? cellText(row.getCell(idx).value) : ''
    }

    try {
      const fullName = get('full_name')
      const hiredDate = get('hired_date')
      if (!fullName) throw new Error('Thiếu Họ tên')
      if (!hiredDate) throw new Error('Thiếu Ngày vào làm')

      const genderRaw = get('gender').toUpperCase()
      const gender = VALID_GENDERS.has(genderRaw) ? (genderRaw as 'NAM' | 'NU' | 'KHAC') : undefined

      const employmentTypeRaw = get('employment_type').toUpperCase()
      const employment_type = VALID_EMPLOYMENT_TYPES.has(employmentTypeRaw)
        ? (employmentTypeRaw as 'AUTO' | 'OFFICIAL' | 'PROBATION')
        : undefined

      const input = {
        full_name: fullName,
        gender,
        dob: get('dob') || undefined,
        id_card_encrypted: get('id_card_encrypted') || undefined,
        id_card_issue_date: get('id_card_issue_date') || undefined,
        id_card_issue_place: get('id_card_issue_place') || undefined,
        permanent_address: get('permanent_address') || undefined,
        contact_address: get('contact_address') || undefined,
        phone: get('phone') || undefined,
        tax_code: get('tax_code') || undefined,
        social_insurance_no: get('social_insurance_no') || undefined,
        bank_account_encrypted: get('bank_account_encrypted') || undefined,
        bank_name: get('bank_name') || undefined,
        bank_branch: get('bank_branch') || undefined,
        position: get('position') || undefined,
        department: get('department') || undefined,
        hired_date: hiredDate,
        employment_type,
        participate_insurance: get('participate_insurance') === '' ? undefined : get('participate_insurance') === '1',
        dependents_count: get('dependents_count') === '' ? undefined : Number(get('dependents_count'))
      }

      const employeeCode = get('employee_code')
      const existing = employeeCode
        ? await db.select().from(employees).where(eq(employees.employee_code, employeeCode)).get()
        : null

      if (existing) {
        await updateEmployee(db, existing.id, input)
        results.push({ row: rowNumber, employee_code: existing.employee_code, action: 'updated' })
      } else {
        const code = employeeCode || (await generateNextEmployeeCode(db))
        const created = await createEmployee(db, input, code)
        results.push({ row: rowNumber, employee_code: created.employee_code, action: 'created' })
      }
    } catch (err) {
      errors.push({ row: rowNumber, error: err instanceof Error ? err.message : String(err) })
    }
  }

  return { results, errors }
}
