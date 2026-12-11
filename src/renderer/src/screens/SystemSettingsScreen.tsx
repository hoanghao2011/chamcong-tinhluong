import { useEffect, useState } from 'react'
import type { AppSettingsRow, AuditLogRow } from '../lib/api'
import { useToast } from '../lib/toast'

const ACTION_LABELS: Record<string, string> = {
  CREATE: 'Tạo mới',
  UPDATE: 'Cập nhật',
  DELETE: 'Xóa',
  LOCK: 'Khóa',
  UNLOCK: 'Mở khóa',
  RESTORE: 'Khôi phục'
}

const ENTITY_LABELS: Record<string, string> = {
  employee: 'Nhân viên',
  payroll_period: 'Kỳ lương',
  formula_version: 'Công thức lương',
  user: 'Tài khoản',
  contract: 'Hợp đồng',
  database: 'Cơ sở dữ liệu'
}

export function SystemSettingsScreen(): JSX.Element {
  const [tab, setTab] = useState<'backup' | 'auditLog'>('backup')
  const [settings, setSettings] = useState<AppSettingsRow | null>(null)
  const [logs, setLogs] = useState<AuditLogRow[]>([])
  const [loading, setLoading] = useState(true)
  const toast = useToast()

  async function refresh(): Promise<void> {
    setLoading(true)
    try {
      const [s, l] = await Promise.all([window.api.appSettings.get(), window.api.auditLogs.list(200)])
      setSettings(s)
      setLogs(l)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void refresh()
  }, [])

  async function handleChooseDir(): Promise<void> {
    const result = await window.api.appSettings.chooseBackupDirSecondary()
    if (!result.ok) {
      if (!result.canceled) toast.error(result.error ?? 'Thao tác thất bại')
      return
    }
    toast.success(`Đã đặt thư mục sao lưu phụ: ${result.dir}`)
    await refresh()
  }

  async function handleClearDir(): Promise<void> {
    const result = await window.api.appSettings.clearBackupDirSecondary()
    if (!result.ok) {
      toast.error(result.error ?? 'Thao tác thất bại')
      return
    }
    await refresh()
  }

  return (
    <div className="p-8">
      <h1 className="text-2xl font-semibold">Cài đặt hệ thống</h1>
      <div className="mt-4 flex gap-2 border-b">
        <button
          onClick={() => setTab('backup')}
          className={`px-4 py-2 text-sm ${tab === 'backup' ? 'border-b-2 border-blue-600 font-medium text-blue-600' : 'text-gray-600'}`}
        >
          Sao lưu phụ
        </button>
        <button
          onClick={() => setTab('auditLog')}
          className={`px-4 py-2 text-sm ${tab === 'auditLog' ? 'border-b-2 border-blue-600 font-medium text-blue-600' : 'text-gray-600'}`}
        >
          Nhật ký hoạt động
        </button>
      </div>

      {loading ? (
        <p className="mt-4 text-gray-500">Đang tải...</p>
      ) : (
        <>
          {tab === 'backup' && (
            <div className="mt-4 max-w-xl">
              <p className="text-sm text-gray-600">
                Mỗi lần sao lưu tự động (hàng ngày hoặc khi đóng ứng dụng), một bản sao sẽ được chép thêm vào thư mục
                này nếu được thiết lập — hữu ích khi để ở ổ USB, ổ mạng, hoặc thư mục đồng bộ đám mây.
              </p>
              <div className="mt-4 rounded border p-4">
                <p className="text-sm text-gray-700">
                  Thư mục hiện tại:{' '}
                  <span className="font-medium">{settings?.backup_dir_secondary ?? 'Chưa thiết lập'}</span>
                </p>
                <div className="mt-3 flex gap-2">
                  <button onClick={handleChooseDir} className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700">
                    Chọn thư mục
                  </button>
                  {settings?.backup_dir_secondary && (
                    <button onClick={handleClearDir} className="rounded border px-4 py-2 text-sm hover:bg-gray-50">
                      Bỏ thiết lập
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'auditLog' && (
            <div className="mt-4 overflow-auto">
              {logs.length === 0 ? (
                <p className="text-gray-500">Chưa có hoạt động nào được ghi nhận.</p>
              ) : (
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b text-gray-500">
                      <th className="py-2 pr-3">Thời gian</th>
                      <th className="py-2 pr-3">Hành động</th>
                      <th className="py-2 pr-3">Đối tượng</th>
                      <th className="py-2 pr-3">Mã đối tượng</th>
                    </tr>
                  </thead>
                  <tbody>
                    {logs.map((log) => (
                      <tr key={log.id} className="border-b">
                        <td className="py-1 pr-3">{new Date(log.created_at).toLocaleString('vi-VN')}</td>
                        <td className="py-1 pr-3">{ACTION_LABELS[log.action] ?? log.action}</td>
                        <td className="py-1 pr-3">{ENTITY_LABELS[log.entity] ?? log.entity}</td>
                        <td className="py-1 pr-3 text-xs text-gray-500">{log.entity_id ?? ''}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </>
      )}
    </div>
  )
}
