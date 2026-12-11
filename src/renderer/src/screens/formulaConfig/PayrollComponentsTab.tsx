import { useEffect, useState } from 'react'
import type { FormulaVersion, PayrollComponentRow, PayrollComponentInput, DryRunResult } from '../../lib/api'
import { useToast } from '../../lib/toast'

const EMPTY_ROW: PayrollComponentInput = {
  code: '',
  display_name: '',
  formula: '',
  group: 'INCOME',
  sort_order: 0,
  show_in_payroll_table: true,
  show_in_payslip: true,
  round_mode: 'ROUND',
  round_digits: 0
}

export function PayrollComponentsTab(): JSX.Element {
  const [activeVersion, setActiveVersion] = useState<FormulaVersion | null>(null)
  const [versions, setVersions] = useState<FormulaVersion[]>([])
  const [draft, setDraft] = useState<PayrollComponentInput[]>([])
  const [loading, setLoading] = useState(true)
  const [dirty, setDirty] = useState(false)
  const toast = useToast()
  const [dryRunResult, setDryRunResult] = useState<DryRunResult | null>(null)
  const [showSaveForm, setShowSaveForm] = useState(false)
  const [newEffectiveFrom, setNewEffectiveFrom] = useState(new Date().toISOString().slice(0, 10))
  const [newNote, setNewNote] = useState('')
  const [busy, setBusy] = useState(false)

  async function refresh(): Promise<void> {
    setLoading(true)
    try {
      const [active, versionList] = await Promise.all([
        window.api.formula.getActiveVersion(),
        window.api.formula.listVersions()
      ])
      setActiveVersion(active)
      setVersions(versionList)
      if (active) {
        const components = await window.api.formula.listComponents(active.id)
        // Bo id cua ban ghi cu khi nap vao draft - neu giu lai, luc tao phien ban
        // MOI se vo tinh tai su dung id cu (DB tu sinh id moi khi insert), gay loi
        // UNIQUE constraint vi id do van con thuoc ve phien ban cu.
        setDraft(components.map(({ id: _id, ...rest }) => ({ ...rest })))
      }
      setDirty(false)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void refresh()
  }, [])

  function updateRow(index: number, patch: Partial<PayrollComponentInput>): void {
    setDraft(draft.map((r, i) => (i === index ? { ...r, ...patch } : r)))
    setDirty(true)
    setDryRunResult(null)
  }

  function addRow(): void {
    setDraft([...draft, { ...EMPTY_ROW, sort_order: draft.length + 1 }])
    setDirty(true)
  }

  function removeRow(index: number): void {
    setDraft(draft.filter((_, i) => i !== index))
    setDirty(true)
  }

  async function handleDryRun(): Promise<void> {
    setBusy(true)
    try {
      const result = await window.api.formula.dryRun(draft, {}, newEffectiveFrom)
      setDryRunResult(result)
      if (!result.ok) toast.error(result.error ?? 'Chạy thử thất bại')
    } finally {
      setBusy(false)
    }
  }

  function openSaveForm(): void {
    setNewEffectiveFrom(new Date().toISOString().slice(0, 10))
    setNewNote('')
    setShowSaveForm(true)
  }

  async function handleSaveNewVersion(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    setBusy(true)
    try {
      const result = await window.api.formula.createVersion(draft, newEffectiveFrom, newNote || undefined)
      if (!result.ok) {
        toast.error(result.error ?? 'Lưu thất bại')
        return
      }
      toast.success(`Đã tạo phiên bản công thức mới (hiệu lực từ ${newEffectiveFrom}).`)
      setShowSaveForm(false)
      await refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Lưu thất bại')
    } finally {
      setBusy(false)
    }
  }

  if (loading) return <p className="text-gray-500">Đang tải...</p>

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          {activeVersion && (
            <p className="text-sm text-gray-600">
              Phiên bản đang dùng: <strong>v{activeVersion.version_no}</strong> (hiệu lực từ{' '}
              {activeVersion.effective_from}) · Tổng {versions.length} phiên bản
            </p>
          )}
        </div>
        <div className="flex gap-2">
          <button onClick={addRow} className="rounded border px-4 py-2 text-sm hover:bg-gray-50">
            + Thêm khoản lương
          </button>
          <button
            onClick={handleDryRun}
            disabled={busy}
            className="rounded border px-4 py-2 text-sm hover:bg-gray-50 disabled:opacity-50"
          >
            Kiểm tra / Chạy thử
          </button>
          <button
            onClick={openSaveForm}
            disabled={!dirty || busy}
            className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
          >
            Lưu thành phiên bản mới
          </button>
        </div>
      </div>

      {dryRunResult?.ok && (
        <div className="mt-3 rounded bg-green-50 p-3 text-sm text-green-800">
          Công thức hợp lệ. Thứ tự tính: {dryRunResult.steps?.map((s) => s.code).join(' → ')}
        </div>
      )}

      <div className="mt-4 overflow-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b text-gray-500">
              <th className="py-2 pr-2">Mã</th>
              <th className="py-2 pr-2">Tên hiển thị</th>
              <th className="py-2 pr-2">Công thức</th>
              <th className="py-2 pr-2">Nhóm</th>
              <th className="py-2 pr-2">Hiện ở bảng lương</th>
              <th className="py-2 pr-2">Hiện ở phiếu lương</th>
              <th className="py-2 pr-2">Làm tròn</th>
              <th className="py-2 pr-2"></th>
            </tr>
          </thead>
          <tbody>
            {draft.map((row, i) => (
              <tr key={i} className="border-b align-top">
                <td className="py-1 pr-2">
                  <input
                    className="w-28 rounded border px-2 py-1"
                    value={row.code}
                    onChange={(e) => updateRow(i, { code: e.target.value.toUpperCase() })}
                  />
                </td>
                <td className="py-1 pr-2">
                  <input
                    className="w-36 rounded border px-2 py-1"
                    value={row.display_name}
                    onChange={(e) => updateRow(i, { display_name: e.target.value })}
                  />
                </td>
                <td className="py-1 pr-2">
                  <textarea
                    className="w-64 resize-y rounded border px-2 py-1 font-mono text-xs"
                    rows={Math.min(8, Math.max(2, Math.ceil(row.formula.length / 32)))}
                    value={row.formula}
                    onChange={(e) => updateRow(i, { formula: e.target.value })}
                  />
                </td>
                <td className="py-1 pr-2">
                  <select
                    className="rounded border px-2 py-1"
                    value={row.group}
                    onChange={(e) => updateRow(i, { group: e.target.value as never })}
                  >
                    <option value="INCOME">Thu nhập</option>
                    <option value="DEDUCTION">Khấu trừ</option>
                    <option value="INTERMEDIATE">Trung gian</option>
                  </select>
                </td>
                <td className="py-1 pr-2 text-center">
                  <input
                    type="checkbox"
                    checked={row.show_in_payroll_table}
                    onChange={(e) => updateRow(i, { show_in_payroll_table: e.target.checked })}
                  />
                </td>
                <td className="py-1 pr-2 text-center">
                  <input
                    type="checkbox"
                    checked={row.show_in_payslip}
                    onChange={(e) => updateRow(i, { show_in_payslip: e.target.checked })}
                  />
                </td>
                <td className="py-1 pr-2">
                  <select
                    className="rounded border px-2 py-1"
                    value={row.round_mode}
                    onChange={(e) => updateRow(i, { round_mode: e.target.value as never })}
                  >
                    <option value="NONE">Không</option>
                    <option value="ROUND">Làm tròn</option>
                    <option value="ROUNDUP">Làm tròn lên</option>
                    <option value="ROUNDDOWN">Làm tròn xuống</option>
                  </select>
                </td>
                <td className="py-1 pr-2">
                  <button onClick={() => removeRow(i)} className="text-red-600 hover:underline">
                    Xóa
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showSaveForm && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/40">
          <div className="w-96 rounded-lg bg-white p-6 shadow-lg">
            <h2 className="text-lg font-semibold">Lưu thành phiên bản công thức mới</h2>
            <p className="mt-2 text-sm text-gray-600">
              Các kỳ lương đã khóa trước đây sẽ không bị ảnh hưởng (vẫn dùng công thức cũ).
            </p>
            <form onSubmit={handleSaveNewVersion} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-sm text-gray-700">Hiệu lực từ</label>
                <input
                  required
                  type="date"
                  className="w-full rounded border px-3 py-2"
                  value={newEffectiveFrom}
                  onChange={(e) => setNewEffectiveFrom(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-gray-700">Ghi chú</label>
                <input
                  className="w-full rounded border px-3 py-2"
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                />
              </div>
              <div className="mt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowSaveForm(false)}
                  className="rounded px-4 py-2 text-gray-700 hover:bg-gray-100"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {busy ? 'Đang lưu...' : 'Lưu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
