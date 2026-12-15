import { useEffect, useState } from 'react'
import type { CalculatePayrollResult, LockedPayrollRow, PayrollSummarySheet } from '../lib/api'
import { useToast } from '../lib/toast'
import { NumberInput } from '../components/NumberInput'

function formatVnd(n: number): string {
  return n.toLocaleString('vi-VN')
}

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
  const [showSummary, setShowSummary] = useState(false)
  const [summary, setSummary] = useState<PayrollSummarySheet | null>(null)
  const [summaryLoading, setSummaryLoading] = useState(false)
  const [summaryExportBusy, setSummaryExportBusy] = useState(false)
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

  async function handleOpenSummary(): Promise<void> {
    setShowSummary(true)
    setSummaryLoading(true)
    try {
      const resp = await window.api.payroll.getSummarySheet(year, month)
      if (!resp.ok) {
        toast.error(resp.error ?? 'Không lập được bảng lương')
        setShowSummary(false)
        return
      }
      setSummary(resp.result ?? null)
    } finally {
      setSummaryLoading(false)
    }
  }

  async function handleExportSummaryExcel(): Promise<void> {
    setSummaryExportBusy(true)
    try {
      const result = await window.api.payroll.exportSummaryExcel(year, month)
      if (!result.ok && !result.canceled) {
        toast.error(result.error ?? 'Xuất Excel thất bại')
      } else if (result.ok) {
        toast.success(`Đã xuất bảng lương: ${result.filePath}`)
      }
    } finally {
      setSummaryExportBusy(false)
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
          <NumberInput
            className="w-24 rounded border px-2 py-1"
            value={year}
            onChange={(v) => setYearMonth({ year: v ?? year, month })}
          />
          {isLocked ? (
            <>
              <button
                onClick={handleOpenSummary}
                disabled={busy}
                className="rounded border px-4 py-2 text-sm hover:bg-gray-50 disabled:opacity-50"
              >
                Xem trước bảng lương
              </button>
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

      {showSummary && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-6 print:static print:bg-white print:p-0">
          <div className="flex max-h-full w-full max-w-7xl flex-col rounded-lg bg-white shadow-lg print:max-h-none print:w-auto print:max-w-none print:shadow-none">
            <div className="flex items-center justify-between border-b p-4 print:hidden">
              <h2 className="text-lg font-semibold">Xem trước bảng lương tháng {month}/{year}</h2>
              <div className="flex gap-2">
                <button
                  onClick={() => window.print()}
                  disabled={summaryLoading}
                  className="rounded border px-3 py-2 text-sm hover:bg-gray-50 disabled:opacity-50"
                >
                  In
                </button>
                <button
                  onClick={handleExportSummaryExcel}
                  disabled={summaryLoading || summaryExportBusy}
                  className="rounded bg-green-600 px-3 py-2 text-sm text-white hover:bg-green-700 disabled:opacity-50"
                >
                  {summaryExportBusy ? 'Đang xuất...' : 'Xuất Excel'}
                </button>
                <button
                  onClick={() => setShowSummary(false)}
                  className="rounded px-3 py-2 text-sm text-gray-700 hover:bg-gray-100"
                >
                  Đóng
                </button>
              </div>
            </div>
            <div className="overflow-auto p-8 print:overflow-visible">
              {summaryLoading ? (
                <p className="text-gray-500">Đang tải...</p>
              ) : !summary || summary.rows.length === 0 ? (
                <p className="text-gray-500">Chưa có dữ liệu bảng lương đã khóa cho kỳ này.</p>
              ) : (
                <>
                  <p className="text-center font-semibold">{summary.companyName}</p>
                  <p className="mt-1 text-center text-lg font-bold">
                    BẢNG LƯƠNG THÁNG {String(summary.month).padStart(2, '0')} NĂM {summary.year}
                  </p>
                  <table className="mt-4 w-full min-w-[1400px] border-collapse text-xs">
                    <thead>
                      <tr className="border-b bg-gray-50 text-left">
                        <th className="p-1">STT</th>
                        <th className="p-1">Mã NV</th>
                        <th className="p-1">Họ tên</th>
                        <th className="p-1">Bộ phận</th>
                        <th className="p-1 text-right">Lương thỏa thuận</th>
                        <th className="p-1 text-right">Lương chính</th>
                        <th className="p-1 text-right">PC cơm</th>
                        <th className="p-1 text-right">PC đồng phục</th>
                        <th className="p-1 text-right">PC điện thoại</th>
                        <th className="p-1 text-right">PC đi lại</th>
                        <th className="p-1 text-right">Lương công việc</th>
                        <th className="p-1 text-right">Ngày công</th>
                        <th className="p-1 text-right">Lương công</th>
                        <th className="p-1 text-right">Lương chế độ</th>
                        <th className="p-1 text-right">Lương làm thêm</th>
                        <th className="p-1 text-right">Hoa hồng</th>
                        <th className="p-1 text-right">Tổng lương</th>
                        <th className="p-1 text-right">BH (NLĐ)</th>
                        <th className="p-1 text-right">Tạm ứng</th>
                        <th className="p-1 text-right">Trừ khác</th>
                        <th className="p-1">Cách tính thuế</th>
                        <th className="p-1 text-right">Thuế TNCN</th>
                        <th className="p-1 text-right">Thực nhận</th>
                        <th className="p-1">Ký tên</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summary.rows.map((r, i) => (
                        <tr key={r.employee_id} className="border-b">
                          <td className="p-1">{i + 1}</td>
                          <td className="p-1">{r.employee_code}</td>
                          <td className="p-1 whitespace-nowrap">{r.full_name}</td>
                          <td className="p-1">{r.department ?? ''}</td>
                          <td className="p-1 text-right">{formatVnd(r.luong_thoa_thuan)}</td>
                          <td className="p-1 text-right">{formatVnd(r.luong_chinh)}</td>
                          <td className="p-1 text-right">{formatVnd(r.pc_com)}</td>
                          <td className="p-1 text-right">{formatVnd(r.pc_dong_phuc)}</td>
                          <td className="p-1 text-right">{formatVnd(r.pc_dien_thoai)}</td>
                          <td className="p-1 text-right">{formatVnd(r.pc_di_lai)}</td>
                          <td className="p-1 text-right">{formatVnd(r.luong_cong_viec)}</td>
                          <td className="p-1 text-right">{r.ngay_cong}</td>
                          <td className="p-1 text-right">{formatVnd(r.luong_cong)}</td>
                          <td className="p-1 text-right">{formatVnd(r.luong_che_do)}</td>
                          <td className="p-1 text-right">{formatVnd(r.luong_lam_them)}</td>
                          <td className="p-1 text-right">{formatVnd(r.hoa_hong)}</td>
                          <td className="p-1 text-right font-medium">{formatVnd(r.tong_luong)}</td>
                          <td className="p-1 text-right">{formatVnd(r.bh_nld)}</td>
                          <td className="p-1 text-right">{formatVnd(r.tam_ung)}</td>
                          <td className="p-1 text-right">{formatVnd(r.tru_khac)}</td>
                          <td className="p-1">{r.cach_tinh_thue ?? ''}</td>
                          <td className="p-1 text-right">{formatVnd(r.thue_tncn)}</td>
                          <td className="p-1 text-right font-medium">{formatVnd(r.thuc_nhan)}</td>
                          <td className="p-1"></td>
                        </tr>
                      ))}
                      <tr className="border-b font-semibold">
                        <td className="p-1" colSpan={4}>
                          TỔNG
                        </td>
                        <td className="p-1 text-right">{formatVnd(summary.totals.luong_thoa_thuan)}</td>
                        <td className="p-1 text-right">{formatVnd(summary.totals.luong_chinh)}</td>
                        <td className="p-1 text-right">{formatVnd(summary.totals.pc_com)}</td>
                        <td className="p-1 text-right">{formatVnd(summary.totals.pc_dong_phuc)}</td>
                        <td className="p-1 text-right">{formatVnd(summary.totals.pc_dien_thoai)}</td>
                        <td className="p-1 text-right">{formatVnd(summary.totals.pc_di_lai)}</td>
                        <td className="p-1 text-right">{formatVnd(summary.totals.luong_cong_viec)}</td>
                        <td className="p-1"></td>
                        <td className="p-1 text-right">{formatVnd(summary.totals.luong_cong)}</td>
                        <td className="p-1 text-right">{formatVnd(summary.totals.luong_che_do)}</td>
                        <td className="p-1 text-right">{formatVnd(summary.totals.luong_lam_them)}</td>
                        <td className="p-1 text-right">{formatVnd(summary.totals.hoa_hong)}</td>
                        <td className="p-1 text-right">{formatVnd(summary.totals.tong_luong)}</td>
                        <td className="p-1 text-right">{formatVnd(summary.totals.bh_nld)}</td>
                        <td className="p-1 text-right">{formatVnd(summary.totals.tam_ung)}</td>
                        <td className="p-1 text-right">{formatVnd(summary.totals.tru_khac)}</td>
                        <td className="p-1"></td>
                        <td className="p-1 text-right">{formatVnd(summary.totals.thue_tncn)}</td>
                        <td className="p-1 text-right">{formatVnd(summary.totals.thuc_nhan)}</td>
                        <td className="p-1"></td>
                      </tr>
                    </tbody>
                  </table>

                  <p className="mt-6 text-right text-sm">
                    {summary.signature.noiKy}, ngày {new Date().getDate()} tháng {new Date().getMonth() + 1} năm{' '}
                    {new Date().getFullYear()}
                  </p>
                  <div className="mt-4 grid grid-cols-4 gap-4 text-center text-sm">
                    <div>
                      <p className="font-semibold">NGƯỜI LẬP</p>
                      <p className="text-xs text-gray-500">(Ký, ghi rõ họ tên)</p>
                      <p className="mt-12">{summary.signature.nguoiLap}</p>
                    </div>
                    <div>
                      <p className="font-semibold">PHÒNG HCNS</p>
                      <p className="text-xs text-gray-500">(Ký, ghi rõ họ tên)</p>
                      <p className="mt-12">{summary.signature.phongHcns}</p>
                    </div>
                    <div>
                      <p className="font-semibold">KẾ TOÁN TRƯỞNG</p>
                      <p className="text-xs text-gray-500">(Ký, ghi rõ họ tên)</p>
                      <p className="mt-12">{summary.signature.ketoanTruong}</p>
                    </div>
                    <div>
                      <p className="font-semibold">CT.HĐQT. TỔNG GĐ</p>
                      <p className="text-xs text-gray-500">(Ký, ghi rõ họ tên)</p>
                      <p className="mt-12">{summary.signature.tongGiamDoc}</p>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
