import { useEffect, useMemo, useState } from 'react'
import type { AttendanceGrid, AttendanceCellUpdate } from '../lib/api'
import { useToast } from '../lib/toast'
import { NumberInput } from '../components/NumberInput'

function currentYearMonth(): { year: number; month: number } {
  const now = new Date()
  return { year: now.getFullYear(), month: now.getMonth() + 1 }
}

export function AttendanceScreen(): JSX.Element {
  const [{ year, month }, setYearMonth] = useState(currentYearMonth)
  const [grid, setGrid] = useState<AttendanceGrid | null>(null)
  const [loading, setLoading] = useState(true)
  const [dirty, setDirty] = useState<Map<string, string>>(new Map()) // key: employeeId|day -> code
  const [saving, setSaving] = useState(false)
  const toast = useToast()

  async function refresh(): Promise<void> {
    setLoading(true)
    setDirty(new Map())
    try {
      setGrid(await window.api.attendance.getGrid(year, month))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year, month])

  const dayColumns = useMemo(
    () => Array.from({ length: grid?.daysInMonth ?? 0 }, (_, i) => String(i + 1)),
    [grid?.daysInMonth]
  )

  const WEEKDAY_LABELS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']

  function weekdayOf(day: string): { label: string; isWeekend: boolean } {
    const dow = new Date(year, month - 1, Number(day)).getDay()
    return { label: WEEKDAY_LABELS[dow], isWeekend: dow === 0 || dow === 6 }
  }

  function getCellValue(employeeId: string, day: string): string {
    const key = `${employeeId}|${day}`
    if (dirty.has(key)) return dirty.get(key)!
    return grid?.rows.find((r) => r.employee_id === employeeId)?.days[day] ?? ''
  }

  function setCellValue(employeeId: string, day: string, value: string): void {
    const key = `${employeeId}|${day}`
    setDirty((prev) => {
      const next = new Map(prev)
      next.set(key, value.toUpperCase())
      return next
    })
  }

  async function handleSave(): Promise<void> {
    if (dirty.size === 0 || !grid) return
    setSaving(true)
    try {
      const pad2 = (n: number): string => String(n).padStart(2, '0')
      const updates: AttendanceCellUpdate[] = Array.from(dirty.entries()).map(([key, code]) => {
        const [employeeId, day] = key.split('|')
        return { employee_id: employeeId, date: `${year}-${pad2(month)}-${pad2(Number(day))}`, code }
      })
      const result = await window.api.attendance.saveCells(updates)
      if (result.errors.length > 0) {
        toast.error(`Đã lưu ${result.saved} ô. ${result.errors.length} lỗi: ${result.errors.map((e) => e.error).join('; ')}`)
      } else {
        toast.success(`Đã lưu ${result.saved} ô.`)
      }
      await refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Lưu thất bại')
    } finally {
      setSaving(false)
    }
  }

  async function handleExport(): Promise<void> {
    const result = await window.api.attendance.exportExcel(year, month)
    if (result.ok && result.filePath) toast.success(`Đã xuất file: ${result.filePath}`)
  }

  async function handleImport(): Promise<void> {
    const result = await window.api.attendance.importExcel(year, month)
    if (!result.ok) return
    let text = `Nhập xong: đã lưu ${result.saved} ô.`
    if (result.errors.length > 0) {
      text += ` ${result.errors.length} lỗi: ${result.errors.map((e) => e.error).join('; ')}`
      toast.error(text)
    } else {
      toast.success(text)
    }
    await refresh()
  }

  const isLocked = grid?.periodStatus === 'LOCKED'

  return (
    <div className="p-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Chấm công</h1>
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
          <button onClick={handleExport} className="rounded border px-3 py-2 text-sm hover:bg-gray-50">
            Xuất Excel
          </button>
          <button onClick={handleImport} className="rounded border px-3 py-2 text-sm hover:bg-gray-50">
            Nhập từ Excel
          </button>
          <button
            onClick={handleSave}
            disabled={saving || dirty.size === 0 || isLocked}
            className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? 'Đang lưu...' : `Lưu thay đổi${dirty.size > 0 ? ` (${dirty.size})` : ''}`}
          </button>
        </div>
      </div>

      {isLocked && (
        <p className="mt-3 rounded bg-yellow-50 px-3 py-2 text-sm text-yellow-800">
          Kỳ lương {month}/{year} đã khóa — không thể chỉnh sửa.
        </p>
      )}
      <p className="mt-3 text-xs text-gray-500">
        Lưu ý khi nhập từ Excel: ô để trống sẽ KHÔNG xóa dữ liệu chấm công đã có — chỉ các ô có ghi mã mới được cập
        nhật. Muốn xóa chấm công 1 ngày, hãy xóa ô đó trực tiếp trên lưới bên dưới rồi bấm Lưu thay đổi.
      </p>

      <div className="mt-4 overflow-auto">
        {loading ? (
          <p className="text-gray-500">Đang tải...</p>
        ) : !grid || grid.rows.length === 0 ? (
          <p className="text-gray-500">Chưa có nhân viên nào.</p>
        ) : (
          <table className="border-collapse text-sm">
            <thead>
              <tr className="border-b text-gray-500">
                <th className="sticky left-0 bg-white py-2 pr-3 text-left" rowSpan={2}>
                  Mã NV
                </th>
                <th className="sticky left-16 bg-white py-2 pr-3 text-left" rowSpan={2}>
                  Họ tên
                </th>
                {dayColumns.map((d) => (
                  <th key={d} className="w-10 pt-2 text-center">
                    {d}
                  </th>
                ))}
              </tr>
              <tr className="border-b text-gray-400">
                {dayColumns.map((d) => {
                  const { label, isWeekend } = weekdayOf(d)
                  return (
                    <th key={d} className={`w-10 pb-2 text-center text-[10px] font-normal ${isWeekend ? 'text-red-500' : ''}`}>
                      {label}
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              {grid.rows.map((row) => (
                <tr key={row.employee_id} className="border-b">
                  <td className="sticky left-0 bg-white py-1 pr-3">{row.employee_code}</td>
                  <td className="sticky left-16 bg-white py-1 pr-3 whitespace-nowrap">{row.full_name}</td>
                  {dayColumns.map((d) => {
                    const { isWeekend } = weekdayOf(d)
                    return (
                      <td key={d} className={`p-0.5 ${isWeekend ? 'bg-red-50' : ''}`}>
                        <input
                          disabled={isLocked}
                          className="h-8 w-10 rounded border text-center text-xs uppercase disabled:bg-gray-100"
                          value={getCellValue(row.employee_id, d)}
                          onChange={(e) => setCellValue(row.employee_id, d, e.target.value)}
                          maxLength={6}
                        />
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
