import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openDatabase, closeDatabase, getRawSqlite, getDb } from '@main/db/client'
import { runMigrations } from '@main/db/migrate'
import { createEmployee } from '@main/modules/employeeService'
import { createContract } from '@main/modules/contractService'
import { createAllowanceType } from '@main/modules/allowanceTypeService'
import { setEmployeeAllowance } from '@main/modules/employeeAllowanceService'
import { updateCompanySettings } from '@main/modules/companyService'
import { buildContractDocumentData } from '@main/modules/contractDocument'
import { buildContractParagraphs } from '@main/modules/contractRender'
import { buildSimpleDocx } from '@main/modules/simpleDocxBuilder'

let workDir: string

beforeEach(() => {
  workDir = mkdtempSync(join(tmpdir(), 'chamcong-contractdoc-test-'))
  openDatabase(join(workDir, 'chamcong.db'))
  runMigrations(getRawSqlite())
})

afterEach(() => {
  closeDatabase()
  rmSync(workDir, { recursive: true, force: true })
})

describe('buildContractDocumentData', () => {
  it('bao thieu thong tin khi chua co cong ty/phu cap, khong nem loi', async () => {
    const db = getDb()
    const emp = await createEmployee(db, { full_name: 'Nguyễn Văn A', hired_date: '2026-01-01' })
    const contract = await createContract(db, emp.id, {
      contract_no: '01',
      contract_type: 'OFFICIAL',
      sign_date: '2026-01-01',
      start_date: '2026-01-01',
      duration_months: 12,
      end_date: '2026-12-31'
    })

    const data = await buildContractDocumentData(db, contract.id)

    expect(data.tieuDe).toBe('HỢP ĐỒNG LAO ĐỘNG')
    expect(data.soHopDongDayDu).toBe('01/2026/HĐLĐ')
    expect(data.luongChinh).toBe(0)
    expect(data.phuCap).toEqual([])
    expect(data.warnings.length).toBeGreaterThan(0)
    expect(data.warnings).toContain('Tên công ty')
  })

  it('day du du lieu thi khong canh bao va tinh dung tong thu nhap', async () => {
    const db = getDb()
    await updateCompanySettings(db, {
      ten_don_vi: 'Công ty TNHH Test',
      dia_chi: '123 Đường ABC, Quận 1, TP.HCM',
      mst: '0123456789',
      dien_thoai: '0909123456',
      nguoi_dai_dien_danh_xung: 'Ông',
      nguoi_dai_dien_ten: 'Trần Văn B',
      nguoi_dai_dien_chuc_vu: 'Giám đốc',
      ke_toan_truong: '',
      nguoi_cham_cong: '',
      nguoi_tinh_luong: '',
      nhan_su: '',
      noi_ky: 'TP. Hồ Chí Minh'
    })
    await createAllowanceType(db, {
      code: 'LUONG_CHINH',
      name: 'Lương chính',
      include_in_total_salary: true,
      is_tax_exempt: false,
      sort_order: 1
    })
    await createAllowanceType(db, {
      code: 'PC_COM',
      name: 'Phụ cấp cơm',
      include_in_total_salary: true,
      is_tax_exempt: true,
      sort_order: 2
    })

    const emp = await createEmployee(db, {
      full_name: 'Nguyễn Thị C',
      hired_date: '2026-01-01',
      gender: 'NU',
      dob: '1990-05-01',
      permanent_address: 'Địa chỉ thường trú X',
      contact_address: 'Địa chỉ liên lạc Y',
      id_card_encrypted: '079123456789',
      id_card_issue_date: '2020-01-01',
      id_card_issue_place: 'Cục CS QLHC về TTXH',
      phone: '0911222333',
      position: 'Nhân viên kinh doanh'
    })
    await setEmployeeAllowance(db, emp.id, {
      allowance_type_code: 'LUONG_CHINH',
      amount: 5000000,
      effective_from: '2026-01-01'
    })
    await setEmployeeAllowance(db, emp.id, {
      allowance_type_code: 'PC_COM',
      amount: 1000000,
      effective_from: '2026-01-01'
    })

    const contract = await createContract(db, emp.id, {
      contract_no: '02',
      contract_type: 'PROBATION',
      sign_date: '2026-01-01',
      start_date: '2026-01-01'
    })

    const data = await buildContractDocumentData(db, contract.id)

    expect(data.warnings).toEqual([])
    expect(data.tieuDe).toBe('HỢP ĐỒNG LAO ĐỘNG THỬ VIỆC')
    expect(data.luongChinh).toBe(5000000)
    expect(data.phuCap).toEqual([{ code: 'PC_COM', name: 'Phụ cấp cơm', amount: 1000000 }])
    expect(data.tongThuNhap).toBe(6000000)
    expect(data.employeeXungHo).toBe('Bà')

    const paragraphs = buildContractParagraphs(data)
    expect(paragraphs.length).toBeGreaterThan(10)
    expect(paragraphs.some((p) => p.text.includes('Công ty TNHH Test'))).toBe(true)
    expect(paragraphs.some((p) => p.text.includes('Phụ cấp cơm'))).toBe(true)

    const docxBuffer = buildSimpleDocx(paragraphs)
    expect(docxBuffer.length).toBeGreaterThan(0)
    // file docx hop le phai la mot zip (bat dau bang "PK")
    expect(docxBuffer.subarray(0, 2).toString('ascii')).toBe('PK')
  })
})
