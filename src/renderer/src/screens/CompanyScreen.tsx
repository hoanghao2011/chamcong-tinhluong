import { useEffect, useState } from 'react'
import type { CompanySettingsInput } from '../lib/api'
import { useToast } from '../lib/toast'

const EMPTY: CompanySettingsInput = {
  ten_don_vi: '',
  dia_chi: '',
  mst: '',
  dien_thoai: '',
  nguoi_dai_dien_danh_xung: 'Ông',
  nguoi_dai_dien_ten: '',
  nguoi_dai_dien_chuc_vu: '',
  ke_toan_truong: '',
  nguoi_cham_cong: '',
  nguoi_tinh_luong: '',
  nhan_su: '',
  noi_ky: ''
}

const FIELDS: Array<{ key: keyof CompanySettingsInput; label: string }> = [
  { key: 'ten_don_vi', label: 'Tên đơn vị' },
  { key: 'dia_chi', label: 'Địa chỉ' },
  { key: 'mst', label: 'Mã số thuế' },
  { key: 'dien_thoai', label: 'Điện thoại' },
  { key: 'nguoi_dai_dien_danh_xung', label: 'Danh xưng người đại diện' },
  { key: 'nguoi_dai_dien_ten', label: 'Tên người đại diện' },
  { key: 'nguoi_dai_dien_chuc_vu', label: 'Chức vụ người đại diện' },
  { key: 'ke_toan_truong', label: 'Kế toán trưởng' },
  { key: 'nguoi_cham_cong', label: 'Người chấm công' },
  { key: 'nguoi_tinh_luong', label: 'Người tính lương' },
  { key: 'nhan_su', label: 'Nhân sự' },
  { key: 'noi_ky', label: 'Nơi ký' }
]

export function CompanyScreen(): JSX.Element {
  const [form, setForm] = useState<CompanySettingsInput>(EMPTY)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const toast = useToast()

  useEffect(() => {
    window.api.company.get().then((data) => {
      if (data) {
        const { id: _id, ...rest } = data
        setForm(rest)
      }
      setLoading(false)
    })
  }, [])

  async function handleSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    setSaving(true)
    try {
      const result = await window.api.company.update(form)
      if (!result.ok) {
        toast.error(result.error ?? 'Lưu thất bại')
        return
      }
      toast.success('Đã lưu thông tin đơn vị.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <p className="p-8 text-gray-500">Đang tải...</p>

  return (
    <div className="p-8">
      <h1 className="text-2xl font-semibold">Thông tin đơn vị</h1>
      <form onSubmit={handleSubmit} className="mt-6 grid max-w-3xl grid-cols-2 gap-4">
        {FIELDS.map((f) => (
          <div key={f.key} className={f.key === 'ten_don_vi' || f.key === 'dia_chi' ? 'col-span-2' : ''}>
            <label className="mb-1 block text-sm text-gray-700">
              {f.label}
              {(f.key === 'ten_don_vi' || f.key === 'dia_chi') && <span className="text-red-600"> *</span>}
            </label>
            <input
              required={f.key === 'ten_don_vi' || f.key === 'dia_chi'}
              className="w-full rounded border px-3 py-2"
              value={form[f.key]}
              onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
            />
          </div>
        ))}
        <div className="col-span-2 mt-2">
          <button
            type="submit"
            disabled={saving}
            className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {saving ? 'Đang lưu...' : 'Lưu'}
          </button>
        </div>
      </form>
    </div>
  )
}
