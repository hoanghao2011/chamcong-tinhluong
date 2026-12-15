import { useEffect, useState } from 'react'
import type { LoginResponse } from './lib/api'
import { BackupScreen } from './screens/BackupScreen'
import { CompanyScreen } from './screens/CompanyScreen'
import { EmployeesScreen } from './screens/EmployeesScreen'
import { AllowanceTypesScreen } from './screens/AllowanceTypesScreen'
import { AttendanceScreen } from './screens/AttendanceScreen'
import { AdvancesScreen } from './screens/AdvancesScreen'
import { OvertimeScreen } from './screens/OvertimeScreen'
import { AttendanceTimesScreen } from './screens/AttendanceTimesScreen'
import { PayrollScreen } from './screens/PayrollScreen'
import { ContractsScreen } from './screens/ContractsScreen'
import { TaxQuarterlyScreen } from './screens/TaxQuarterlyScreen'
import { FormulaConfigScreen } from './screens/FormulaConfigScreen'
import { UsersScreen } from './screens/UsersScreen'
import { HolidaysScreen } from './screens/HolidaysScreen'
import { SystemSettingsScreen } from './screens/SystemSettingsScreen'

type Screen = 'loading' | 'corrupted' | 'login' | 'changePassword' | 'home'
type HomeTab =
  | 'overview'
  | 'company'
  | 'employees'
  | 'allowanceTypes'
  | 'attendance'
  | 'attendanceTimes'
  | 'advances'
  | 'overtime'
  | 'payroll'
  | 'contracts'
  | 'taxQuarterly'
  | 'formulaConfig'
  | 'users'
  | 'holidays'
  | 'systemSettings'
  | 'backup'

export default function App(): JSX.Element {
  const [screen, setScreen] = useState<Screen>('loading')
  const [currentUser, setCurrentUser] = useState<LoginResponse['user'] | null>(null)
  const [permissions, setPermissions] = useState<LoginResponse['permissions']>([])

  useEffect(() => {
    window.api.app.getStatus().then((status) => {
      setScreen(status.dbCorrupted ? 'corrupted' : 'login')
    })
  }, [])

  if (screen === 'loading') {
    return <CenteredMessage text="Đang khởi động..." />
  }

  if (screen === 'corrupted') {
    return <CorruptedScreen />
  }

  if (screen === 'login') {
    return (
      <LoginScreen
        onSuccess={(user, mustChange, perms) => {
          setCurrentUser(user ?? null)
          setPermissions(perms ?? [])
          setScreen(mustChange ? 'changePassword' : 'home')
        }}
      />
    )
  }

  if (screen === 'changePassword') {
    return (
      <ChangePasswordScreen
        userId={currentUser?.id ?? ''}
        onDone={() => setScreen('home')}
      />
    )
  }

  async function handleLogout(): Promise<void> {
    await window.api.auth.logout()
    setCurrentUser(null)
    setPermissions([])
    setScreen('login')
  }

  return <AppShell user={currentUser} permissions={permissions} onLogout={handleLogout} />
}

function CorruptedScreen(): JSX.Element {
  return (
    <div className="flex h-screen flex-col items-center justify-center gap-6 bg-gray-50 p-8">
      <p className="max-w-md text-center text-red-600">
        Dữ liệu bị hỏng. Vui lòng chọn một bản sao lưu gần nhất để khôi phục.
      </p>
      <div className="w-full max-w-2xl rounded-lg bg-white p-6 shadow">
        <BackupScreen />
      </div>
    </div>
  )
}

function AppShell({
  user,
  permissions,
  onLogout
}: {
  user: LoginResponse['user'] | null
  permissions: LoginResponse['permissions']
  onLogout: () => void
}): JSX.Element {
  const [tab, setTab] = useState<HomeTab>('overview')

  const isAdmin = user?.role === 'ADMIN'
  const canView = (module: string | null): boolean => {
    if (!module || isAdmin) return true
    return permissions?.some((p) => p.module === module && p.can_view) ?? false
  }
  const visibleTabs = TABS.filter((t) => canView(t.module))

  return (
    <div className="flex h-screen">
      <nav className="flex w-56 shrink-0 flex-col border-r bg-gray-900 p-4 text-gray-200">
        <h2 className="mb-6 text-lg font-semibold text-white">Chấm công</h2>
        <ul className="flex-1 space-y-1">
          {visibleTabs.map((t) => (
            <li key={t.key}>
              <button
                onClick={() => setTab(t.key)}
                className={`w-full rounded px-3 py-2 text-left ${tab === t.key ? 'bg-gray-700 text-white' : 'hover:bg-gray-800'}`}
              >
                {t.label}
              </button>
            </li>
          ))}
        </ul>
        <div className="mt-4 border-t border-gray-700 pt-4">
          <p className="truncate px-3 text-xs text-gray-400">{user?.fullName}</p>
          <button onClick={onLogout} className="mt-1 w-full rounded px-3 py-2 text-left text-sm hover:bg-gray-800">
            Đăng xuất
          </button>
        </div>
      </nav>
      <main className="flex-1 overflow-auto">
        {tab === 'overview' && <HomeScreen user={user} />}
        {tab === 'company' && <CompanyScreen />}
        {tab === 'employees' && <EmployeesScreen />}
        {tab === 'allowanceTypes' && <AllowanceTypesScreen />}
        {tab === 'attendance' && <AttendanceScreen />}
        {tab === 'attendanceTimes' && <AttendanceTimesScreen />}
        {tab === 'advances' && <AdvancesScreen />}
        {tab === 'overtime' && <OvertimeScreen />}
        {tab === 'payroll' && <PayrollScreen />}
        {tab === 'contracts' && <ContractsScreen />}
        {tab === 'taxQuarterly' && <TaxQuarterlyScreen />}
        {tab === 'formulaConfig' && <FormulaConfigScreen />}
        {tab === 'users' && <UsersScreen />}
        {tab === 'holidays' && <HolidaysScreen />}
        {tab === 'systemSettings' && <SystemSettingsScreen />}
        {tab === 'backup' && <BackupScreen />}
      </main>
    </div>
  )
}

