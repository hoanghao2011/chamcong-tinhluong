import { useEffect, useState } from 'react'
import type { UserRow, PermissionEntry, PermissionModule, UserRole } from '../lib/api'
import { useToast } from '../lib/toast'

const MODULE_LABELS: Record<PermissionModule, string> = {
  attendance: 'Chấm công',
  employees: 'Nhân viên',
  leave: 'Nghỉ phép',
  advances: 'Tạm ứng / Hoa hồng',
  payroll: 'Bảng lương',
  insurance: 'Bảo hiểm',
  payslip: 'Phiếu lương',
  contract: 'Hợp đồng',
  tax: 'Thuế',
  formula: 'Cấu hình công thức',
  settings: 'Cài đặt'
}

export function UsersScreen(): JSX.Element {
  const [users, setUsers] = useState<UserRow[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreateForm, setShowCreateForm] = useState(false)
  const [username, setUsername] = useState('')
  const [fullName, setFullName] = useState('')
  const [role, setRole] = useState<UserRole>('STAFF')
  const toast = useToast()
  const [permUser, setPermUser] = useState<UserRow | null>(null)
  const [permissions, setPermissions] = useState<PermissionEntry[]>([])

  async function refresh(): Promise<void> {
    setLoading(true)
    try {
      setUsers(await window.api.users.list())
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void refresh()
  }, [])

  function openCreateForm(): void {
    setUsername('')
    setFullName('')
    setRole('STAFF')
    setShowCreateForm(true)
  }

  async function handleCreate(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    const result = await window.api.users.create({ username, full_name: fullName, role })
    if (!result.ok) {
      toast.error(result.error ?? 'Tạo thất bại')
      return
    }
    setShowCreateForm(false)
    toast.success(
      `Đã tạo tài khoản "${username}". Mật khẩu tạm: ${result.tempPassword} (yêu cầu đổi khi đăng nhập lần đầu).`
    )
    await refresh()
  }

  async function handleToggleActive(user: UserRow): Promise<void> {
    const result = await window.api.users.setActive(user.id, !user.is_active)
    if (!result.ok) {
      toast.error(result.error ?? 'Thao tác thất bại')
      return
    }
    await refresh()
  }

  async function handleResetPassword(user: UserRow): Promise<void> {
    const result = await window.api.users.resetPassword(user.id)
    if (!result.ok) {
      toast.error(result.error ?? 'Đặt lại mật khẩu thất bại')
      return
    }
    toast.success(`Mật khẩu tạm mới cho "${user.username}": ${result.tempPassword}`)
  }

  async function openPermissions(user: UserRow): Promise<void> {
    setPermUser(user)
    setPermissions(await window.api.users.getPermissions(user.id))
  }

  async function togglePermission(module: PermissionModule, field: 'can_view' | 'can_edit'): Promise<void> {
    if (!permUser) return
    const current = permissions.find((p) => p.module === module)!
    const next = { ...current, [field]: !current[field] }
    if (field === 'can_edit' && next.can_edit) next.can_view = true // can_edit ngam dinh keo theo can_view
    const result = await window.api.users.setPermission(permUser.id, module, next.can_view, next.can_edit)
    if (!result.ok) {
      toast.error(result.error ?? 'Thao tác thất bại')
      return
    }
    setPermissions(permissions.map((p) => (p.module === module ? next : p)))
  }

  return (
    <div className="p-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Người dùng &amp; phân quyền</h1>
        <button onClick={openCreateForm} className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700">
          Thêm tài khoản
        </button>
      </div>

      <div className="mt-4">
        {loading ? (
          <p className="text-gray-500">Đang tải...</p>
        ) : (
          <table className="w-full max-w-3xl text-left text-sm">
            <thead>
              <tr className="border-b text-gray-500">
                <th className="py-2">Tên đăng nhập</th>
                <th className="py-2">Họ tên</th>
                <th className="py-2">Vai trò</th>
                <th className="py-2">Trạng thái</th>
                <th className="py-2"></th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b">
                  <td className="py-2">{u.username}</td>
                  <td className="py-2">{u.full_name}</td>
                  <td className="py-2">{u.role === 'ADMIN' ? 'Quản trị viên' : 'Nhân viên'}</td>
                  <td className="py-2">{u.is_active ? 'Đang hoạt động' : 'Đã khóa'}</td>
                  <td className="py-2 text-right">
                    <button onClick={() => openPermissions(u)} className="mr-3 text-blue-600 hover:underline">
                      Phân quyền
                    </button>
                    <button onClick={() => handleResetPassword(u)} className="mr-3 text-blue-600 hover:underline">
                      Đặt lại mật khẩu
                    </button>
                    <button onClick={() => handleToggleActive(u)} className="text-red-600 hover:underline">
                      {u.is_active ? 'Khóa' : 'Mở khóa'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {showCreateForm && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/40">
          <div className="w-96 rounded-lg bg-white p-6 shadow-lg">
            <h2 className="text-lg font-semibold">Thêm tài khoản</h2>
            <form onSubmit={handleCreate} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-sm text-gray-700">Tên đăng nhập</label>
                <input
                  required
                  className="w-full rounded border px-3 py-2"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-gray-700">Họ tên</label>
                <input
                  required
                  className="w-full rounded border px-3 py-2"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-gray-700">Vai trò</label>
                <select
                  className="w-full rounded border px-3 py-2"
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                >
                  <option value="STAFF">Nhân viên</option>
                  <option value="ADMIN">Quản trị viên</option>
                </select>
              </div>
              <div className="mt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateForm(false)}
                  className="rounded px-4 py-2 text-gray-700 hover:bg-gray-100"
                >
                  Hủy
                </button>
                <button type="submit" className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700">
                  Tạo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {permUser && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/40">
          <div className="w-[480px] rounded-lg bg-white p-6 shadow-lg">
            <h2 className="text-lg font-semibold">Phân quyền: {permUser.full_name}</h2>
            <table className="mt-4 w-full text-left text-sm">
              <thead>
                <tr className="text-gray-500">
                  <th className="py-1">Module</th>
                  <th className="py-1 text-center">Xem</th>
                  <th className="py-1 text-center">Sửa</th>
                </tr>
              </thead>
              <tbody>
                {permissions.map((p) => (
                  <tr key={p.module} className="border-t">
                    <td className="py-1">{MODULE_LABELS[p.module]}</td>
                    <td className="py-1 text-center">
                      <input
                        type="checkbox"
                        checked={p.can_view}
                        onChange={() => togglePermission(p.module, 'can_view')}
                      />
                    </td>
                    <td className="py-1 text-center">
                      <input
                        type="checkbox"
                        checked={p.can_edit}
                        onChange={() => togglePermission(p.module, 'can_edit')}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-4 flex justify-end">
              <button onClick={() => setPermUser(null)} className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700">
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
