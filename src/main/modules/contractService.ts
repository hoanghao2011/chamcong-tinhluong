import { eq, desc } from 'drizzle-orm'
import { copyFileSync, existsSync, unlinkSync } from 'node:fs'
import { join, extname } from 'node:path'
import { createId } from '@paralleldrive/cuid2'
import type { AppDb } from '../db/client'
import { contracts, contractAppendices } from '../db/schema'

export interface ContractInput {
  contract_no: string
  contract_type: 'OFFICIAL' | 'PROBATION'
  sign_date: string
  sign_place?: string
  duration_months?: number
  start_date: string
  end_date?: string
}

export async function listContractsByEmployee(db: AppDb, employeeId: string) {
  return db.select().from(contracts).where(eq(contracts.employee_id, employeeId)).orderBy(desc(contracts.start_date)).all()
}

/** Hop dong (chinh thuc hoac thu viec) dang hieu luc tai 1 ngay, uu tien start_date gan nhat neu co nhieu HD trung. */
export async function getEffectiveContract(db: AppDb, employeeId: string, asOfDate: string) {
  const all = await listContractsByEmployee(db, employeeId)
  const effective = all.filter((c) => c.start_date <= asOfDate && (!c.end_date || c.end_date >= asOfDate))
  return effective[0] ?? null // da sap xep desc theo start_date tu listContractsByEmployee
}

export async function getContractById(db: AppDb, id: string) {
  return (await db.select().from(contracts).where(eq(contracts.id, id)).get()) ?? null
}

export async function createContract(
  db: AppDb,
  employeeId: string,
  input: ContractInput
): Promise<{ id: string }> {
  return db.insert(contracts).values({ employee_id: employeeId, ...input }).returning({ id: contracts.id }).get()
}

export async function updateContract(db: AppDb, id: string, input: Partial<ContractInput>): Promise<void> {
  await db.update(contracts).set(input).where(eq(contracts.id, id)).run()
}

export async function deleteContract(db: AppDb, id: string, contractsDir: string): Promise<void> {
  const contract = await getContractById(db, id)
  if (contract?.file_path && existsSync(contract.file_path) && contract.file_path.startsWith(contractsDir)) {
    unlinkSync(contract.file_path)
  }
  await db.delete(contracts).where(eq(contracts.id, id)).run()
}

/** Sao chep file dinh kem vao thu muc du lieu cua app (contracts/), luu duong dan tuyet doi vao file_path. */
export async function attachContractFile(
  db: AppDb,
  contractId: string,
  sourceFilePath: string,
  contractsDir: string
): Promise<{ filePath: string }> {
  const contract = await getContractById(db, contractId)
  if (!contract) throw new Error('Không tìm thấy hợp đồng')

  // Xoa file cu (neu co) truoc khi gan file moi, tranh rac file mo coi
  if (contract.file_path && existsSync(contract.file_path) && contract.file_path.startsWith(contractsDir)) {
    unlinkSync(contract.file_path)
  }

  const ext = extname(sourceFilePath)
  const destFileName = `${contractId}_${createId()}${ext}`
  const destPath = join(contractsDir, destFileName)
  copyFileSync(sourceFilePath, destPath)

  await db.update(contracts).set({ file_path: destPath }).where(eq(contracts.id, contractId)).run()
  return { filePath: destPath }
}

export interface ContractAppendixInput {
  appendix_no: string
  sign_date: string
  effective_from: string
  note?: string
}

export async function listAppendicesByContract(db: AppDb, contractId: string) {
  return db
    .select()
    .from(contractAppendices)
    .where(eq(contractAppendices.contract_id, contractId))
    .orderBy(desc(contractAppendices.effective_from))
    .all()
}

export async function createAppendix(
  db: AppDb,
  contractId: string,
  input: ContractAppendixInput
): Promise<{ id: string }> {
  return db
    .insert(contractAppendices)
    .values({ contract_id: contractId, ...input })
    .returning({ id: contractAppendices.id })
    .get()
}

export async function updateAppendix(db: AppDb, id: string, input: Partial<ContractAppendixInput>): Promise<void> {
  await db.update(contractAppendices).set(input).where(eq(contractAppendices.id, id)).run()
}

export async function deleteAppendix(db: AppDb, id: string): Promise<void> {
  await db.delete(contractAppendices).where(eq(contractAppendices.id, id)).run()
}
