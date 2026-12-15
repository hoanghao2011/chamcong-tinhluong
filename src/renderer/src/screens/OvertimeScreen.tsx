import { useEffect, useState } from 'react'
import type { OvertimeListResult, Employee } from '../lib/api'
import { useToast } from '../lib/toast'
import { NumberInput } from '../components/NumberInput'

function currentYearMonth(): { year: number; month: number } {
  const now = new Date()
  return { year: now.getFullYear(), month: now.getMonth() + 1 }
}

export function OvertimeScreen(): JSX.Element {
  const [{ year, month }, setYearMonth] = useState(currentYearMonth)
  const [data, setData] = useState<OvertimeListResult | null>(null)
  const [employees, setEmployees] = useState<Employee[]>([])
  const [loading, setLoading] = useState(true)
  const toast = useToast()
  const [showForm, setShowForm] = useState(false)
  const [formEmployeeId, setFormEmployeeId] = useState('')
  const [formHours, setFormHours] = useState('')
  const [formNote, setFormNote] = useState('')

  async function refresh(): Promise<void> {
    setLoading(true)
    try {
      const [overtimeData, employeeList] = await Promise.all([
        window.api.overtime.getForPeriod(year, month),
        window.api.employees.list()
      ])
      setData(overtimeData)
      setEmployees(employeeList)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year, month])

  function openForm(): void {
    setFormEmployeeId(employees[0]?.id ?? '')
    setFormHours('')
    setFormNote('')
    setShowForm(true)
  }

  async function handleSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    const result = await window.api.overtime.add(year, month, {
      employee_id: formEmployeeId,
      hours: formHours,
      note: formNote || undefined
    })
    if (!result.ok) {
      toast.error(result.error ?? 'Thêm thất bại')
      return
    }
    setShowForm(false)
    await refresh()
  }

  async function handleDelete(id: string): Promise<void> {
    const result = await window.api.overtime.delete(id)
    if (!result.ok) {
      toast.error(result.error ?? 'Xóa thất bại')
      return
    }
    await refresh()
  }

  const isLocked = data?.periodStatus === 'LOCKED'

  return (
    <div className="p-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Tăng ca</h1>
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
          <button
            onClick={openForm}
            disabled={isLocked}
            className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
          >
            Thêm tăng ca
          </button>
        </div>
      </div>

      {isLocked && (
        <p className="mt-3 rounded bg-yellow-50 px-3 py-2 text-sm text-yellow-800">
          Kỳ lương {month}/{year} đã khóa — không thể chỉnh sửa.
        </p>
      )}

      <div className="mt-4">
        {loading ? (
          <p className="text-gray-500">Đang tải...</p>
        ) : !data || data.entries.length === 0 ? (
          <p className="text-gray-500">Chưa có bản ghi tăng ca nào.</p>
        ) : (
          <table className="w-full max-w-3xl border-collapse text-left text-sm">
            <thead>
              <tr className="border-b text-gray-500">
                <th className="py-2">Mã NV</th>
                <th className="py-2">Họ tên</th>
                <th className="py-2">Số giờ</th>
                <th className="py-2">Ghi chú</th>
                <th className="py-2"></th>
              </tr>
            </thead>
            <tbody>
              {data.entries.map((entry) => (
                <tr key={entry.id} className="border-b">
                  <td className="py-2">{entry.employee_code}</td>
                  <td className="py-2">{entry.full_name}</td>
                  <td className="py-2">{entry.hours}</td>
                  <td className="py-2">{entry.note ?? ''}</td>
                  <td className="py-2 text-right">
                    <button
                      onClick={() => handleDelete(entry.id)}
                      disabled={isLocked}
                      className="text-red-600 hover:underline disabled:opacity-50"
                    >
                      Xóa
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showForm && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/40">
          <div className="w-96 rounded-lg bg-white p-6 shadow-lg">
            <h2 className="text-lg font-semibold">Thêm tăng ca</h2>
            <form onSubmit={handleSubmit} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-sm text-gray-700">Nhân viên</label>
                <select
                  required
                  className="w-full rounded border px-3 py-2"
                  value={formEmployeeId}
                  onChange={(e) => setFormEmployeeId(e.target.value)}
                >
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.employee_code} - {emp.full_name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm text-gray-700">Số giờ</label>
                <input
                  required
                  type="number"
                  step="0.5"
                  className="w-full rounded border px-3 py-2"
                  value={formHours}
                  onChange={(e) => setFormHours(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-gray-700">Ghi chú</label>
                <input
                  className="w-full rounded border px-3 py-2"
                  value={formNote}
                  onChange={(e) => setFormNote(e.target.value)}
                />
              </div>
              <div className="mt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="rounded px-4 py-2 text-gray-700 hover:bg-gray-100"
                >
                  Hủy
                </button>
                <button type="submit" className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700">
                  Lưu
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
