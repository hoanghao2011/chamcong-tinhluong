import { useEffect, useState } from 'react'
import type { AttendanceTimeRow, AttendanceTimeUpdate } from '../lib/api'
import { useToast } from '../lib/toast'

function today(): string {
  return new Date().toISOString().slice(0, 10)
}

export function AttendanceTimesScreen(): JSX.Element {
  const [date, setDate] = useState(today)
  const [rows, setRows] = useState<AttendanceTimeRow[]>([])
  const [loading, setLoading] = useState(true)
  const [dirty, setDirty] = useState<Map<string, AttendanceTimeUpdate>>(new Map())
  const [saving, setSaving] = useState(false)
  const toast = useToast()

  async function refresh(): Promise<void> {
    setLoading(true)
    setDirty(new Map())
    try {
      setRows(await window.api.attendanceTimes.getForDate(date))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [date])

  function getValue(employeeId: string, field: 'time_in' | 'time_out'): string {
    const pending = dirty.get(employeeId)
    if (pending && field in pending) return pending[field] ?? ''
    return rows.find((r) => r.employee_id === employeeId)?.[field] ?? ''
  }

  function setValue(employeeId: string, field: 'time_in' | 'time_out', value: string): void {
    setDirty((prev) => {
      const next = new Map(prev)
      const current = next.get(employeeId) ?? { employee_id: employeeId, date }
      next.set(employeeId, { ...current, [field]: value })
      return next
    })
  }

  async function handleSave(): Promise<void> {
    if (dirty.size === 0) return
    setSaving(true)
    try {
      const result = await window.api.attendanceTimes.save(Array.from(dirty.values()))
      toast.success(`Đã lưu ${result.saved} dòng.`)
      await refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Lưu thất bại')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="p-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Giờ vào / ra</h1>
          <p className="mt-1 text-xs text-gray-500">
            Dữ liệu này chỉ để tham khảo/đối chiếu giờ chấm công thực tế — KHÔNG được dùng để tính lương. Tính lương
            dựa trên mã chấm công nhập ở mục "Chấm công".
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input type="date" className="rounded border px-2 py-1" value={date} onChange={(e) => setDate(e.target.value)} />
          <button
            onClick={handleSave}
            disabled={saving || dirty.size === 0}
            className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? 'Đang lưu...' : `Lưu thay đổi${dirty.size > 0 ? ` (${dirty.size})` : ''}`}
          </button>
        </div>
      </div>

      <div className="mt-4">
        {loading ? (
          <p className="text-gray-500">Đang tải...</p>
        ) : rows.length === 0 ? (
          <p className="text-gray-500">Chưa có nhân viên nào.</p>
        ) : (
          <table className="w-full max-w-2xl border-collapse text-left text-sm">
            <thead>
              <tr className="border-b text-gray-500">
                <th className="py-2">Mã NV</th>
                <th className="py-2">Họ tên</th>
                <th className="py-2">Giờ vào</th>
                <th className="py-2">Giờ ra</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.employee_id} className="border-b">
                  <td className="py-2">{row.employee_code}</td>
                  <td className="py-2">{row.full_name}</td>
                  <td className="py-2">
                    <input
                      type="time"
                      className="rounded border px-2 py-1"
                      value={getValue(row.employee_id, 'time_in')}
                      onChange={(e) => setValue(row.employee_id, 'time_in', e.target.value)}
                    />
                  </td>
                  <td className="py-2">
                    <input
                      type="time"
                      className="rounded border px-2 py-1"
                      value={getValue(row.employee_id, 'time_out')}
                      onChange={(e) => setValue(row.employee_id, 'time_out', e.target.value)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}
