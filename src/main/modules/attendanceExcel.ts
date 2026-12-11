import ExcelJS from 'exceljs'
import type { AppDb } from '../db/client'
import { getAttendanceGrid, saveAttendanceCells, type AttendanceCellUpdate } from './attendanceService'
import { employees } from '../db/schema'
import { eq } from 'drizzle-orm'

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

export async function exportAttendanceToExcel(db: AppDb, year: number, month: number, filePath: string): Promise<void> {
  const grid = await getAttendanceGrid(db, year, month)
  const workbook = new ExcelJS.Workbook()
  const sheet = workbook.addWorksheet(`Chấm công ${pad2(month)}-${year}`)

  const dayColumns = Array.from({ length: grid.daysInMonth }, (_, i) => String(i + 1))
  sheet.columns = [
    { header: 'Mã NV', key: 'employee_code', width: 12 },
    { header: 'Họ tên', key: 'full_name', width: 24 },
    ...dayColumns.map((d) => ({ header: d, key: `d${d}`, width: 5 }))
  ]

  for (const row of grid.rows) {
    const rowData: Record<string, string> = { employee_code: row.employee_code, full_name: row.full_name }
    for (const d of dayColumns) {
      rowData[`d${d}`] = row.days[d] ?? ''
    }
    sheet.addRow(rowData)
  }

  await workbook.xlsx.writeFile(filePath)
}

export interface AttendanceImportSummary {
  saved: number
  errors: Array<{ row: number; error: string }>
}

function cellText(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'object' && 'text' in value) return String((value as { text: unknown }).text ?? '')
  if (typeof value === 'object' && 'result' in value) return String((value as { result: unknown }).result ?? '')
  return String(value).trim()
}

/**
 * Import bang cham cong dang luoi: dong 1 la tieu de (Ma NV, Ho ten, 1, 2, ... 31),
 * moi dong tiep theo la 1 nhan vien. O trong duoc bo qua (khong xoa du lieu da co).
 * Ma NV khong ton tai trong he thong se bi bao loi rieng cho dong do, khong lam
 * hong cac dong khac.
 */
export async function importAttendanceFromExcel(
  db: AppDb,
  year: number,
  month: number,
  filePath: string,
  userId?: string
): Promise<AttendanceImportSummary> {
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.readFile(filePath)
  const sheet = workbook.worksheets[0]
  if (!sheet) {
    throw new Error('File Excel không có sheet nào')
  }

  const headerRow = sheet.getRow(1)
  let employeeCodeCol = -1
  const dayColByNumber = new Map<number, number>()
  headerRow.eachCell((cell, colNumber) => {
    const text = cellText(cell.value)
    if (text === 'Mã NV') employeeCodeCol = colNumber
    else if (/^\d+$/.test(text)) dayColByNumber.set(Number(text), colNumber)
  })
  if (employeeCodeCol === -1) {
    throw new Error('Không tìm thấy cột "Mã NV" trong file')
  }

  const errors: AttendanceImportSummary['errors'] = []
  const updates: AttendanceCellUpdate[] = []

  for (let rowNumber = 2; rowNumber <= sheet.rowCount; rowNumber++) {
    const row = sheet.getRow(rowNumber)
    const employeeCode = cellText(row.getCell(employeeCodeCol).value)
    if (!employeeCode) continue

    const employee = await db.select().from(employees).where(eq(employees.employee_code, employeeCode)).get()
    if (!employee) {
      errors.push({ row: rowNumber, error: `Không tìm thấy nhân viên mã "${employeeCode}"` })
      continue
    }

    for (const [dayNumber, colNumber] of dayColByNumber) {
      const code = cellText(row.getCell(colNumber).value)
      if (!code) continue
      updates.push({
        employee_id: employee.id,
        date: `${year}-${pad2(month)}-${pad2(dayNumber)}`,
        code
      })
    }
  }

  const result = await saveAttendanceCells(db, updates, userId)
  for (const err of result.errors) {
    errors.push({ row: -1, error: `${err.employee_id} ${err.date}: ${err.error}` })
  }

  return { saved: result.saved, errors }
}