const TABS: Array<{ key: HomeTab; label: string; module: string | null }> = [
  { key: 'overview', label: 'Tổng quan', module: null },
  { key: 'company', label: 'Thông tin đơn vị', module: 'settings' },
  { key: 'employees', label: 'Nhân viên', module: 'employees' },
  { key: 'allowanceTypes', label: 'Danh mục phụ cấp', module: 'employees' },
  { key: 'attendance', label: 'Chấm công', module: 'attendance' },
  { key: 'attendanceTimes', label: 'Giờ vào / ra', module: 'attendance' },
  { key: 'advances', label: 'Tạm ứng / Hoa hồng', module: 'advances' },
  { key: 'overtime', label: 'Tăng ca', module: 'advances' },
  { key: 'payroll', label: 'Bảng lương', module: 'payroll' },
  { key: 'contracts', label: 'Hợp đồng lao động', module: 'contract' },
  { key: 'taxQuarterly', label: 'Tờ khai thuế TNCN (quý)', module: 'tax' },
  { key: 'formulaConfig', label: 'Cấu hình công thức', module: 'formula' },
  { key: 'users', label: 'Người dùng & phân quyền', module: 'settings' },
  { key: 'holidays', label: 'Ngày lễ & nghỉ phép', module: 'settings' },
  { key: 'systemSettings', label: 'Cài đặt hệ thống', module: 'settings' },
  { key: 'backup', label: 'Sao lưu / Khôi phục', module: null }
]

function CenteredMessage({ text, isError }: { text: string; isError?: boolean }): JSX.Element {
  return (
    <div className="flex h-screen items-center justify-center bg-gray-50">
      <p className={isError ? 'text-red-600 max-w-md text-center' : 'text-gray-600'}>{text}</p>
    </div>
  )
}

function LoginScreen({
  onSuccess
}: {
  onSuccess: (user: LoginResponse['user'], mustChangePassword?: boolean, permissions?: LoginResponse['permissions']) => void
}): JSX.Element {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const result = await window.api.auth.login(username, password)
      if (!result.ok) {
        setError(result.error ?? 'Đăng nhập thất bại')
        return
      }
      onSuccess(result.user, result.mustChangePassword, result.permissions)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex h-screen items-center justify-center bg-gray-50">
      <form onSubmit={handleSubmit} className="w-80 space-y-4 rounded-lg bg-white p-6 shadow">
        <h1 className="text-center text-xl font-semibold">Chấm công - Tính lương</h1>
        <div>
          <label className="mb-1 block text-sm text-gray-700">Tên đăng nhập</label>
          <input
            className="w-full rounded border px-3 py-2"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            autoFocus
          />
        </div>
        <div>
          <label className="mb-1 block text-sm text-gray-700">Mật khẩu</label>
          <input
            type="password"
            className="w-full rounded border px-3 py-2"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="w-full rounded bg-blue-600 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? 'Đang đăng nhập...' : 'Đăng nhập'}
        </button>
      </form>
    </div>
  )
}

function ChangePasswordScreen({ userId, onDone }: { userId: string; onDone: () => void }): JSX.Element {
  const [newPassword, setNewPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    if (newPassword.length < 8) {
      setError('Mật khẩu phải có ít nhất 8 ký tự')
      return
    }
    if (newPassword !== confirm) {
      setError('Mật khẩu nhập lại không khớp')
      return
    }
    await window.api.auth.changePassword(userId, newPassword)
    onDone()
  }

  return (
    <div className="flex h-screen items-center justify-center bg-gray-50">
      <form onSubmit={handleSubmit} className="w-80 space-y-4 rounded-lg bg-white p-6 shadow">
        <h1 className="text-center text-xl font-semibold">Đổi mật khẩu lần đầu</h1>
        <div>
          <label className="mb-1 block text-sm text-gray-700">Mật khẩu mới</label>
          <input
            type="password"
            className="w-full rounded border px-3 py-2"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            autoFocus
          />
        </div>
        <div>
          <label className="mb-1 block text-sm text-gray-700">Nhập lại mật khẩu</label>
          <input
            type="password"
            className="w-full rounded border px-3 py-2"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button type="submit" className="w-full rounded bg-blue-600 py-2 text-white hover:bg-blue-700">
          Xác nhận
        </button>
      </form>
    </div>
  )
}

function HomeScreen({ user }: { user: LoginResponse['user'] | null }): JSX.Element {
  return (
    <div className="p-8">
      <h1 className="text-2xl font-semibold">Tổng quan</h1>
      <p className="mt-2 text-gray-600">
        Xin chào, <span className="font-medium">{user?.fullName}</span> ({user?.role})
      </p>
    </div>
  )
}
