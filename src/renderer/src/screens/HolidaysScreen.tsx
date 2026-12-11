import { useEffect, useState } from 'react'
import type { Holiday, HolidayInput, LeaveRule, LeaveRuleInput } from '../lib/api'
import { useToast } from '../lib/toast'

const EMPTY_HOLIDAY: HolidayInput = {
  year: new Date().getFullYear(),
  date: new Date().toISOString().slice(0, 10),
  name: ''
}

const EMPTY_LEAVE_RULE: LeaveRuleInput = {
  min_months: 0,
  max_months: null,
  leave_days: 12,
  sort_order: 0
}

export function HolidaysScreen(): JSX.Element {
  const [tab, setTab] = useState<'holidays' | 'leaveRules'>('holidays')
  const [holidays, setHolidays] = useState<Holiday[]>([])
  const [leaveRules, setLeaveRules] = useState<LeaveRule[]>([])
  const [loading, setLoading] = useState(true)
  const [showHolidayForm, setShowHolidayForm] = useState(false)
  const [holidayForm, setHolidayForm] = useState<HolidayInput>(EMPTY_HOLIDAY)
  const [showRuleForm, setShowRuleForm] = useState(false)
  const [ruleForm, setRuleForm] = useState<LeaveRuleInput>(EMPTY_LEAVE_RULE)
  const toast = useToast()

  async function refresh(): Promise<void> {
    setLoading(true)
    try {
      const [h, r] = await Promise.all([window.api.holidays.list(), window.api.leaveRules.list()])
      setHolidays(h)
      setLeaveRules(r)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void refresh()
  }, [])

  async function handleCreateHoliday(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    const result = await window.api.holidays.create(holidayForm)
    if (!result.ok) {
      toast.error(result.error ?? 'Thêm thất bại')
      return
    }
    setShowHolidayForm(false)
    await refresh()
  }

  async function handleDeleteHoliday(id: string): Promise<void> {
    const result = await window.api.holidays.delete(id)
    if (!result.ok) {
      toast.error(result.error ?? 'Xóa thất bại')
      return
    }
    await refresh()
  }

  async function handleCreateRule(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    const result = await window.api.leaveRules.create(ruleForm)
    if (!result.ok) {
      toast.error(result.error ?? 'Thêm thất bại')
      return
    }
    setShowRuleForm(false)
    await refresh()
  }

  async function handleDeleteRule(id: string): Promise<void> {
    const result = await window.api.leaveRules.delete(id)
    if (!result.ok) {
      toast.error(result.error ?? 'Xóa thất bại')
      return
    }
    await refresh()
  }

  return (
    <div className="p-8">
      <h1 className="text-2xl font-semibold">Ngày lễ &amp; quy tắc nghỉ phép</h1>
      <div className="mt-4 flex gap-2 border-b">
        <button
          onClick={() => setTab('holidays')}
          className={`px-4 py-2 text-sm ${tab === 'holidays' ? 'border-b-2 border-blue-600 font-medium text-blue-600' : 'text-gray-600'}`}
        >
          Ngày lễ
        </button>
        <button
          onClick={() => setTab('leaveRules')}
          className={`px-4 py-2 text-sm ${tab === 'leaveRules' ? 'border-b-2 border-blue-600 font-medium text-blue-600' : 'text-gray-600'}`}
        >
          Quy tắc nghỉ phép theo thâm niên
        </button>
      </div>

      {tab === 'holidays' && (
        <div className="mt-4">
          <div className="flex justify-end">
            <button
              onClick={() => {
                setHolidayForm(EMPTY_HOLIDAY)
                setShowHolidayForm(true)
              }}
              className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700"
            >
              Thêm ngày lễ
            </button>
          </div>
          <div className="mt-4">
            {loading ? (
              <p className="text-gray-500">Đang tải...</p>
            ) : holidays.length === 0 ? (
              <p className="text-gray-500">Chưa có ngày lễ nào.</p>
            ) : (
              <table className="w-full max-w-xl text-left text-sm">
                <thead>
                  <tr className="text-gray-500">
                    <th className="py-1">Ngày</th>
                    <th className="py-1">Tên</th>
                    <th className="py-1"></th>
                  </tr>
                </thead>
                <tbody>
                  {holidays.map((h) => (
                    <tr key={h.id} className="border-b">
                      <td className="py-1">{h.date}</td>
                      <td className="py-1">{h.name}</td>
                      <td className="py-1 text-right">
                        <button onClick={() => handleDeleteHoliday(h.id)} className="text-red-600 hover:underline">
                          Xóa
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {tab === 'leaveRules' && (
        <div className="mt-4">
          <div className="flex justify-end">
            <button
              onClick={() => {
                setRuleForm(EMPTY_LEAVE_RULE)
                setShowRuleForm(true)
              }}
              className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700"
            >
              Thêm mức
            </button>
          </div>
          <div className="mt-4">
            {loading ? (
              <p className="text-gray-500">Đang tải...</p>
            ) : leaveRules.length === 0 ? (
              <p className="text-gray-500">Chưa có quy tắc nào.</p>
            ) : (
              <table className="w-full max-w-xl text-left text-sm">
                <thead>
                  <tr className="text-gray-500">
                    <th className="py-1">Từ (tháng)</th>
                    <th className="py-1">Đến (tháng)</th>
                    <th className="py-1">Số ngày phép</th>
                    <th className="py-1"></th>
                  </tr>
                </thead>
                <tbody>
                  {leaveRules.map((r) => (
                    <tr key={r.id} className="border-b">
                      <td className="py-1">{r.min_months}</td>
                      <td className="py-1">{r.max_months ?? 'Không giới hạn'}</td>
                      <td className="py-1">{r.leave_days}</td>
                      <td className="py-1 text-right">
                        <button onClick={() => handleDeleteRule(r.id)} className="text-red-600 hover:underline">
                          Xóa
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {showHolidayForm && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/40">
          <div className="w-96 rounded-lg bg-white p-6 shadow-lg">
            <h2 className="text-lg font-semibold">Thêm ngày lễ</h2>
            <form onSubmit={handleCreateHoliday} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-sm text-gray-700">Ngày</label>
                <input
                  required
                  type="date"
                  className="w-full rounded border px-3 py-2"
                  value={holidayForm.date}
                  onChange={(e) =>
                    setHolidayForm({ ...holidayForm, date: e.target.value, year: Number(e.target.value.slice(0, 4)) })
                  }
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-gray-700">Tên ngày lễ</label>
                <input
                  required
                  className="w-full rounded border px-3 py-2"
                  value={holidayForm.name}
                  onChange={(e) => setHolidayForm({ ...holidayForm, name: e.target.value })}
                />
              </div>
              <div className="mt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowHolidayForm(false)}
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

      {showRuleForm && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/40">
          <div className="w-96 rounded-lg bg-white p-6 shadow-lg">
            <h2 className="text-lg font-semibold">Thêm mức nghỉ phép</h2>
            <form onSubmit={handleCreateRule} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-sm text-gray-700">Từ (tháng làm việc)</label>
                <input
                  required
                  type="number"
                  className="w-full rounded border px-3 py-2"
                  value={ruleForm.min_months}
                  onChange={(e) => setRuleForm({ ...ruleForm, min_months: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-gray-700">Đến (tháng, để trống = không giới hạn)</label>
                <input
                  type="number"
                  className="w-full rounded border px-3 py-2"
                  value={ruleForm.max_months ?? ''}
                  onChange={(e) =>
                    setRuleForm({ ...ruleForm, max_months: e.target.value === '' ? null : Number(e.target.value) })
                  }
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-gray-700">Số ngày phép/năm</label>
                <input
                  required
                  type="number"
                  className="w-full rounded border px-3 py-2"
                  value={ruleForm.leave_days}
                  onChange={(e) => setRuleForm({ ...ruleForm, leave_days: Number(e.target.value) })}
                />
              </div>
              <div className="mt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowRuleForm(false)}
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
