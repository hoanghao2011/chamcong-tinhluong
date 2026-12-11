import { eq, and } from 'drizzle-orm'
import type { AppDb } from '../db/client'
import { advances, employees } from '../db/schema'
import { getOrCreatePayrollPeriod } from './payrollPeriodService'

export interface AdvanceRow {
  employee_id: string
  employee_code: string
  full_name: string
  tam_ung: number
  doanh_so: number
  pt_hoa_hong: string
  hoa_hong_co_dinh: number
  tru_khac: number
  ghi_chu: string | null
}

export interface AdvanceListResult {
  periodId: string
  periodStatus: 'OPEN' | 'LOCKED'
  rows: AdvanceRow[]
}

/** Lay danh sach tam ung/hoa hong cua 1 ky luong, tu tao ky neu chua co, moi nhan vien 1 dong (gia tri 0 neu chua nhap). */
export async function getAdvancesForPeriod(db: AppDb, year: number, month: number): Promise<AdvanceListResult> {
  const period = await getOrCreatePayrollPeriod(db, year, month)

  // Nhan vien nghi viec van hien trong ky luong cua thang nghi viec (hoac truoc
  // do) - chi an tu ky lien SAU thang nghi viec.
  const periodKey = `${year}-${String(month).padStart(2, '0')}`
  const allEmployees = await db.select().from(employees).all()
  const activeEmployees = allEmployees.filter(
    (e) => !e.resigned || !e.resigned_date || e.resigned_date.slice(0, 7) >= periodKey
  )
  const existing = await db.select().from(advances).where(eq(advances.period_id, period.id)).all()
  const byEmployee = new Map(existing.map((a) => [a.employee_id, a]))

  const rows: AdvanceRow[] = activeEmployees
    .sort((a, b) => a.employee_code.localeCompare(b.employee_code))
    .map((emp) => {
      const a = byEmployee.get(emp.id)
      return {
        employee_id: emp.id,
        employee_code: emp.employee_code,
        full_name: emp.full_name,
        tam_ung: a?.tam_ung ?? 0,
        doanh_so: a?.doanh_so ?? 0,
        pt_hoa_hong: a?.pt_hoa_hong ?? '0',
        hoa_hong_co_dinh: a?.hoa_hong_co_dinh ?? 0,
        tru_khac: a?.tru_khac ?? 0,
        ghi_chu: a?.ghi_chu ?? null
      }
    })

  return { periodId: period.id, periodStatus: period.status, rows }
}

export interface AdvanceUpdate {
  employee_id: string
  tam_ung?: number
  doanh_so?: number
  pt_hoa_hong?: string
  hoa_hong_co_dinh?: number
  tru_khac?: number
  ghi_chu?: string
}

export interface SaveAdvancesResult {
  saved: number
  errors: Array<{ employee_id: string; error: string }>
}

/** Luu (upsert) danh sach tam ung/hoa hong theo ky. Khong ghi neu ky da khoa. */
export async function saveAdvances(
  db: AppDb,
  year: number,
  month: number,
  updates: AdvanceUpdate[]
): Promise<SaveAdvancesResult> {
  if (updates.length === 0) return { saved: 0, errors: [] }

  const period = await getOrCreatePayrollPeriod(db, year, month)

  if (period.status === 'LOCKED') {
    return {
      saved: 0,
      errors: updates.map((u) => ({ employee_id: u.employee_id, error: 'Kỳ lương đã khóa' }))
    }
  }

  let saved = 0
  const errors: SaveAdvancesResult['errors'] = []

  for (const update of updates) {
    const existing = await db
      .select()
      .from(advances)
      .where(and(eq(advances.employee_id, update.employee_id), eq(advances.period_id, period.id)))
      .get()

    const values = {
      tam_ung: update.tam_ung ?? existing?.tam_ung ?? 0,
      doanh_so: update.doanh_so ?? existing?.doanh_so ?? 0,
      pt_hoa_hong: update.pt_hoa_hong ?? existing?.pt_hoa_hong ?? '0',
      hoa_hong_co_dinh: update.hoa_hong_co_dinh ?? existing?.hoa_hong_co_dinh ?? 0,
      tru_khac: update.tru_khac ?? existing?.tru_khac ?? 0,
      ghi_chu: update.ghi_chu ?? existing?.ghi_chu ?? null
    }

    if (existing) {
      await db.update(advances).set(values).where(eq(advances.id, existing.id)).run()
    } else {
      await db
        .insert(advances)
        .values({ employee_id: update.employee_id, period_id: period.id, ...values })
        .run()
    }
    saved++
  }

  return { saved, errors }
}
