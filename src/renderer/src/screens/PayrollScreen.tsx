import { useEffect, useState } from 'react'
import type { CalculatePayrollResult, LockedPayrollRow } from '../lib/api'
import { useToast } from '../lib/toast'

function currentYearMonth(): { year: number; month: number } {
  const now = new Date()
  return { year: now.getFullYear(), month: now.getMonth() + 1 }
}

const DISPLAY_COLUMNS = [
  { code: 'LUONG_CONG', label: 'Lương công' },
  { code: 'LUONG_CHE_DO', label: 'Lương chế độ' },
  { code: 'LUONG_LAM_THEM', label: 'Lương làm thêm' },
  { code: 'HOA_HONG', label: 'Hoa hồng' },
  { code: 'TONG_LUONG', label: 'Tổng lương' },
  { code: 'BH_NLD', label: 'BH (NLĐ)' },
  { code: 'THUE_TNCN', label: 'Thuế TNCN' },
  { code: 'THUC_NHAN', label: 'Thực nhận' }
]

function formatNumber(n: number | undefined): string {
  if (n === undefined) return ''
  return n.toLocaleString('vi-VN')
}

export function PayrollScreen(): JSX.Element {
  const [{ year, month }, setYearMonth] = useState(currentYearMonth)
  const [isLocked, setIsLocked] = useState(false)
  const [preview, setPreview] = useState<CalculatePayrollResult | null>(null)
  const [locked, setLocked] = useState<LockedPayrollRow[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const toast = useToast()

  async function refresh(): Promise<void> {
    setLoading(true)
    try {
      const lockedRows = await window.api.payroll.getLocked(year, month)
      if (lockedRows.length > 0) {
        setLocked(lockedRows)
        setIsLocked(true)
        setPreview(null)
      } else {
        setIsLocked(false)
        const result = await window.api.payroll.preview(year, month)
        setPreview(result)
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể tải dữ liệu lương')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year, month])

  async function handleRecalculate(): Promise<void> {
    setBusy(true)
    try {
      const result = await window.api.payroll.preview(year, month)
      setPreview(result)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Tính lương thất bại')
    } finally {
      setBusy(false)
    }
  }

  async function handleLock(): Promise<void> {
    setBusy(true)
    try {
      const result = await window.api.payroll.lock(year, month)
      if (!result.ok) {
        toast.error(result.error ?? 'Khóa kỳ thất bại')
        return
      }
      toast.success(`Đã khóa kỳ lương, lưu ${result.savedCount} nhân viên.`)
      await refresh()
    } finally {
      setBusy(false)
    }
  }

  async function handleUnlock(): Promise<void> {
    setBusy(true)
    try {
      const result = await window.api.payroll.unlock(year, month)
      if (!result.ok) {
        toast.error(result.error ?? 'Mở khóa thất bại')
        return
      }
      toast.success('Đã mở khóa kỳ lương.')
      await refresh()
    } finally {
      setBusy(false)
    }
  }

  async function handleExportPayslips(): Promise<void> {
    setBusy(true)
    try {
      const result = await window.api.payroll.exportPayslips(year, month)
      if (!result.ok) {
        if (!result.canceled) toast.error(result.error ?? 'Xuất phiếu lương thất bại')
        return
      }
      toast.success(`Đã xuất ${result.count} phiếu lương: ${result.filePath}`)
    } finally {
      setBusy(false)
    }
  }

  const rows = isLocked ? locked : (preview?.items ?? [])
  const hasErrors = !isLocked && preview?.items.some((i) => i.error)

  return (
    <div className="p-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Bảng lương</h1>
        <div className="flex items-center gap-2">
          <select
            className="rounded border px-2 py-1"
            value={month}
            onChange={(e) => setYearMonth({ year, month: Number(e.target.value) })}
          >
            {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
              <option key={m} value={m}>
                Tháng {m}
              </option>
            ))}
          </select>
          <input
            type="number"
            className="w-24 rounded border px-2 py-1"
            value={year}
            onChange={(e) => setYearMonth({ year: Number(e.target.value), month })}
          />
          {isLocked ? (
            <>
              <button
                onClick={handleExportPayslips}
                disabled={busy}
                className="rounded border px-4 py-2 text-sm hover:bg-gray-50 disabled:opacity-50"
              >
                Xuất phiếu lương
              </button>
              <button
                onClick={handleUnlock}
                disabled={busy}
                className="rounded border border-red-600 px-4 py-2 text-sm text-red-600 hover:bg-red-50 disabled:opacity-50"
              >
                Mở khóa kỳ
              </button>
            </>
          ) : (
            <>
              <button
                onClick={handleRecalculate}
                disabled={busy}
                className="rounded border px-4 py-2 text-sm hover:bg-gray-50 disabled:opacity-50"
              >
                Chạy thử lại
              </button>
              <button
                onClick={handleLock}
                disabled={busy || hasErrors || rows.length === 0}
                className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
              >
                Khóa kỳ lương
              </button>
            </>
          )}
        </div>
      </div>

      {isLocked && (
        <p className="mt-3 rounded bg-green-50 px-3 py-2 text-sm text-green-800">
          Kỳ lương {month}/{year} đã khóa. Dữ liệu dưới đây là bản chốt cuối cùng.
        </p>
      )}

      <div className="mt-4 overflow-auto">
        {loading ? (
          <p className="text-gray-500">Đang tính lương...</p>
        ) : rows.length === 0 ? (
          <p className="text-gray-500">Chưa có nhân viên nào.</p>
        ) : (
          <table className="border-collapse text-left text-sm">
            <thead>
              <tr className="border-b text-gray-500">
                <th className="py-2 pr-3">Mã NV</th>
                <th className="py-2 pr-3">Họ tên</th>
                {DISPLAY_COLUMNS.map((col) => (
                  <th key={col.code} className="py-2 pr-3 text-right">
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const errorText =
                  !isLocked && 'error' in row && typeof row.error === 'string' ? row.error : undefined
                return (
                  <tr key={row.employee_id} className={`border-b ${errorText ? 'bg-red-50' : ''}`}>
                    <td className="py-2 pr-3">{row.employee_code}</td>
                    <td className="py-2 pr-3 whitespace-nowrap">{row.full_name}</td>
                    {errorText ? (
                      <td colSpan={DISPLAY_COLUMNS.length} className="py-2 pr-3 text-red-600">
                        Lỗi: {errorText}
                      </td>
                    ) : (
                      DISPLAY_COLUMNS.map((col) => (
                        <td key={col.code} className="py-2 pr-3 text-right">
                          {formatNumber(row.values[col.code])}
                        </td>
                      ))
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
