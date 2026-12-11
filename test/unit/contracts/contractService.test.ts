import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { mkdtempSync, rmSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { openDatabase, closeDatabase, getRawSqlite, getDb } from '@main/db/client'
import { runMigrations } from '@main/db/migrate'
import { createEmployee } from '@main/modules/employeeService'
import {
  createContract,
  getContractById,
  listContractsByEmployee,
  updateContract,
  deleteContract,
  attachContractFile,
  createAppendix,
  listAppendicesByContract,
  updateAppendix,
  deleteAppendix
} from '@main/modules/contractService'

let workDir: string
let contractsDir: string

beforeEach(() => {
  workDir = mkdtempSync(join(tmpdir(), 'chamcong-contract-test-'))
  contractsDir = join(workDir, 'contracts')
  mkdirSync(contractsDir, { recursive: true })
  openDatabase(join(workDir, 'chamcong.db'))
  runMigrations(getRawSqlite())
})

afterEach(() => {
  closeDatabase()
  rmSync(workDir, { recursive: true, force: true })
})

describe('CRUD hop dong', () => {
  it('tao, liet ke, cap nhat, xoa hop dong', async () => {
    const db = getDb()
    const emp = await createEmployee(db, { full_name: 'Nguyễn Văn A', hired_date: '2026-01-01' })

    const created = await createContract(db, emp.id, {
      contract_no: 'HD001',
      contract_type: 'OFFICIAL',
      sign_date: '2026-01-01',
      start_date: '2026-01-01',
      duration_months: 12
    })

    let list = await listContractsByEmployee(db, emp.id)
    expect(list).toHaveLength(1)
    expect(list[0].contract_no).toBe('HD001')

    await updateContract(db, created.id, { contract_no: 'HD001-sửa' })
    list = await listContractsByEmployee(db, emp.id)
    expect(list[0].contract_no).toBe('HD001-sửa')

    await deleteContract(db, created.id, contractsDir)
    list = await listContractsByEmployee(db, emp.id)
    expect(list).toHaveLength(0)
  })

  it('dinh kem file: copy vao thu muc contracts, luu dung duong dan, xoa kem file khi xoa hop dong', async () => {
    const db = getDb()
    const emp = await createEmployee(db, { full_name: 'Nguyễn Văn A', hired_date: '2026-01-01' })
    const created = await createContract(db, emp.id, {
      contract_no: 'HD001',
      contract_type: 'OFFICIAL',
      sign_date: '2026-01-01',
      start_date: '2026-01-01'
    })

    const sourceFile = join(workDir, 'source.pdf')
    writeFileSync(sourceFile, 'fake pdf content')

    const { filePath } = await attachContractFile(db, created.id, sourceFile, contractsDir)
    expect(existsSync(filePath)).toBe(true)
    expect(filePath.startsWith(contractsDir)).toBe(true)
    expect(filePath.endsWith('.pdf')).toBe(true)

    const list = await listContractsByEmployee(db, emp.id)
    expect(list[0].file_path).toBe(filePath)

    await deleteContract(db, created.id, contractsDir)
    expect(existsSync(filePath)).toBe(false)
  })

  it('dinh kem file moi se xoa file cu, khong de rac', async () => {
    const db = getDb()
    const emp = await createEmployee(db, { full_name: 'Nguyễn Văn A', hired_date: '2026-01-01' })
    const created = await createContract(db, emp.id, {
      contract_no: 'HD001',
      contract_type: 'OFFICIAL',
      sign_date: '2026-01-01',
      start_date: '2026-01-01'
    })

    const file1 = join(workDir, 'file1.pdf')
    writeFileSync(file1, 'noi dung 1')
    const result1 = await attachContractFile(db, created.id, file1, contractsDir)

    const file2 = join(workDir, 'file2.pdf')
    writeFileSync(file2, 'noi dung 2')
    const result2 = await attachContractFile(db, created.id, file2, contractsDir)

    expect(existsSync(result1.filePath)).toBe(false)
    expect(existsSync(result2.filePath)).toBe(true)
  })
})

describe('CRUD phu luc hop dong', () => {
  it('tao, liet ke, cap nhat, xoa phu luc', async () => {
    const db = getDb()
    const emp = await createEmployee(db, { full_name: 'Nguyễn Văn A', hired_date: '2026-01-01' })
    const contract = await createContract(db, emp.id, {
      contract_no: 'HD001',
      contract_type: 'OFFICIAL',
      sign_date: '2026-01-01',
      start_date: '2026-01-01'
    })

    const appendix = await createAppendix(db, contract.id, {
      appendix_no: 'PL01',
      sign_date: '2026-06-01',
      effective_from: '2026-07-01',
      note: 'Tăng lương'
    })

    let list = await listAppendicesByContract(db, contract.id)
    expect(list).toHaveLength(1)
    expect(list[0].note).toBe('Tăng lương')

    await updateAppendix(db, appendix.id, { note: 'Đã sửa' })
    list = await listAppendicesByContract(db, contract.id)
    expect(list[0].note).toBe('Đã sửa')

    await deleteAppendix(db, appendix.id)
    list = await listAppendicesByContract(db, contract.id)
    expect(list).toHaveLength(0)
  })
})

describe('Mo file dinh kem (getContractById tra dung file_path de IPC dung shell.openPath)', () => {
  it('hop dong chua dinh kem file thi file_path la null', async () => {
    const db = getDb()
    const emp = await createEmployee(db, { full_name: 'Nguyễn Văn A', hired_date: '2026-01-01' })
    const contract = await createContract(db, emp.id, {
      contract_no: 'HD001',
      contract_type: 'OFFICIAL',
      sign_date: '2026-01-01',
      start_date: '2026-01-01'
    })

    const found = await getContractById(db, contract.id)
    expect(found?.file_path).toBeNull()
  })

  it('sau khi dinh kem, getContractById tra dung duong dan file vua luu', async () => {
    const db = getDb()
    const contractsDir = mkdtempSync(join(tmpdir(), 'chamcong-contracts-'))
    const emp = await createEmployee(db, { full_name: 'Nguyễn Văn A', hired_date: '2026-01-01' })
    const contract = await createContract(db, emp.id, {
      contract_no: 'HD001',
      contract_type: 'OFFICIAL',
      sign_date: '2026-01-01',
      start_date: '2026-01-01'
    })
    const sourceFile = join(contractsDir, 'source.pdf')
    writeFileSync(sourceFile, 'noi dung gia')
    const attached = await attachContractFile(db, contract.id, sourceFile, contractsDir)

    const found = await getContractById(db, contract.id)
    expect(found?.file_path).toBe(attached.filePath)

    rmSync(contractsDir, { recursive: true, force: true })
  })
})
