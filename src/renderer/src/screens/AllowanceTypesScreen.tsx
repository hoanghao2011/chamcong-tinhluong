import { useEffect, useState } from 'react'
import type { AllowanceType, AllowanceTypeInput } from '../lib/api'
import { useToast } from '../lib/toast'
import { NumberInput } from '../components/NumberInput'

const EMPTY_FORM: AllowanceTypeInput = {
  code: '',
  name: '',
  include_in_total_salary: true,
  is_tax_exempt: false,
  sort_order: 0,
  default_amount: 0
}

export function AllowanceTypesScreen(): JSX.Element {
  const [types, setTypes] = useState<AllowanceType[]>([])
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState<AllowanceTypeInput>(EMPTY_FORM)
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const toast = useToast()

  async function refresh(): Promise<void> {
    setLoading(true)
    try {
      setTypes(await window.api.allowanceTypes.list({ includeInactive: true }))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void refresh()
  }, [])

  async function handleSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    try {
      const result = editingId
        ? await window.api.allowanceTypes.update(editingId, form)
        : await window.api.allowanceTypes.create(form)
      if (!result.ok) {
        toast.error(result.error ?? (editingId ? 'Sửa thất bại' : 'Tạo thất bại'))
        return
      }
      setForm(EMPTY_FORM)
      setEditingId(null)
      setShowForm(false)
      await refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : editingId ? 'Sửa thất bại' : 'Tạo thất bại')
    }
  }

  function handleEdit(type: AllowanceType): void {
    setEditingId(type.id)
    setForm({
      code: type.code,
      name: type.name,
      include_in_total_salary: type.include_in_total_salary,
      is_tax_exempt: type.is_tax_exempt,
      sort_order: type.sort_order,
      default_amount: type.default_amount
    })
    setShowForm(true)
  }

  async function toggleActive(type: AllowanceType): Promise<void> {
    const result = await window.api.allowanceTypes.setActive(type.id, !type.is_active)
    if (!result.ok) {
      toast.error(result.error ?? 'Thao tác thất bại')
      return
    }
    await refresh()
  }

  return (
    <div className="p-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Danh mục phụ cấp</h1>
        <button
          onClick={() => {
            if (showForm) {
              setShowForm(false)
            } else {
              setForm(EMPTY_FORM)
              setEditingId(null)
              setShowForm(true)
            }
          }}
          className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700"
        >
          {showForm ? 'Đóng' : 'Thêm loại phụ cấp'}
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="mt-4 max-w-xl space-y-3 rounded border bg-gray-50 p-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-sm text-gray-700">Mã</label>
              <input
                required
                disabled={editingId !== null}
                className="w-full rounded border px-3 py-2 disabled:bg-gray-100 disabled:text-gray-500"
                value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm text-gray-700">Tên hiển thị</label>
              <input
                required
                className="w-full rounded border px-3 py-2"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-sm text-gray-700">Mức mặc định (đồng)</label>
            <NumberInput
              className="w-full rounded border px-3 py-2"
              value={form.default_amount ?? 0}
              onChange={(v) => setForm({ ...form, default_amount: v ?? 0 })}
            />
            <p className="mt-1 text-xs text-gray-500">
              Khi thêm khoản phụ cấp này cho nhân viên, số tiền sẽ tự điền theo mức này (vẫn sửa được).
            </p>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.include_in_total_salary}
              onChange={(e) => setForm({ ...form, include_in_total_salary: e.target.checked })}
            />
            Tính vào tổng lương
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.is_tax_exempt}
              onChange={(e) => setForm({ ...form, is_tax_exempt: e.target.checked })}
            />
            Miễn thuế TNCN
          </label>
          <button type="submit" className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700">
            {editingId ? 'Lưu thay đổi' : 'Lưu'}
          </button>
        </form>
      )}

      <div className="mt-6">
        {loading ? (
          <p className="text-gray-500">Đang tải...</p>
        ) : (
          <table className="w-full max-w-3xl border-collapse text-left text-sm">
            <thead>
              <tr className="border-b text-gray-500">
                <th className="py-2">Mã</th>
                <th className="py-2">Tên</th>
                <th className="py-2">Mức mặc định</th>
                <th className="py-2">Tính vào tổng lương</th>
                <th className="py-2">Miễn thuế</th>
                <th className="py-2">Trạng thái</th>
                <th className="py-2"></th>
              </tr>
            </thead>
            <tbody>
              {types.map((t) => (
                <tr key={t.id} className={`border-b ${!t.is_active ? 'text-gray-400' : ''}`}>
                  <td className="py-2">{t.code}</td>
                  <td className="py-2">{t.name}</td>
                  <td className="py-2">{t.default_amount.toLocaleString('vi-VN')}</td>
                  <td className="py-2">{t.include_in_total_salary ? 'Có' : 'Không'}</td>
                  <td className="py-2">{t.is_tax_exempt ? 'Có' : 'Không'}</td>
                  <td className="py-2">{t.is_active ? 'Đang dùng' : 'Ngừng dùng'}</td>
                  <td className="py-2 text-right">
                    <button onClick={() => handleEdit(t)} className="mr-3 text-blue-600 hover:underline">
                      Sửa
                    </button>
                    <button onClick={() => toggleActive(t)} className="text-blue-600 hover:underline">
                      {t.is_active ? 'Ngừng dùng' : 'Kích hoạt lại'}
                    </button>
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
