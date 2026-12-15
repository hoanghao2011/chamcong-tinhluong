import { useEffect, useState } from 'react'
import type { QuarterlyTaxResult, SavedTaxReturn, IndicatorDiff } from '../lib/api'
import { useToast } from '../lib/toast'

const TT89_INDICATOR_ROWS: Array<{ code: string; label: string; unit: 'người' | 'đồng'; field: keyof QuarterlyTaxResult['indicators']; editable: boolean }> = [
  { code: '[15]', label: 'Tổng số người lao động', unit: 'người', field: 'i15_tong_so_nld', editable: false },
  { code: '[16]', label: 'Trong đó: cá nhân cư trú có HĐLĐ', unit: 'người', field: 'i16_cu_tru_co_hdld', editable: false },
  { code: '[17]', label: 'Tổng số cá nhân đã khấu trừ thuế', unit: 'người', field: 'i17_tong_da_khau_tru', editable: false },
  { code: '[18]', label: 'Trong đó: cá nhân cư trú', unit: 'người', field: 'i18_cu_tru', editable: false },
  { code: '[19]', label: 'Cá nhân không cư trú', unit: 'người', field: 'i19_khong_cu_tru', editable: false },
  { code: '[20]', label: 'Tổng thu nhập chịu thuế trả cho cá nhân', unit: 'đồng', field: 'i20_tong_tnct', editable: false },
  { code: '[21]', label: 'Trong đó: cá nhân cư trú', unit: 'đồng', field: 'i21_tnct_cu_tru', editable: false },
  { code: '[22]', label: 'Cá nhân không cư trú', unit: 'đồng', field: 'i22_tnct_khong_cu_tru', editable: false },
  { code: '[23]', label: 'TNCT từ phí mua bảo hiểm nhân thọ, bảo hiểm không bắt buộc của DN bảo hiểm nước ngoài', unit: 'đồng', field: 'i23_tnct_phi_bh', editable: true },
  { code: '[24]', label: 'Tổng thu nhập được miễn', unit: 'đồng', field: 'i24_tong_mien', editable: false },
  { code: '[25]', label: 'Miễn theo hợp đồng dầu khí', unit: 'đồng', field: 'i25_mien_dau_khi', editable: true },
  { code: '[26]', label: 'Miễn theo nhiệm vụ khoa học công nghệ', unit: 'đồng', field: 'i26_mien_khoa_hoc_cn', editable: true },
  { code: '[27]', label: 'Miễn theo chuyên gia hỗ trợ khởi nghiệp sáng tạo', unit: 'đồng', field: 'i27_mien_chuyen_gia_khoi_nghiep', editable: true },
  { code: '[28]', label: 'Thu nhập được miễn khác', unit: 'đồng', field: 'i28_mien_khac', editable: true },
  { code: '[29]', label: 'Tổng TNCT thuộc diện khấu trừ', unit: 'đồng', field: 'i29_tong_tnct_khau_tru', editable: false },
  { code: '[30]', label: 'Trong đó: cá nhân cư trú', unit: 'đồng', field: 'i30_tnct_khau_tru_cu_tru', editable: false },
  { code: '[31]', label: 'Cá nhân không cư trú', unit: 'đồng', field: 'i31_tnct_khau_tru_khong_cu_tru', editable: false },
  { code: '[32]', label: 'Thu nhập tính thuế', unit: 'đồng', field: 'i32_tntt', editable: false },
  { code: '[33]', label: 'Trong đó: cá nhân cư trú', unit: 'đồng', field: 'i33_tntt_cu_tru', editable: false },
  { code: '[34]', label: 'Cá nhân không cư trú', unit: 'đồng', field: 'i34_tntt_khong_cu_tru', editable: false },
  { code: '[35]', label: 'Số thuế TNCN phải khấu trừ trong kỳ', unit: 'đồng', field: 'i35_thue_phai_khau_tru', editable: false },
  { code: '[36]', label: 'Số thuế được miễn trong kỳ', unit: 'đồng', field: 'i36_tong_mien_thue', editable: false },
  { code: '[37]', label: 'Miễn thuế nhân lực công nghiệp số/công nghệ cao/R&D (mức tối đa)', unit: 'đồng', field: 'i37_mien_thue_nhan_luc_so', editable: true },
  { code: '[38]', label: 'Số thuế thực tế được miễn tương ứng [37]', unit: 'đồng', field: 'i38_mien_thue_nhan_luc_so_thuc_te', editable: true },
  { code: '[39]', label: 'Miễn thuế khác (mức tối đa)', unit: 'đồng', field: 'i39_mien_thue_khac_1', editable: true },
  { code: '[40]', label: 'Số thuế thực tế được miễn tương ứng [39]', unit: 'đồng', field: 'i40_mien_thue_khac_1_thuc_te', editable: true },
  { code: '[41]', label: 'Miễn thuế khác', unit: 'đồng', field: 'i41_mien_thue_khac_2', editable: true },
  { code: '[42]', label: 'Tổng số thuế TNCN đã khấu trừ', unit: 'đồng', field: 'i42_tong_da_khau_tru_thue', editable: false },
  { code: '[43]', label: 'Trong đó: cá nhân cư trú', unit: 'đồng', field: 'i43_da_khau_tru_cu_tru', editable: false },
  { code: '[44]', label: 'Cá nhân không cư trú', unit: 'đồng', field: 'i44_da_khau_tru_khong_cu_tru', editable: false },
  { code: '[45]', label: 'Trong đó: thuế đã khấu trừ trên phí bảo hiểm ở [23]', unit: 'đồng', field: 'i45_da_khau_tru_phi_bh', editable: true }
]

