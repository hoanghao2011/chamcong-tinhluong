import { useEffect, useState } from 'react'
import type { Employee, Contract, ContractInput, ContractAppendix, ContractAppendixInput, ContractParagraph } from '../lib/api'
import { useToast } from '../lib/toast'
import { NumberInput } from '../components/NumberInput'

const EMPTY_CONTRACT: ContractInput = {
  contract_no: '',
  contract_type: 'OFFICIAL',
  sign_date: new Date().toISOString().slice(0, 10),
  start_date: new Date().toISOString().slice(0, 10)
}

const EMPTY_APPENDIX: ContractAppendixInput = {
  appendix_no: '',
  sign_date: new Date().toISOString().slice(0, 10),
  effective_from: new Date().toISOString().slice(0, 10)
}

export function ContractsScreen(): JSX.Element {
  const [employees, setEmployees] = useState<Employee[]>([])
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('')
  const [contracts, setContracts] = useState<Contract[]>([])
  const [expandedContractId, setExpandedContractId] = useState<string | null>(null)
  const [appendices, setAppendices] = useState<ContractAppendix[]>([])
  const [loading, setLoading] = useState(true)
  const [showContractForm, setShowContractForm] = useState(false)
  const [contractForm, setContractForm] = useState<ContractInput>(EMPTY_CONTRACT)
  const [showAppendixForm, setShowAppendixForm] = useState(false)
  const [appendixForm, setAppendixForm] = useState<ContractAppendixInput>(EMPTY_APPENDIX)
  const [previewContractId, setPreviewContractId] = useState<string | null>(null)
  const [previewParagraphs, setPreviewParagraphs] = useState<ContractParagraph[]>([])
  const [previewWarnings, setPreviewWarnings] = useState<string[]>([])
  const [previewLoading, setPreviewLoading] = useState(false)
  const [previewEditing, setPreviewEditing] = useState(false)
  const [exportBusy, setExportBusy] = useState(false)
  const toast = useToast()

  useEffect(() => {
    window.api.employees.list().then((list) => {
      setEmployees(list)
      if (list.length > 0) setSelectedEmployeeId(list[0].id)
      setLoading(false)
    })
  }, [])

  async function refreshContracts(employeeId: string): Promise<void> {
    setContracts(await window.api.contracts.listByEmployee(employeeId))
    setExpandedContractId(null)
    setAppendices([])
  }

  useEffect(() => {
    if (selectedEmployeeId) void refreshContracts(selectedEmployeeId)
  }, [selectedEmployeeId])

  async function toggleAppendices(contractId: string): Promise<void> {
    if (expandedContractId === contractId) {
      setExpandedContractId(null)
      return
    }
    setExpandedContractId(contractId)
    setAppendices(await window.api.contracts.listAppendices(contractId))
  }

  async function handleCreateContract(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    try {
      const result = await window.api.contracts.create(selectedEmployeeId, contractForm)
      if (!result.ok) {
        toast.error(result.error ?? 'Tạo hợp đồng thất bại')
        return
      }
      setShowContractForm(false)
      setContractForm(EMPTY_CONTRACT)
      await refreshContracts(selectedEmployeeId)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Tạo hợp đồng thất bại')
    }
  }

  async function handleDeleteContract(id: string): Promise<void> {
    const result = await window.api.contracts.delete(id)
    if (!result.ok) {
      toast.error(result.error ?? 'Xóa hợp đồng thất bại')
      return
    }
    await refreshContracts(selectedEmployeeId)
  }

  async function handleAttachFile(contractId: string): Promise<void> {
    const result = await window.api.contracts.attachFile(contractId)
    if (result.ok && result.filePath) {
      toast.success(`Đã đính kèm file: ${result.filePath}`)
      await refreshContracts(selectedEmployeeId)
    } else if (!result.ok && !result.canceled) {
      toast.error(result.error ?? 'Đính kèm file thất bại')
    }
  }

  async function handleOpenFile(contractId: string): Promise<void> {
    const result = await window.api.contracts.openFile(contractId)
    if (!result.ok) {
      toast.error(result.error ?? 'Không mở được file')
    }
  }

  async function handlePreview(contractId: string): Promise<void> {
    setPreviewContractId(contractId)
    setPreviewEditing(false)
    setPreviewLoading(true)
    try {
      const result = await window.api.contracts.preview(contractId)
      if (!result.ok) {
        toast.error(result.error ?? 'Không tạo được nội dung hợp đồng')
        setPreviewContractId(null)
        return
      }
      setPreviewParagraphs(result.paragraphs ?? [])
      setPreviewWarnings(result.warnings ?? [])
    } finally {
      setPreviewLoading(false)
    }
  }

  function handleEditParagraph(index: number, text: string): void {
    setPreviewParagraphs((prev) => prev.map((p, i) => (i === index ? { ...p, text } : p)))
  }

  async function handleExportWord(contractId: string): Promise<void> {
    setExportBusy(true)
    try {
      const result = await window.api.contracts.exportWord(contractId, previewParagraphs)
      if (result.ok && result.filePath) {
        toast.success(`Đã xuất file: ${result.filePath}`)
      } else if (!result.ok && !result.canceled) {
        toast.error(result.error ?? 'Xuất Word thất bại')
      }
    } finally {
      setExportBusy(false)
    }
  }

  async function handleCreateAppendix(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    if (!expandedContractId) return
    try {
      const result = await window.api.contracts.createAppendix(expandedContractId, appendixForm)
      if (!result.ok) {
        toast.error(result.error ?? 'Tạo phụ lục thất bại')
        return
      }
      setShowAppendixForm(false)
      setAppendixForm(EMPTY_APPENDIX)
      setAppendices(await window.api.contracts.listAppendices(expandedContractId))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Tạo phụ lục thất bại')
    }
  }

  async function handleDeleteAppendix(id: string): Promise<void> {
    if (!expandedContractId) return
    const result = await window.api.contracts.deleteAppendix(id)
    if (!result.ok) {
      toast.error(result.error ?? 'Xóa phụ lục thất bại')
      return
    }
    setAppendices(await window.api.contracts.listAppendices(expandedContractId))
  }

  if (loading) return <p className="p-8 text-gray-500">Đang tải...</p>

  return (
    <div className="p-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Hợp đồng lao động</h1>
        <div className="flex items-center gap-2">
          <select
            className="rounded border px-3 py-2"
            value={selectedEmployeeId}
            onChange={(e) => setSelectedEmployeeId(e.target.value)}
          >
            {employees.map((emp) => (
              <option key={emp.id} value={emp.id}>
                {emp.employee_code} - {emp.full_name}
              </option>
            ))}
          </select>
          <button
            onClick={() => {
              setContractForm(EMPTY_CONTRACT)
              setShowContractForm(true)
            }}
            disabled={!selectedEmployeeId}
            className="rounded bg-blue-600 px-4 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
          >
            Thêm hợp đồng
          </button>
        </div>
      </div>

      <div className="mt-6 space-y-3">
        {contracts.length === 0 ? (
          <p className="text-gray-500">Chưa có hợp đồng nào.</p>
        ) : (
          contracts.map((c) => (
            <div key={c.id} className="rounded border">
              <div className="flex items-center justify-between p-4">
                <div>
                  <p className="font-medium">
                    Số {c.contract_no} - {c.contract_type === 'OFFICIAL' ? 'Chính thức' : 'Thử việc'}
                  </p>
                  <p className="text-sm text-gray-600">
                    Ký ngày {c.sign_date} · Hiệu lực từ {c.start_date}
                    {c.end_date ? ` đến ${c.end_date}` : ''}
                    {c.duration_months ? ` · ${c.duration_months} tháng` : ''}
                  </p>
                  {c.file_path && (
                    <button
                      onClick={() => handleOpenFile(c.id)}
                      className="text-xs text-blue-600 hover:underline"
                      title={c.file_path}
                    >
                      Mở file đính kèm
                    </button>
                  )}
                </div>
                <div className="flex gap-3 text-sm">
                  <button onClick={() => handlePreview(c.id)} className="text-blue-600 hover:underline">
                    Xem trước
                  </button>
                  <button onClick={() => handleAttachFile(c.id)} className="text-blue-600 hover:underline">
                    {c.file_path ? 'Đổi file' : 'Đính kèm file'}
                  </button>
                  <button onClick={() => toggleAppendices(c.id)} className="text-blue-600 hover:underline">
                    {expandedContractId === c.id ? 'Ẩn phụ lục' : 'Xem phụ lục'}
                  </button>
                  <button onClick={() => handleDeleteContract(c.id)} className="text-red-600 hover:underline">
                    Xóa
                  </button>
                </div>
              </div>

              {expandedContractId === c.id && (
                <div className="border-t bg-gray-50 p-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-medium">Phụ lục hợp đồng</h3>
                    <button
                      onClick={() => {
                        setAppendixForm(EMPTY_APPENDIX)
                        setShowAppendixForm(true)
                      }}
                      className="text-sm text-blue-600 hover:underline"
                    >
                      Thêm phụ lục
                    </button>
                  </div>
                  {appendices.length === 0 ? (
                    <p className="mt-2 text-sm text-gray-500">Chưa có phụ lục nào.</p>
                  ) : (
                    <table className="mt-2 w-full text-left text-sm">
                      <thead>
                        <tr className="text-gray-500">
                          <th className="py-1">Số phụ lục</th>
                          <th className="py-1">Ngày ký</th>
                          <th className="py-1">Hiệu lực từ</th>
                          <th className="py-1">Ghi chú</th>
                          <th className="py-1"></th>
                        </tr>
                      </thead>
                      <tbody>
                        {appendices.map((a) => (
                          <tr key={a.id}>
                            <td className="py-1">{a.appendix_no}</td>
                            <td className="py-1">{a.sign_date}</td>
                            <td className="py-1">{a.effective_from}</td>
                            <td className="py-1">{a.note ?? ''}</td>
                            <td className="py-1 text-right">
                              <button
                                onClick={() => handleDeleteAppendix(a.id)}
                                className="text-red-600 hover:underline"
                              >
                                Xóa
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {showContractForm && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/40">
          <div className="w-96 rounded-lg bg-white p-6 shadow-lg">
            <h2 className="text-lg font-semibold">Thêm hợp đồng</h2>
            <form onSubmit={handleCreateContract} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-sm text-gray-700">Số hợp đồng</label>
                <input
                  required
                  className="w-full rounded border px-3 py-2"
                  value={contractForm.contract_no}
                  onChange={(e) => setContractForm({ ...contractForm, contract_no: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-gray-700">Loại hợp đồng</label>
                <select
                  className="w-full rounded border px-3 py-2"
                  value={contractForm.contract_type}
                  onChange={(e) => setContractForm({ ...contractForm, contract_type: e.target.value as never })}
                >
                  <option value="OFFICIAL">Chính thức</option>
                  <option value="PROBATION">Thử việc</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-sm text-gray-700">Ngày ký</label>
                <input
                  required
                  type="date"
                  className="w-full rounded border px-3 py-2"
                  value={contractForm.sign_date}
                  onChange={(e) => setContractForm({ ...contractForm, sign_date: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-gray-700">Hiệu lực từ</label>
                <input
                  required
                  type="date"
                  className="w-full rounded border px-3 py-2"
                  value={contractForm.start_date}
                  onChange={(e) => setContractForm({ ...contractForm, start_date: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-gray-700">Thời hạn (tháng, để trống nếu vô thời hạn)</label>
                <NumberInput
                  allowEmpty
                  className="w-full rounded border px-3 py-2"
                  value={contractForm.duration_months ?? null}
                  onChange={(v) =>
                    setContractForm({
                      ...contractForm,
                      duration_months: v ?? undefined
                    })
                  }
                />
              </div>
              <div className="mt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowContractForm(false)}
                  className="rounded px-4 py-2 text-gray-700 hover:bg-gray-100"
                >
                  Hủy
                </button>
                <button type="submit" className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700">
                  Lưu
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showAppendixForm && (
        <div className="fixed inset-0 flex items-center justify-center bg-black/40">
          <div className="w-96 rounded-lg bg-white p-6 shadow-lg">
            <h2 className="text-lg font-semibold">Thêm phụ lục</h2>
            <form onSubmit={handleCreateAppendix} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-sm text-gray-700">Số phụ lục</label>
                <input
                  required
                  className="w-full rounded border px-3 py-2"
                  value={appendixForm.appendix_no}
                  onChange={(e) => setAppendixForm({ ...appendixForm, appendix_no: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-gray-700">Ngày ký</label>
                <input
                  required
                  type="date"
                  className="w-full rounded border px-3 py-2"
                  value={appendixForm.sign_date}
                  onChange={(e) => setAppendixForm({ ...appendixForm, sign_date: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-gray-700">Hiệu lực từ</label>
                <input
                  required
                  type="date"
                  className="w-full rounded border px-3 py-2"
                  value={appendixForm.effective_from}
                  onChange={(e) => setAppendixForm({ ...appendixForm, effective_from: e.target.value })}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm text-gray-700">Ghi chú</label>
                <input
                  className="w-full rounded border px-3 py-2"
                  value={appendixForm.note ?? ''}
                  onChange={(e) => setAppendixForm({ ...appendixForm, note: e.target.value })}
                />
              </div>
              <div className="mt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAppendixForm(false)}
                  className="rounded px-4 py-2 text-gray-700 hover:bg-gray-100"
                >
                  Hủy
                </button>
                <button type="submit" className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700">
                  Lưu
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {previewContractId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-6 print:static print:bg-white print:p-0">
          <div className="flex max-h-full w-full max-w-3xl flex-col rounded-lg bg-white shadow-lg print:max-h-none print:w-auto print:max-w-none print:shadow-none">
            <div className="flex items-center justify-between border-b p-4 print:hidden">
              <h2 className="text-lg font-semibold">Xem trước hợp đồng</h2>
              <div className="flex gap-2">
                <button
                  onClick={() => window.print()}
                  disabled={previewLoading || previewEditing}
                  className="rounded border px-3 py-2 text-sm hover:bg-gray-50 disabled:opacity-50"
                >
                  In
                </button>
                <button
                  onClick={() => setPreviewEditing((v) => !v)}
                  disabled={previewLoading}
                  className={`rounded border px-3 py-2 text-sm hover:bg-gray-50 disabled:opacity-50 ${previewEditing ? 'border-blue-600 text-blue-600' : ''}`}
                >
                  {previewEditing ? 'Xong' : 'Sửa'}
                </button>
                <button
                  onClick={() => previewContractId && handleExportWord(previewContractId)}
                  disabled={previewLoading || exportBusy}
                  className="rounded bg-blue-600 px-3 py-2 text-sm text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {exportBusy ? 'Đang xuất...' : 'Xuất Word'}
                </button>
                <button
                  onClick={() => setPreviewContractId(null)}
                  className="rounded px-3 py-2 text-sm text-gray-700 hover:bg-gray-100"
                >
                  Đóng
                </button>
              </div>
            </div>
            {previewWarnings.length > 0 && (
              <div className="mx-4 mt-3 rounded bg-yellow-50 px-3 py-2 text-sm text-yellow-800 print:hidden">
                Thiếu thông tin: {previewWarnings.join(', ')}
              </div>
            )}
            <div className="overflow-auto p-8 print:overflow-visible">
              {previewLoading ? (
                <p className="text-gray-500">Đang tải...</p>
              ) : previewEditing ? (
                <div className="space-y-1">
                  {previewParagraphs.map((para, i) => (
                    <textarea
                      key={i}
                      rows={1}
                      value={para.text}
                      ref={(el) => {
                        if (el) {
                          el.style.height = 'auto'
                          el.style.height = `${el.scrollHeight}px`
                        }
                      }}
                      onChange={(e) => {
                        handleEditParagraph(i, e.target.value)
                        e.target.style.height = 'auto'
                        e.target.style.height = `${e.target.scrollHeight}px`
                      }}
                      className={`block w-full resize-none overflow-hidden rounded border px-2 py-1 text-sm leading-relaxed focus:border-blue-500 focus:outline-none ${para.bold ? 'font-semibold' : ''}`}
                      style={{ textAlign: para.align ?? 'left' }}
                    />
                  ))}
                </div>
              ) : (
                previewParagraphs.map((para, i) => (
                  <p
                    key={i}
                    className={`whitespace-pre-wrap text-sm leading-relaxed ${para.bold ? 'font-semibold' : ''}`}
                    style={{
                      textAlign: para.align ?? 'left'
                    }}
                  >
                    {para.text || ' '}
                  </p>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
