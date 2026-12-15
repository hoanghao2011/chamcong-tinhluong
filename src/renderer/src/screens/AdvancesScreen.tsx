import { useEffect, useState } from 'react'
import type { AdvanceListResult, AdvanceUpdate } from '../lib/api'
import { useToast } from '../lib/toast'
import { NumberInput } from '../components/NumberInput'

function currentYearMonth(): { year: number; month: number } {
  const now = new Date()
  return { year: now.getFullYear(), month: now.getMonth() + 1 }
}

type NumericField = 'tam_ung' | 'doanh_so' | 'hoa_hong_co_dinh' | 'tru_khac'

export function AdvancesScreen(): JSX.Element {
  const [{ year, month }, setYearMonth] = useState(currentYearMonth)
  const [data, setData] = useState<AdvanceListResult | null>(null)
  const [loading, setLoading] = useState(true)
  const [dirty, setDirty] = useState<Map<string, AdvanceUpdate>>(new Map())
  const [saving, setSaving] = useState(false)
  const toast = useToast()

  async function refresh(): Promise<void> {
    setLoading(true)
    setDirty(new Map())
    try {
      setData(await window.api.advances.getForPeriod(year, month))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year, month])

  function getValue(employeeId: string, field: NumericField | 'pt_hoa_hong' | 'ghi_chu'): string {
    const pending = dirty.get(employeeId)
    if (pending && field in pending) return String(pending[field as keyof AdvanceUpdate] ?? '')
    const row = data?.rows.find((r) => r.employee_id === employeeId)
    if (!row) return ''
    return String(row[field] ?? '')
  }

  function setValue(employeeId: string, field: NumericField | 'pt_hoa_hong' | 'ghi_chu', raw: string): void {
    setDirty((prev) => {
      const next = new Map(prev)
      const current = next.get(employeeId) ?? { employee_id: employeeId }
      if (field === 'pt_hoa_hong' || field === 'ghi_chu') {
        next.set(employeeId, { ...current, [field]: raw })
      } else {
        next.set(employeeId, { ...current, [field]: raw === '' ? 0 : Number(raw) })
      }
      return next
    })
  }

  async function handleSave(): Promise<void> {
    if (dirty.size === 0) return
    setSaving(true)
    try {
      const result = await window.api.advances.save(year, month, Array.from(dirty.values()))
      if (result.errors.length > 0) {
        toast.error(`Đã lưu ${result.saved} dòng. Lỗi: ${result.errors.map((e) => e.error).join('; ')}`)
      } else {
        toast.success(`Đã lưu ${result.saved} dòng.`)
      }
      await refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Lưu thất bại')
    } finally {
      setSaving(false)
    }
  }

  const isLocked = data?.periodStatus === 'LOCKED'

  return (
    <div className="p-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Tạm ứng / Hoa hồng</h1>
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
      <div className="mt-4 overflow-auto">
        {loading ? (
          <p className="text-gray-500">Đang tải...</p>
        ) : !data || data.rows.length === 0 ? (
          <p className="text-gray-500">Chưa có nhân viên nào.</p>
        ) : (
          <table className="border-collapse text-sm">
            <thead>
              <tr className="border-b text-gray-500">
                <th className="py-2 pr-3 text-left">Mã NV</th>
                <th className="py-2 pr-3 text-left">Họ tên</th>
                <th className="py-2 pr-3 text-right">Tạm ứng</th>
                <th className="py-2 pr-3 text-right">Doanh số</th>
                <th className="py-2 pr-3 text-right">% Hoa hồng</th>
                <th className="py-2 pr-3 text-right">HH cố định</th>
                <th className="py-2 pr-3 text-right">Trừ khác</th>
                <th className="py-2 pr-3 text-left">Ghi chú</th>
              </tr>
            </thead>
            <tbody>
              {data.rows.map((row) => (
                <tr key={row.employee_id} className="border-b">
                  <td className="py-1 pr-3">{row.employee_code}</td>
                  <td className="py-1 pr-3 whitespace-nowrap">{row.full_name}</td>
                  {(['tam_ung', 'doanh_so', 'hoa_hong_co_dinh', 'tru_khac'] as NumericField[]).map((field) => (
                    <td key={field} className="py-1 pr-3">
                      <input
                        disabled={isLocked}
                        type="number"
                        className="w-28 rounded border px-2 py-1 text-right disabled:bg-gray-100"
                        value={getValue(row.employee_id, field)}
                        onChange={(e) => setValue(row.employee_id, field, e.target.value)}
                      />
                    </td>
                  ))}
                  <td className="py-1 pr-3">
                    <input
                      disabled={isLocked}
                      className="w-20 rounded border px-2 py-1 text-right disabled:bg-gray-100"
                      value={getValue(row.employee_id, 'pt_hoa_hong')}
                      onChange={(e) => setValue(row.employee_id, 'pt_hoa_hong', e.target.value)}
                    />
                  </td>
                  <td className="py-1 pr-3">
                    <input
                      disabled={isLocked}
                      className="w-40 rounded border px-2 py-1 disabled:bg-gray-100"
                      value={getValue(row.employee_id, 'ghi_chu')}
                      onChange={(e) => setValue(row.employee_id, 'ghi_chu', e.target.value)}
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
