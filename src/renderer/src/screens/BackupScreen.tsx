import { useEffect, useState } from 'react'
import type { BackupFileInfo } from '../lib/api'
import { useToast } from '../lib/toast'

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function fileNameOf(filePath: string): string {
  return filePath.split(/[\\/]/).pop() ?? filePath
}

export function BackupScreen(): JSX.Element {
  const [backups, setBackups] = useState<BackupFileInfo[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [confirmTarget, setConfirmTarget] = useState<BackupFileInfo | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<BackupFileInfo | null>(null)
  const toast = useToast()

  async function refresh(): Promise<void> {
    setLoading(true)
    try {
      const list = await window.api.backup.list()
      setBackups([...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt)))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void refresh()
  }, [])

  async function handleCreateBackup(): Promise<void> {
    setBusy(true)
    try {
      await window.api.backup.createManual()
      toast.success('Đã tạo bản sao lưu mới.')
      await refresh()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Tạo sao lưu thất bại')
    } finally {
      setBusy(false)
    }
  }

  async function handleConfirmRestore(): Promise<void> {
    if (!confirmTarget) return
    setBusy(true)
    try {
      const result = await window.api.backup.restore(confirmTarget.filePath)
      if (!result.ok) {
        toast.error(result.error ?? 'Khôi phục thất bại')
      } else {
        toast.success('Khôi phục thành công. Vui lòng khởi động lại ứng dụng.')
      }
    } finally {
      setBusy(false)
      setConfirmTarget(null)
      await refresh()
    }
  }

  async function handleConfirmDelete(): Promise<void> {
    if (!deleteTarget) return
    setBusy(true)
    try {
      const result = await window.api.backup.delete(deleteTarget.filePath)
      if (!result.ok) {
        toast.error(result.error ?? 'Xóa thất bại')
        return
      }
      toast.success('Đã xóa bản sao lưu.')
      await refresh()
    } finally {
      setBusy(false)
      setDeleteTarget(null)
    }
  }

  return (
    <div className="p-8">
      <h1 className="text-2xl font-semibold">Sao lưu / Khôi phục</h1>

      <button
        onClick={handleCreateBackup}
        disabled={busy}
        className="mt-4 rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
      >
        {busy ? 'Đang xử lý...' : 'Tạo bản sao lưu ngay'}
      </button>

      <div className="mt-6">
        {loading ? (
          <p className="text-gray-500">Đang tải danh sách...</p>
        ) : backups.length === 0 ? (
          <p className="text-gray-500">Chưa có bản sao lưu nào.</p>
        ) : (
          <table className="w-full max-w-2xl border-collapse text-left text-sm">
            <thead>
              <tr className="border-b text-gray-500">
                <th className="py-2">Tên file</th>
                <th className="py-2">Thời gian</th>
                <th className="py-2">Kích thước</th>
                <th className="py-2"></th>
              </tr>
            </thead>
            <tbody>
              {backups.map((b) => (
                <tr key={b.filePath} className="border-b">
                  <td className="py-2">{fileNameOf(b.filePath)}</td>
                  <td className="py-2">{new Date(b.createdAt).toLocaleString('vi-VN')}</td>
                  <td className="py-2">{formatSize(b.sizeBytes)}</td>
                  <td className="py-2 text-right">
                    <div className="flex justify-end gap-2">
                      <button
                        onClick={() => setConfirmTarget(b)}
                        disabled={busy}
                        className="rounded border border-red-600 px-3 py-1 text-red-600 hover:bg-red-50 disabled:opacity-50"
                      >
                        Khôi phục
                      </button>
                      <button
                        onClick={() => setDeleteTarget(b)}
                        disabled={busy}
                        className="rounded border border-gray-400 px-3 py-1 text-gray-600 hover:bg-gray-50 disabled:opacity-50"
                      >
                        Xóa
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {confirmTarget && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/40">
          <div className="w-96 rounded-lg bg-white p-6 shadow-lg">
            <h2 className="text-lg font-semibold">Xác nhận khôi phục</h2>
            <p className="mt-2 text-sm text-gray-600">
              Dữ liệu hiện tại sẽ được sao lưu trước, sau đó thay thế bằng bản{' '}
              <span className="font-medium">{fileNameOf(confirmTarget.filePath)}</span>. Hành động này không thể hoàn
              tác bằng nút "Hủy" sau khi xác nhận.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => setConfirmTarget(null)}
                disabled={busy}
                className="rounded px-4 py-2 text-gray-700 hover:bg-gray-100"
              >
                Hủy
              </button>
              <button
                onClick={handleConfirmRestore}
                disabled={busy}
                className="rounded bg-red-600 px-4 py-2 text-white hover:bg-red-700 disabled:opacity-50"
              >
                {busy ? 'Đang khôi phục...' : 'Xác nhận khôi phục'}
              </button>
            </div>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/40">
          <div className="w-96 rounded-lg bg-white p-6 shadow-lg">
            <h2 className="text-lg font-semibold">Xác nhận xóa bản sao lưu</h2>
            <p className="mt-2 text-sm text-gray-600">
              Bản sao lưu <span className="font-medium">{fileNameOf(deleteTarget.filePath)}</span> sẽ bị xóa vĩnh
              viễn, không thể khôi phục lại. Chỉ Quản trị viên (ADMIN) mới thực hiện được thao tác này.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => setDeleteTarget(null)}
                disabled={busy}
                className="rounded px-4 py-2 text-gray-700 hover:bg-gray-100"
              >
                Hủy
              </button>
              <button
                onClick={handleConfirmDelete}
                disabled={busy}
                className="rounded bg-red-600 px-4 py-2 text-white hover:bg-red-700 disabled:opacity-50"
              >
                {busy ? 'Đang xóa...' : 'Xác nhận xóa'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
