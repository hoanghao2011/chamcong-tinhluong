import { useEffect, useState } from 'react'
import type { Employee, EmployeeInput, AllowanceType, EmployeeAllowanceRow, EmployeeAllowanceInput } from '../lib/api'
import { useToast } from '../lib/toast'
import { NumberInput } from '../components/NumberInput'

const EMPTY_FORM: EmployeeInput = {
  full_name: '',
  hired_date: new Date().toISOString().slice(0, 10),
  employment_type: 'AUTO',
  participate_insurance: true,
  dependents_count: 0
}

export function EmployeesScreen(): JSX.Element {
  const [employees, setEmployees] = useState<Employee[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [editing, setEditing] = useState<Employee | null>(null)
  const [form, setForm] = useState<EmployeeInput>(EMPTY_FORM)
  const [showForm, setShowForm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [allowanceEmployee, setAllowanceEmployee] = useState<Employee | null>(null)
  const toast = useToast()

  async function refresh(searchText = search): Promise<void> {
    setLoading(true)
    try {
      setEmployees(await window.api.employees.list({ search: searchText }))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void refresh('')
  }, [])

  function openCreateForm(): void {
    setEditing(null)
    setForm(EMPTY_FORM)
    setShowForm(true)
  }

  function openEditForm(emp: Employee): void {
    setEditing(emp)
    setForm({
      full_name: emp.full_name,
      gender: emp.gender ?? undefined,
      dob: emp.dob ?? undefined,
      phone: emp.phone ?? undefined,
      position: emp.position ?? undefined,
      department: emp.department ?? undefined,
      hired_date: emp.hired_date,
      employment_type: emp.employment_type,
      participate_insurance: emp.participate_insurance,
      dependents_count: emp.dependents_count,
      tax_code: emp.tax_code ?? undefined,
      social_insurance_no: emp.social_insurance_no ?? undefined,
      bank_account_encrypted: emp.bank_account_encrypted ?? undefined,
      bank_name: emp.bank_name ?? undefined,
      bank_branch: emp.bank_branch ?? undefined,
      permanent_address: emp.permanent_address ?? undefined,
      contact_address: emp.contact_address ?? undefined,
      id_card_encrypted: emp.id_card_encrypted ?? undefined,
      id_card_issue_date: emp.id_card_issue_date ?? undefined,
      id_card_issue_place: emp.id_card_issue_place ?? undefined,
      cu_tru: emp.cu_tru,
      co_cam_ket_08: emp.co_cam_ket_08
    })
    setShowForm(true)
  }

  async function handleSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    setBusy(true)
    try {
      const result = editing
        ? await window.api.employees.update(editing.id, form)
        : await window.api.employees.create(form)
      if (!result.ok) {
        toast.error(result.error ?? 'Lưu thất bại')
        return
      }
      setShowForm(false)
      await refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Lưu thất bại')
    } finally {
      setBusy(false)
    }
  }

  async function handleResign(emp: Employee): Promise<void> {
    const result = await window.api.employees.setResigned(emp.id, new Date().toISOString().slice(0, 10))
    if (!result.ok) {
      toast.error(result.error ?? 'Thao tác thất bại')
      return
    }
    await refresh()
  }

  async function handleExport(): Promise<void> {
    const result = await window.api.employees.exportExcel()
    if (result.ok && result.filePath) toast.success(`Đã xuất file: ${result.filePath}`)
  }

  async function handleExportTemplate(): Promise<void> {
    const result = await window.api.employees.exportExcelTemplate()
    if (result.ok && result.filePath) toast.success(`Đã lưu mẫu: ${result.filePath}`)
  }

  async function handleImport(): Promise<void> {
    const result = await window.api.employees.importExcel()
    if (!result.ok) return
    const created = result.results.filter((r) => r.action === 'created').length
    const updated = result.results.filter((r) => r.action === 'updated').length
    let text = `Nhập xong: ${created} thêm mới, ${updated} cập nhật.`
    if (result.errors.length > 0) {
      text += ` ${result.errors.length} dòng lỗi: ${result.errors.map((e) => `dòng ${e.row} (${e.error})`).join('; ')}`
      toast.error(text)
    } else {
      toast.success(text)
    }
    await refresh()
  }

  return (
    <div className="p-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Nhân viên</h1>
        <div className="flex gap-2">
          <button onClick={handleExportTemplate} className="rounded border px-3 py-2 text-sm hover:bg-gray-50">
            Tải mẫu Excel
          </button>
          <button onClick={handleImport} className="rounded border px-3 py-2 text-sm hover:bg-gray-50">
            Nhập từ Excel
          </button>
          <button onClick={handleExport} className="rounded border px-3 py-2 text-sm hover:bg-gray-50">
            Xuất Excel
          </button>
          <button onClick={openCreateForm} className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700">
            Thêm nhân viên
          </button>
        </div>
      </div>

      <div className="mt-4">
        <input
          placeholder="Tìm theo mã hoặc tên..."
          className="w-80 rounded border px-3 py-2"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value)
            void refresh(e.target.value)
          }}
        />
      </div>

      <div className="mt-4">
        {loading ? (
          <p className="text-gray-500">Đang tải...</p>
        ) : employees.length === 0 ? (
          <p className="text-gray-500">Chưa có nhân viên nào.</p>
        ) : (
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b text-gray-500">
                <th className="py-2">Mã NV</th>
                <th className="py-2">Họ tên</th>
                <th className="py-2">Chức vụ</th>
                <th className="py-2">Phòng ban</th>
                <th className="py-2">Ngày vào làm</th>
                <th className="py-2">Loại HĐ</th>
                <th className="py-2"></th>
              </tr>
            </thead>
            <tbody>
              {employees.map((emp) => (
                <tr key={emp.id} className="border-b">
                  <td className="py-2">{emp.employee_code}</td>
                  <td className="py-2">{emp.full_name}</td>
                  <td className="py-2">{emp.position ?? ''}</td>
                  <td className="py-2">{emp.department ?? ''}</td>
                  <td className="py-2">{emp.hired_date}</td>
                  <td className="py-2">{emp.employment_type}</td>
                  <td className="py-2 text-right">
                    <button onClick={() => openEditForm(emp)} className="mr-3 text-blue-600 hover:underline">
                      Sửa
                    </button>
                    <button onClick={() => setAllowanceEmployee(emp)} className="mr-3 text-blue-600 hover:underline">
                      Phụ cấp
                    </button>
                    <button onClick={() => handleResign(emp)} className="text-red-600 hover:underline">
                      Nghỉ việc
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showForm && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/40 p-8">
          <div className="max-h-full w-full max-w-2xl overflow-auto rounded-lg bg-white p-6 shadow-lg">
            <h2 className="text-lg font-semibold">{editing ? 'Sửa thông tin nhân viên' : 'Thêm nhân viên'}</h2>
            <form onSubmit={handleSubmit} className="mt-4 grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="mb-1 block text-sm text-gray-700">Họ tên *</label>
                <input
                  required
                  className="w-full rounded border px-3 py-2"
                  value={form.full_name}
                  onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-gray-700">Giới tính</label>
                <select
                  className="w-full rounded border px-3 py-2"
                  value={form.gender ?? ''}
                  onChange={(e) => setForm({ ...form, gender: (e.target.value || undefined) as never })}
                >
                  <option value="">-- Chọn --</option>
                  <option value="NAM">Nam</option>
                  <option value="NU">Nữ</option>
                  <option value="KHAC">Khác</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm text-gray-700">Ngày sinh</label>
                <input
                  type="date"
                  className="w-full rounded border px-3 py-2"
                  value={form.dob ?? ''}
                  onChange={(e) => setForm({ ...form, dob: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-gray-700">Điện thoại</label>
                <input
                  className="w-full rounded border px-3 py-2"
                  value={form.phone ?? ''}
                  onChange={(e) => setForm({ ...form, phone: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-gray-700">Chức vụ</label>
                <input
                  className="w-full rounded border px-3 py-2"
                  value={form.position ?? ''}
                  onChange={(e) => setForm({ ...form, position: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-gray-700">Phòng ban</label>
                <input
                  className="w-full rounded border px-3 py-2"
                  value={form.department ?? ''}
                  onChange={(e) => setForm({ ...form, department: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-gray-700">Ngày vào làm *</label>
                <input
                  required
                  type="date"
                  className="w-full rounded border px-3 py-2"
                  value={form.hired_date}
                  onChange={(e) => setForm({ ...form, hired_date: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-gray-700">Loại hợp đồng</label>
                <select
                  className="w-full rounded border px-3 py-2"
                  value={form.employment_type}
                  onChange={(e) => setForm({ ...form, employment_type: e.target.value as never })}
                >
                  <option value="AUTO">Tự động</option>
                  <option value="OFFICIAL">Chính thức</option>
                  <option value="PROBATION">Thử việc</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm text-gray-700">Số người phụ thuộc</label>
                <NumberInput
                  min={0}
                  className="w-full rounded border px-3 py-2"
                  value={form.dependents_count ?? 0}
                  onChange={(v) => setForm({ ...form, dependents_count: v ?? 0 })}
                />
              </div>
              <label className="col-span-2 flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.participate_insurance ?? true}
                  onChange={(e) => setForm({ ...form, participate_insurance: e.target.checked })}
                />
                Tham gia bảo hiểm xã hội
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.cu_tru ?? true}
                  onChange={(e) => setForm({ ...form, cu_tru: e.target.checked })}
                />
                Cư trú thuế (bỏ chọn nếu cá nhân không cư trú, thuế 20%)
              </label>
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={form.co_cam_ket_08 ?? false}
                  onChange={(e) => setForm({ ...form, co_cam_ket_08: e.target.checked })}
                />
                Có cam kết 08/CK-TNCN (không khấu trừ 10%)
              </label>

              <div className="col-span-2 mt-2 border-t pt-3 text-sm font-medium text-gray-600">
                Giấy tờ &amp; địa chỉ
              </div>
              <div>
                <label className="mb-1 block text-sm text-gray-700">Số CCCD/CMND</label>
                <input
                  className="w-full rounded border px-3 py-2"
                  value={form.id_card_encrypted ?? ''}
                  onChange={(e) => setForm({ ...form, id_card_encrypted: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-gray-700">Ngày cấp CCCD</label>
                <input
                  type="date"
                  className="w-full rounded border px-3 py-2"
                  value={form.id_card_issue_date ?? ''}
                  onChange={(e) => setForm({ ...form, id_card_issue_date: e.target.value })}
                />
              </div>
              <div className="col-span-2">
                <label className="mb-1 block text-sm text-gray-700">Nơi cấp CCCD</label>
                <input
                  className="w-full rounded border px-3 py-2"
                  value={form.id_card_issue_place ?? ''}
                  onChange={(e) => setForm({ ...form, id_card_issue_place: e.target.value })}
                />
              </div>
              <div className="col-span-2">
                <label className="mb-1 block text-sm text-gray-700">Địa chỉ thường trú</label>
                <input
                  className="w-full rounded border px-3 py-2"
                  value={form.permanent_address ?? ''}
                  onChange={(e) => setForm({ ...form, permanent_address: e.target.value })}
                />
              </div>
              <div className="col-span-2">
                <label className="mb-1 block text-sm text-gray-700">Địa chỉ liên hệ</label>
                <input
                  className="w-full rounded border px-3 py-2"
                  value={form.contact_address ?? ''}
                  onChange={(e) => setForm({ ...form, contact_address: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-gray-700">Mã số thuế</label>
                <input
                  className="w-full rounded border px-3 py-2"
                  value={form.tax_code ?? ''}
                  onChange={(e) => setForm({ ...form, tax_code: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-gray-700">Số sổ BHXH</label>
                <input
                  className="w-full rounded border px-3 py-2"
                  value={form.social_insurance_no ?? ''}
                  onChange={(e) => setForm({ ...form, social_insurance_no: e.target.value })}
                />
              </div>

              <div className="col-span-2 mt-2 border-t pt-3 text-sm font-medium text-gray-600">
                Tài khoản ngân hàng
              </div>
              <div>
                <label className="mb-1 block text-sm text-gray-700">Số tài khoản</label>
                <input
                  className="w-full rounded border px-3 py-2"
                  value={form.bank_account_encrypted ?? ''}
                  onChange={(e) => setForm({ ...form, bank_account_encrypted: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-gray-700">Ngân hàng</label>
                <input
                  className="w-full rounded border px-3 py-2"
                  value={form.bank_name ?? ''}
                  onChange={(e) => setForm({ ...form, bank_name: e.target.value })}
                />
              </div>
              <div className="col-span-2">
                <label className="mb-1 block text-sm text-gray-700">Chi nhánh</label>
                <input
                  className="w-full rounded border px-3 py-2"
                  value={form.bank_branch ?? ''}
                  onChange={(e) => setForm({ ...form, bank_branch: e.target.value })}
                />
              </div>

              <div className="col-span-2 mt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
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

      {allowanceEmployee && (
        <EmployeeAllowancesModal employee={allowanceEmployee} onClose={() => setAllowanceEmployee(null)} />
      )}
    </div>
  )
}

const EMPTY_ALLOWANCE_FORM: EmployeeAllowanceInput = {
  allowance_type_code: '',
  amount: 0,
  effective_from: new Date().toISOString().slice(0, 10)
}

function EmployeeAllowancesModal({ employee, onClose }: { employee: Employee; onClose: () => void }): JSX.Element {
  const [rows, setRows] = useState<EmployeeAllowanceRow[]>([])
  const [types, setTypes] = useState<AllowanceType[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState<EmployeeAllowanceInput>(EMPTY_ALLOWANCE_FORM)
  const [splitBusy, setSplitBusy] = useState(false)
  const [agreedSalary, setAgreedSalary] = useState(0)
  const [baseSalary, setBaseSalary] = useState(0)
  const [splitEffectiveFrom, setSplitEffectiveFrom] = useState(new Date().toISOString().slice(0, 10))
  const toast = useToast()

  async function refresh(): Promise<void> {
    setLoading(true)
    try {
      const [allowanceRows, allowanceTypes] = await Promise.all([
        window.api.employeeAllowances.list(employee.id),
        window.api.allowanceTypes.list()
      ])
      setRows(allowanceRows)
      setTypes(allowanceTypes)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void refresh()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [employee.id])

  function openForm(): void {
    const firstType = types[0]
    setEditingId(null)
    setForm({
      ...EMPTY_ALLOWANCE_FORM,
      allowance_type_code: firstType?.code ?? '',
      amount: firstType?.default_amount ?? 0
    })
    setShowForm(true)
  }

  function handleEdit(row: EmployeeAllowanceRow): void {
    setEditingId(row.id)
    setForm({
      allowance_type_code: row.allowance_type_code,
      amount: row.amount,
      effective_from: row.effective_from,
      contract_appendix_id: row.contract_appendix_id ?? undefined
    })
    setShowForm(true)
  }

  function handleAllowanceTypeChange(code: string): void {
    const type = types.find((t) => t.code === code)
    setForm({ ...form, allowance_type_code: code, amount: type?.default_amount ?? form.amount })
  }

  async function handleApplySplit(): Promise<void> {
    if (agreedSalary <= 0) {
      toast.error('Vui lòng nhập lương thỏa thuận lớn hơn 0')
      return
    }
    if (baseSalary < 0 || baseSalary > agreedSalary) {
      toast.error('Lương CB/BHXH không hợp lệ (phải từ 0 đến lương thỏa thuận)')
      return
    }
    const confirmed = window.confirm(
      `Sẽ tính lại toàn bộ 8 khoản phụ cấp (Lương chính, Cơm, Đồng phục, Điện thoại, Đi lại, Lương công việc, ` +
        `Trách nhiệm, Nhà ở) theo lương thỏa thuận ${agreedSalary.toLocaleString('vi-VN')}đ, hiệu lực từ ` +
        `${splitEffectiveFrom}. Các khoản đã sửa tay trước đó (nếu có) cũng sẽ bị ghi đè bằng giá trị tự tính. ` +
        `Xác nhận tiếp tục?`
    )
    if (!confirmed) return

    setSplitBusy(true)
    try {
      const result = await window.api.employeeAllowances.applyAgreedSalarySplit(
        employee.id,
        agreedSalary,
        baseSalary,
        splitEffectiveFrom
      )
      if (!result.ok) {
        toast.error(result.error ?? 'Chia lương thất bại')
        return
      }
      toast.success('Đã chia lương thỏa thuận thành các khoản phụ cấp')
      await refresh()
    } finally {
      setSplitBusy(false)
    }
  }

  async function handleSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    const result = editingId
      ? await window.api.employeeAllowances.update(editingId, form)
      : await window.api.employeeAllowances.set(employee.id, form)
    if (!result.ok) {
      toast.error(result.error ?? (editingId ? 'Sửa thất bại' : 'Lưu thất bại'))
      return
    }
    setShowForm(false)
    setEditingId(null)
    await refresh()
  }

  async function handleDelete(id: string): Promise<void> {
    const result = await window.api.employeeAllowances.delete(id)
    if (!result.ok) {
      toast.error(result.error ?? 'Xóa thất bại')
      return
    }
    await refresh()
  }

  // nhom theo loai phu cap, moi nhom sap xep theo hieu luc giam dan
  const grouped = new Map<string, EmployeeAllowanceRow[]>()
  for (const r of rows) {
    if (!grouped.has(r.allowance_type_code)) grouped.set(r.allowance_type_code, [])
    grouped.get(r.allowance_type_code)!.push(r)
  }

  // Tong dang hieu luc: voi moi loai, lay dong co effective_from moi nhat nhung <= hom nay.
  const today = new Date().toISOString().slice(0, 10)
  let currentTotal = 0
  for (const entries of grouped.values()) {
    const current = entries
      .filter((r) => r.effective_from <= today)
      .sort((a, b) => b.effective_from.localeCompare(a.effective_from))[0]
    if (current) currentTotal += current.amount
  }

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-black/40 p-8">
      <div className="max-h-full w-full max-w-xl overflow-auto rounded-lg bg-white p-6 shadow-lg">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">
            Phụ cấp - {employee.employee_code} {employee.full_name}
          </h2>
          <button onClick={openForm} className="rounded bg-blue-600 px-3 py-2 text-sm text-white hover:bg-blue-700">
            Thêm khoản
          </button>
        </div>

        {!loading && grouped.size > 0 && (
          <p className="mt-2 text-sm text-gray-600">
            Tổng đang hiệu lực: <span className="font-medium">{currentTotal.toLocaleString('vi-VN')}</span> đồng
          </p>
        )}

        <div className="mt-4 rounded border bg-blue-50 p-4">
          <h3 className="font-medium">Tự động chia lương thỏa thuận</h3>
          <p className="mt-1 text-xs text-gray-600">
            Nhập lương thỏa thuận (tổng) và lương CB/BHXH, hệ thống tự chia phần còn lại vào Cơm, Đồng phục, Điện
            thoại, Đi lại, Lương công việc, Trách nhiệm theo mức trần cấu hình ở Tham số; phần dư cuối cùng vào
            Nhà ở.
          </p>
          <div className="mt-3 grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-sm text-gray-700">Lương thỏa thuận</label>
              <NumberInput
                className="w-full rounded border px-3 py-2"
                value={agreedSalary}
                onChange={(v) => setAgreedSalary(v ?? 0)}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm text-gray-700">Lương CB/BHXH</label>
              <NumberInput
                className="w-full rounded border px-3 py-2"
                value={baseSalary}
                onChange={(v) => setBaseSalary(v ?? 0)}
              />
            </div>
            <div>
              <label className="mb-1 block text-sm text-gray-700">Hiệu lực từ</label>
              <input
                type="date"
                className="w-full rounded border px-3 py-2"
                value={splitEffectiveFrom}
                onChange={(e) => setSplitEffectiveFrom(e.target.value)}
              />
            </div>
          </div>
          <button
            onClick={handleApplySplit}
            disabled={splitBusy}
            className="mt-3 rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {splitBusy ? 'Đang xử lý...' : 'Tự động chia phụ cấp'}
          </button>
        </div>

        <div className="mt-4">
          {loading ? (
            <p className="text-gray-500">Đang tải...</p>
          ) : grouped.size === 0 ? (
            <p className="text-gray-500">Chưa có khoản phụ cấp nào.</p>
          ) : (
            Array.from(grouped.entries()).map(([code, entries]) => (
              <div key={code} className="mb-3">
                <h3 className="font-medium">{entries[0].allowance_type_name}</h3>
                <table className="mt-1 w-full text-left text-sm">
                  <thead>
                    <tr className="text-gray-500">
                      <th className="py-1">Số tiền</th>
                      <th className="py-1">Hiệu lực từ</th>
                      <th className="py-1"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {entries
                      .sort((a, b) => b.effective_from.localeCompare(a.effective_from))
                      .map((r) => (
                        <tr key={r.id} className="border-b">
                          <td className="py-1">{r.amount.toLocaleString('vi-VN')}</td>
                          <td className="py-1">{r.effective_from}</td>
                          <td className="py-1 text-right">
                            <button onClick={() => handleEdit(r)} className="mr-3 text-blue-600 hover:underline">
                              Sửa
                            </button>
                            <button onClick={() => handleDelete(r.id)} className="text-red-600 hover:underline">
                              Xóa
                            </button>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            ))
          )}
        </div>

        {showForm && (
          <div className="mt-4 rounded border bg-gray-50 p-4">
            <h3 className="font-medium">{editingId ? 'Sửa khoản phụ cấp' : 'Thêm khoản phụ cấp'}</h3>
            <form onSubmit={handleSubmit} className="mt-3 space-y-3">
              <div>
                <label className="mb-1 block text-sm text-gray-700">Loại phụ cấp</label>
                <select
                  disabled={editingId !== null}
                  className="w-full rounded border px-3 py-2 disabled:bg-gray-100 disabled:text-gray-500"
                  value={form.allowance_type_code}
                  onChange={(e) => handleAllowanceTypeChange(e.target.value)}
                >
                  {types.map((t) => (
                    <option key={t.code} value={t.code}>
                      {t.name} ({t.code})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm text-gray-700">Số tiền</label>
                <NumberInput
                  className="w-full rounded border px-3 py-2"
                  value={form.amount}
                  onChange={(v) => setForm({ ...form, amount: v ?? 0 })}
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
              <div className="flex justify-end gap-2">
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
        )}

        <div className="mt-4 flex justify-end">
          <button onClick={onClose} className="rounded px-4 py-2 text-gray-700 hover:bg-gray-100">
            Đóng
          </button>
        </div>
      </div>
    </div>
  )
}