function formatVnd(n: number): string {
  return n.toLocaleString('vi-VN')
}

function currentQuarter(): { year: number; quarter: number } {
  const now = new Date()
  return { year: now.getFullYear(), quarter: Math.floor(now.getMonth() / 3) + 1 }
}

export function TaxQuarterlyScreen(): JSX.Element {
  const [{ year, quarter }, setPeriod] = useState(currentQuarter())
  const [result, setResult] = useState<QuarterlyTaxResult | null>(null)
  const [lastReturn, setLastReturn] = useState<SavedTaxReturn | null>(null)
  const [diffs, setDiffs] = useState<IndicatorDiff[]>([])
  const [loading, setLoading] = useState(true)
  const [exportBusy, setExportBusy] = useState(false)
  const [saveBusy, setSaveBusy] = useState(false)
  const toast = useToast()

  async function refresh(y: number, q: number): Promise<void> {
    setLoading(true)
    try {
      const resp = await window.api.tax.getQuarterly(y, q)
      if (!resp.ok) {
        toast.error(resp.error ?? 'Không lập được tờ khai')
        setResult(null)
        return
      }
      setResult(resp.result ?? null)
      setLastReturn(resp.lastReturn ?? null)
      setDiffs(resp.diffs ?? [])
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void refresh(year, quarter)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year, quarter])

  async function handleExportExcel(): Promise<void> {
    setExportBusy(true)
    try {
      const res = await window.api.tax.exportQuarterlyExcel(year, quarter)
      if (!res.ok && !res.canceled) {
        toast.error(res.error ?? 'Xuất Excel thất bại')
      } else if (res.ok) {
        toast.success('Đã xuất tờ khai ra Excel')
      }
    } finally {
      setExportBusy(false)
    }
  }

  async function handleSaveReturn(): Promise<void> {
    setSaveBusy(true)
    try {
      const ngayNop = new Date().toISOString().slice(0, 10)
      const res = await window.api.tax.saveQuarterlyReturn(year, quarter, ngayNop)
      if (!res.ok) {
        toast.error(res.error ?? 'Lưu bản đã nộp thất bại')
        return
      }
      toast.success(`Đã lưu bản đã nộp (lần khai thứ ${(res.saved?.lanKhai ?? 0) + 1})`)
      await refresh(year, quarter)
    } finally {
      setSaveBusy(false)
    }
  }

  if (loading && !result) {
    return <div className="p-8 text-gray-600">Đang tải...</div>
  }

  return (
    <div className="p-8">
      <h1 className="text-2xl font-semibold">Tờ khai thuế TNCN theo quý (05/KK-TNCN)</h1>
      <p className="mt-1 text-sm text-gray-500">
        App chỉ lập số liệu, xem trước và xuất Excel để kế toán nhập vào HTKK hoặc Thuế điện tử. App không nộp tờ khai thay kế toán.
      </p>

      <div className="mt-4 flex flex-wrap items-end gap-4">
        <div>
          <label className="mb-1 block text-sm text-gray-700">Năm</label>
          <input
            type="number"
            className="w-28 rounded border px-3 py-2"
            value={year}
            onChange={(e) => setPeriod({ year: Number(e.target.value), quarter })}
          />
        </div>
        <div>
          <label className="mb-1 block text-sm text-gray-700">Quý</label>
          <select
            className="w-28 rounded border px-3 py-2"
            value={quarter}
            onChange={(e) => setPeriod({ year, quarter: Number(e.target.value) })}
          >
            {[1, 2, 3, 4].map((q) => (
              <option key={q} value={q}>
                Quý {q}
              </option>
            ))}
          </select>
        </div>
        {result && (
          <div className="text-sm text-gray-600">
            Mẫu áp dụng: <span className="font-medium">{result.formCode === 'TT89' ? 'TT89 (từ Q3/2026)' : 'TT80 (đến Q2/2026)'}</span>
            {result.formCode === 'TT80' && <span className="ml-2 text-amber-600">— mẫu TT80 chưa được triển khai, chỉ tiêu bên dưới là theo TT89</span>}
          </div>
        )}
        <div className="ml-auto flex gap-2">
          <button
            onClick={handleExportExcel}
            disabled={exportBusy || !result}
            className="rounded bg-green-600 px-4 py-2 text-white hover:bg-green-700 disabled:opacity-50"
          >
            {exportBusy ? 'Đang xuất...' : 'Xuất Excel'}
          </button>
          <button
            onClick={handleSaveReturn}
            disabled={saveBusy || !result}
            className="rounded bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {saveBusy ? 'Đang lưu...' : 'Lưu bản đã nộp'}
          </button>
        </div>
      </div>

      {result && (
        <>
          <div className="mt-4 text-sm text-gray-600">
            Kỳ lương đã gom: tháng {result.months.join(', ')} —{' '}
            {result.lockedMonths.length > 0 ? `đã khóa: ${result.lockedMonths.join(', ')}` : 'chưa có tháng nào khóa'}
            {result.unlockedMonths.length > 0 && <span className="text-amber-600"> · chưa khóa: {result.unlockedMonths.join(', ')}</span>}
          </div>

          {lastReturn && (
            <div className="mt-2 rounded border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800">
              Đã lưu bản đã nộp lần khai thứ {lastReturn.lanKhai + 1} vào ngày {lastReturn.ngayNop}.
              {diffs.length > 0 && (
                <div className="mt-1 text-red-700">
                  Số liệu hiện tại khác bản đã nộp, có thể cần khai bổ sung. Chênh lệch: {diffs.map((d) => d.key).join(', ')}.
                </div>
              )}
            </div>
          )}

          {result.warnings.length > 0 && (
            <div className="mt-4 rounded border border-red-200 bg-red-50 p-3">
              <p className="font-medium text-red-700">Cảnh báo cần kiểm tra:</p>
              <ul className="mt-1 list-disc pl-5 text-sm text-red-700">
                {result.warnings.map((w, i) => (
                  <li key={i}>{w.message}</li>
                ))}
              </ul>
            </div>
          )}

          <table className="mt-6 w-full border-collapse text-sm">
            <thead>
              <tr className="border-b bg-gray-50 text-left">
                <th className="p-2">Chỉ tiêu</th>
                <th className="p-2">Nội dung</th>
                <th className="p-2">Đơn vị</th>
                <th className="p-2 text-right">Giá trị</th>
              </tr>
            </thead>
            <tbody>
              {TT89_INDICATOR_ROWS.map((row) => (
                <tr key={row.code} className="border-b">
                  <td className="p-2 font-medium">{row.code}</td>
                  <td className="p-2">{row.label}</td>
                  <td className="p-2 text-gray-500">{row.unit}</td>
                  <td className={`p-2 text-right ${row.editable ? 'bg-yellow-50' : 'bg-gray-50'}`}>
                    {formatVnd(result.indicators[row.field])}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <h2 className="mt-8 text-lg font-semibold">Chi tiết theo nhân viên</h2>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[1000px] border-collapse text-sm">
              <thead>
                <tr className="border-b bg-gray-50 text-left">
                  <th className="p-2">Mã NV</th>
                  <th className="p-2">Họ tên</th>
                  <th className="p-2">MST</th>
                  <th className="p-2">Cư trú</th>
                  <th className="p-2">Loại HĐ</th>
                  <th className="p-2">Cách tính thuế</th>
                  <th className="p-2 text-right">Tổng thu nhập</th>
                  <th className="p-2 text-right">TNCT</th>
                  <th className="p-2 text-right">BH NLĐ</th>
                  <th className="p-2 text-right">Giảm trừ</th>
                  <th className="p-2 text-right">TNTT</th>
                  <th className="p-2 text-right">Thuế đã khấu trừ</th>
                </tr>
              </thead>
              <tbody>
                {result.details.map((d) => (
                  <tr key={d.employee_id} className="border-b">
                    <td className="p-2">{d.employee_code}</td>
                    <td className="p-2">{d.full_name}</td>
                    <td className={`p-2 ${!d.has_tax_code ? 'text-red-600' : ''}`}>{d.tax_code || 'Thiếu MST'}</td>
                    <td className="p-2">{d.cu_tru ? 'Có' : 'Không'}</td>
                    <td className="p-2">{d.loai_hd ?? ''}</td>
                    <td className="p-2">{d.cach_tinh_thue ?? ''}</td>
                    <td className="p-2 text-right">{formatVnd(d.tong_thu_nhap)}</td>
                    <td className="p-2 text-right">{formatVnd(d.tnct)}</td>
                    <td className="p-2 text-right">{formatVnd(d.bh_nld)}</td>
                    <td className="p-2 text-right">{formatVnd(d.giam_tru)}</td>
                    <td className="p-2 text-right">{formatVnd(d.tntt)}</td>
                    <td className="p-2 text-right">{formatVnd(d.thue_da_khau_tru)}</td>
                  </tr>
                ))}
                {result.details.length === 0 && (
                  <tr>
                    <td colSpan={12} className="p-4 text-center text-gray-500">
                      Chưa có dữ liệu (chưa có tháng nào trong quý được khóa bảng lương).
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
