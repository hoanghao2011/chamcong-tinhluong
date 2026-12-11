import { useEffect, useState } from 'react'
import type { TaxBracketRow, TaxBracketInput } from '../../lib/api'
import { useToast } from '../../lib/toast'

export function TaxBracketsTab(): JSX.Element {
  const [brackets, setBrackets] = useState<TaxBracketRow[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [effectiveFrom, setEffectiveFrom] = useState(new Date().toISOString().slice(0, 10))
  const [draftRows, setDraftRows] = useState<TaxBracketInput[]>([])
  const toast = useToast()

  async function refresh(): Promise<void> {
    setLoading(true)
    try {
      setBrackets(await window.api.taxBrackets.list())
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void refresh()
  }, [])

  const grouped = new Map<string, TaxBracketRow[]>()
  for (const b of brackets) {
    if (!grouped.has(b.effective_from)) grouped.set(b.effective_from, [])
    grouped.get(b.effective_from)!.push(b)
  }

  function openForm(): void {
    setEffectiveFrom(new Date().toISOString().slice(0, 10))
    setDraftRows([{ effective_from: '', bac: 1, muc_tran: 0, thue_suat: '5', tru_nhanh: 0 }])
    setShowForm(true)
  }

  function addRow(): void {
    setDraftRows([
      ...draftRows,
      { effective_from: '', bac: draftRows.length + 1, muc_tran: null, thue_suat: '5', tru_nhanh: 0 }
    ])
  }

  function removeRow(index: number): void {
    setDraftRows(draftRows.filter((_, i) => i !== index))
  }

  function updateRow(index: number, patch: Partial<TaxBracketInput>): void {
    setDraftRows(draftRows.map((r, i) => (i === index ? { ...r, ...patch } : r)))
  }

  async function handleSave(): Promise<void> {
    if (draftRows.length === 0) {
      toast.error('Cần ít nhất 1 bậc thuế')
      return
    }
    const brackets = draftRows.map((r) => ({ ...r, effective_from: effectiveFrom }))
    const result = await window.api.taxBrackets.replaceForDate(effectiveFrom, brackets)
    if (!result.ok) {
      toast.error(result.error ?? 'Lưu thất bại')
      return
    }
    setShowForm(false)
    await refresh()
  }

  async function handleDeleteGroup(date: string): Promise<void> {
    const result = await window.api.taxBrackets.deleteForDate(date)
    if (!result.ok) {
      toast.error(result.error ?? 'Xóa thất bại')
      return
    }
    await refresh()
  }

  return (
    <div>
      <div className="flex justify-end">
        <button onClick={openForm} className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700">
          Thêm biểu thuế mới
        </button>
      </div>

      <div className="mt-4">
        {loading ? (
          <p className="text-gray-500">Đang tải...</p>
        ) : (
          Array.from(grouped.entries())
            .sort((a, b) => b[0].localeCompare(a[0]))
            .map(([date, rows]) => (
              <div key={date} className="mb-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-medium">Hiệu lực từ {date}</h3>
                  <button onClick={() => handleDeleteGroup(date)} className="text-sm text-red-600 hover:underline">
                    Xóa biểu thuế này
                  </button>
                </div>
                <table className="mt-1 w-full max-w-2xl text-left text-sm">
                  <thead>
                    <tr className="text-gray-500">
                      <th className="py-1">Bậc</th>
                      <th className="py-1">Mức trần</th>
                      <th className="py-1">Thuế suất (%)</th>
                      <th className="py-1">Trừ nhanh</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows
                      .sort((a, b) => a.bac - b.bac)
                      .map((b) => (
                        <tr key={b.id} className="border-b">
                          <td className="py-1">{b.bac}</td>
                          <td className="py-1">{b.muc_tran === null ? 'Không giới hạn' : b.muc_tran.toLocaleString('vi-VN')}</td>
                          <td className="py-1">{b.thue_suat}</td>
                          <td className="py-1">{b.tru_nhanh.toLocaleString('vi-VN')}</td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            ))
        )}
      </div>

      {showForm && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/40">
          <div className="max-h-full w-[600px] overflow-auto rounded-lg bg-white p-6 shadow-lg">
            <h2 className="text-lg font-semibold">Thêm biểu thuế mới</h2>
            <div className="mt-4">
              <label className="mb-1 block text-sm text-gray-700">Hiệu lực từ</label>
              <input
                type="date"
                className="rounded border px-3 py-2"
                value={effectiveFrom}
                onChange={(e) => setEffectiveFrom(e.target.value)}
              />
            </div>

            <table className="mt-4 w-full text-left text-sm">
              <thead>
                <tr className="text-gray-500">
                  <th className="py-1">Bậc</th>
                  <th className="py-1">Mức trần (để trống = không giới hạn)</th>
                  <th className="py-1">Thuế suất (%)</th>
                  <th className="py-1">Trừ nhanh</th>
                  <th className="py-1"></th>
                </tr>
              </thead>
              <tbody>
                {draftRows.map((row, i) => (
                  <tr key={i}>
                    <td className="py-1">
                      <input
                        type="number"
                        className="w-16 rounded border px-2 py-1"
                        value={row.bac}
                        onChange={(e) => updateRow(i, { bac: Number(e.target.value) })}
                      />
                    </td>
                    <td className="py-1">
                      <input
                        type="number"
                        className="w-32 rounded border px-2 py-1"
                        value={row.muc_tran ?? ''}
                        onChange={(e) =>
                          updateRow(i, { muc_tran: e.target.value === '' ? null : Number(e.target.value) })
                        }
                      />
                    </td>
                    <td className="py-1">
                      <input
                        className="w-20 rounded border px-2 py-1"
                        value={row.thue_suat}
                        onChange={(e) => updateRow(i, { thue_suat: e.target.value })}
                      />
                    </td>
                    <td className="py-1">
                      <input
                        type="number"
                        className="w-28 rounded border px-2 py-1"
                        value={row.tru_nhanh}
                        onChange={(e) => updateRow(i, { tru_nhanh: Number(e.target.value) })}
                      />
                    </td>
                    <td className="py-1">
                      <button onClick={() => removeRow(i)} className="text-red-600 hover:underline">
                        Xóa
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <button onClick={addRow} className="mt-2 text-sm text-blue-600 hover:underline">
              + Thêm bậc
            </button>

            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => setShowForm(false)}
                className="rounded px-4 py-2 text-gray-700 hover:bg-gray-100"
              >
                Hủy
              </button>
              <button onClick={handleSave} className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700">
                Lưu
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
