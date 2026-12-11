import ExcelJS from 'exceljs'
import { eq, and, asc } from 'drizzle-orm'
import type { AppDb } from '../db/client'
import { employees, payrollItems, payrollPeriods, payrollComponents } from '../db/schema'
import { getCompanySettings } from './companyService'

function pad2(n: number): string {
  return String(n).padStart(2, '0')
}

function sanitizeSheetName(name: string): string {
  // Excel cam cac ky tu : \ / ? * [ ] va gioi han 31 ky tu trong ten sheet
  return name.replace(/[:\\/?*[\]]/g, ' ').slice(0, 31)
}

function formatVnd(n: number): string {
  return n.toLocaleString('vi-VN')
}

/**
 * Xuat phieu luong Excel cho toan bo nhan vien co trong 1 ky luong DA KHOA,
 * moi nhan vien 1 sheet rieng, chi hien cac khoan co show_in_payslip=true
 * (dung thu tu sort_order), kem thong tin don vi va nguoi ky o dau/cuoi phieu.
 */
export async function exportPayslipsForPeriod(
  db: AppDb,
  year: number,
  month: number,
  filePath: string
): Promise<{ count: number }> {
  const period = await db
    .select()
    .from(payrollPeriods)
    .where(and(eq(payrollPeriods.year, year), eq(payrollPeriods.month, month)))
    .get()
  if (!period) {
    throw new Error('Kỳ lương chưa tồn tại.')
  }
  if (period.status !== 'LOCKED') {
    throw new Error('Chỉ có thể xuất phiếu lương cho kỳ đã khóa.')
  }

  const items = await db
    .select({
      employee_id: payrollItems.employee_id,
      snapshot_json: payrollItems.snapshot_json,
      formula_version_id: payrollItems.formula_version_id,
      employee_code: employees.employee_code,
      full_name: employees.full_name,
      position: employees.position
    })
    .from(payrollItems)
    .innerJoin(employees, eq(payrollItems.employee_id, employees.id))
    .where(eq(payrollItems.period_id, period.id))
    .all()

  if (items.length === 0) {
    throw new Error('Kỳ lương này chưa có dữ liệu lương nào được chốt.')
  }

  const company = await getCompanySettings(db)
  const workbook = new ExcelJS.Workbook()
  const usedSheetNames = new Set<string>()

  for (const item of items
    .slice()
    .sort((a, b) => a.employee_code.localeCompare(b.employee_code))) {
    const components = await db
      .select()
      .from(payrollComponents)
      .where(
        and(eq(payrollComponents.version_id, item.formula_version_id), eq(payrollComponents.show_in_payslip, true))
      )
      .orderBy(asc(payrollComponents.sort_order))
      .all()

    const values = JSON.parse(item.snapshot_json) as Record<string, number>

    let sheetName = sanitizeSheetName(`${item.employee_code}`)
    let suffix = 1
    while (usedSheetNames.has(sheetName)) {
      sheetName = sanitizeSheetName(`${item.employee_code}_${suffix++}`)
    }
    usedSheetNames.add(sheetName)

    const sheet = workbook.addWorksheet(sheetName)
    sheet.columns = [{ width: 28 }, { width: 20 }]

    sheet.addRow([company?.ten_don_vi ?? '']).font = { bold: true }
    sheet.addRow([`Địa chỉ: ${company?.dia_chi ?? ''}`])
    sheet.addRow([])
    sheet.addRow([`PHIẾU LƯƠNG THÁNG ${pad2(month)}/${year}`]).font = { bold: true, size: 14 }
    sheet.addRow([])
    sheet.addRow(['Mã nhân viên', item.employee_code])
    sheet.addRow(['Họ tên', item.full_name])
    sheet.addRow(['Chức vụ', item.position ?? ''])
    sheet.addRow([])

    for (const comp of components) {
      sheet.addRow([comp.display_name, formatVnd(values[comp.code] ?? 0)])
    }

    sheet.addRow([])
    sheet.addRow(['Người lập phiếu', company?.nguoi_tinh_luong ?? ''])
    sheet.addRow(['Kế toán trưởng', company?.ke_toan_truong ?? ''])
  }

  await workbook.xlsx.writeFile(filePath)
  return { count: items.length }
}
