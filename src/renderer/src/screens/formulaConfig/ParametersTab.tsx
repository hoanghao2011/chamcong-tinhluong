import { useEffect, useState } from 'react'
import type { Parameter, ParameterInput } from '../../lib/api'
import { useToast } from '../../lib/toast'

const EMPTY: ParameterInput = {
  code: '',
  value: '',
  effective_from: new Date().toISOString().slice(0, 10)
}

export function ParametersTab(): JSX.Element {
  const [params, setParams] = useState<Parameter[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<ParameterInput>(EMPTY)
  const toast = useToast()

  async function refresh(): Promise<void> {
    setLoading(true)
    try {
      setParams(await window.api.parameters.list())
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void refresh()
  }, [])

  async function handleSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    const result = editingId
      ? await window.api.parameters.update(editingId, form)
      : await window.api.parameters.create(form)
    if (!result.ok) {
      toast.error(result.error ?? (editingId ? 'Sửa thất bại' : 'Tạo thất bại'))
      return
    }
    setShowForm(false)
    setEditingId(null)
    setForm(EMPTY)
    await refresh()
  }

  function handleEdit(p: Parameter): void {
    setEditingId(p.id)
    setForm({
      code: p.code,
      value: p.value,
      unit: p.unit ?? undefined,
      effective_from: p.effective_from,
      ghi_chu: p.ghi_chu ?? undefined
    })
    setShowForm(true)
  }

  async function handleDelete(id: string): Promise<void> {
    const result = await window.api.parameters.delete(id)
    if (!result.ok) {
      toast.error(result.error ?? 'Xóa thất bại')
      return
    }
    await refresh()
  }

  // nhom theo code, moi nhom hien thi theo thu tu effective_from giam dan
  const grouped = new Map<string, Parameter[]>()
  for (const p of params) {
    if (!grouped.has(p.code)) grouped.set(p.code, [])
    grouped.get(p.code)!.push(p)
  }

  return (
    <div>
      <div className="flex justify-end">
        <button
          onClick={() => {
            setEditingId(null)
            setForm(EMPTY)
            setShowForm(true)
          }}
          className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700"
        >
          Thêm giá trị tham số
        </button>
      </div>

      <div className="mt-4">
        {loading ? (
          <p className="text-gray-500">Đang tải...</p>
        ) : (
          <table className="w-full table-fixed border-collapse text-left text-sm">
            <colgroup>
              <col className="w-40" />
              <col className="w-28" />
              <col className="w-24" />
              <col className="w-32" />
              <col />
              <col className="w-16" />
            </colgroup>
            <thead>
              <tr className="border-b text-gray-500">
                <th className="py-2 pr-2">Mã tham số</th>
                <th className="py-2 pr-2">Giá trị</th>
                <th className="py-2 pr-2">Đơn vị</th>
                <th className="py-2 pr-2">Hiệu lực từ</th>
                <th className="py-2 pr-2">Ghi chú</th>
                <th className="py-2"></th>
              </tr>
            </thead>
            <tbody>
              {Array.from(grouped.entries()).flatMap(([code, entries]) =>
                entries
                  .sort((a, b) => b.effective_from.localeCompare(a.effective_from))
                  .map((p, i) => (
                    <tr key={p.id} className="border-b align-top">
                      <td className="truncate py-2 pr-2 font-medium">{i === 0 ? code : ''}</td>
                      <td className="truncate py-2 pr-2">{p.value}</td>
                      <td className="truncate py-2 pr-2">{p.unit ?? ''}</td>
                      <td className="py-2 pr-2">{p.effective_from}</td>
                      <td className="truncate py-2 pr-2 text-gray-600">{p.ghi_chu ?? ''}</td>
                      <td className="py-2 text-right">
                        <button onClick={() => handleEdit(p)} className="mr-3 text-blue-600 hover:underline">
                          Sửa
                        </button>
                        <button onClick={() => handleDelete(p.id)} className="text-red-600 hover:underline">
                          Xóa
                        </button>
                      </td>
                    </tr>
                  ))
              )}
            </tbody>
          </table>
        )}
      </div>

      {showForm && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/40">
          <div className="w-96 rounded-lg bg-white p-6 shadow-lg">
            <h2 className="text-lg font-semibold">{editingId ? 'Sửa giá trị tham số' : 'Thêm giá trị tham số'}</h2>
            <form onSubmit={handleSubmit} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-sm text-gray-700">Mã tham số</label>
                <input
                  required
                  disabled={editingId !== null}
                  className="w-full rounded border px-3 py-2 disabled:bg-gray-100 disabled:text-gray-500"
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-gray-700">Giá trị</label>
                <input
                  required
                  className="w-full rounded border px-3 py-2"
                  value={form.value}
                  onChange={(e) => setForm({ ...form, value: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-gray-700">Đơn vị</label>
                <input
                  className="w-full rounded border px-3 py-2"
                  value={form.unit ?? ''}
                  onChange={(e) => setForm({ ...form, unit: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-gray-700">Hiệu lực từ</label>
                <input
                  required
                  type="date"
                  className="w-full rounded border px-3 py-2"
                  value={form.effective_from}
                  onChange={(e) => setForm({ ...form, effective_from: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-gray-700">Ghi chú</label>
                <input
                  className="w-full rounded border px-3 py-2"
                  value={form.ghi_chu ?? ''}
                  onChange={(e) => setForm({ ...form, ghi_chu: e.target.value })}
                />
              </div>
              <div className="mt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowForm(false)
                    setEditingId(null)
                  }}
                  className="rounded px-4 py-2 text-gray-700 hover:bg-gray-100"
                >
                  Hủy
                </button>
                <button type="submit" className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700">
                  {editingId ? 'Lưu thay đổi' : 'Lưu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
