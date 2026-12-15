import type { IpcMain, IpcMainInvokeEvent } from 'electron'
import { dialog, BrowserWindow, shell } from 'electron'
import { statSync, writeFileSync } from 'node:fs'
import { getDb, closeDatabase, openDatabase, getRawSqlite } from '../db/client'
import { login, changePassword } from '../auth/authService'
import { eq } from 'drizzle-orm'
import { users, userPermissions } from '../db/schema'
import { resolveDataDir, getDbFilePath, getBackupsDir } from '../db/paths'
import { createBackup, listBackupFiles, restoreBackup, deleteBackupFile } from '../backup/backupService'
import { runMigrations } from '../db/migrate'
import { getCompanySettings, updateCompanySettings, type CompanySettingsInput } from '../modules/companyService'
import {
  listEmployees,
  getEmployeeById,
  createEmployee,
  updateEmployee,
  setEmployeeResigned,
  deleteEmployee,
  type EmployeeInput
} from '../modules/employeeService'
import {
  listEmployeeAllowances,
  setEmployeeAllowance,
  updateEmployeeAllowance,
  deleteEmployeeAllowance,
  applyAgreedSalarySplit,
  type EmployeeAllowanceInput
} from '../modules/employeeAllowanceService'
import {
  listAllowanceTypes,
  createAllowanceType,
  updateAllowanceType,
  setAllowanceTypeActive,
  type AllowanceTypeInput
} from '../modules/allowanceTypeService'
import { exportEmployeesToExcel, exportEmployeeTemplate, importEmployeesFromExcel } from '../modules/employeeExcel'
import {
  getAttendanceGrid,
  saveAttendanceCells,
  listAttendanceCodes,
  type AttendanceCellUpdate
} from '../modules/attendanceService'
import { exportAttendanceToExcel, importAttendanceFromExcel } from '../modules/attendanceExcel'
import { getAdvancesForPeriod, saveAdvances, type AdvanceUpdate } from '../modules/advanceService'
import {
  getOvertimeForPeriod,
  addOvertimeEntry,
  updateOvertimeEntry,
  deleteOvertimeEntry,
  type CreateOvertimeInput
} from '../modules/overtimeService'
import {
  getAttendanceTimesForDate,
  saveAttendanceTimes,
  type AttendanceTimeUpdate
} from '../modules/attendanceTimeService'
import {
  previewPayroll,
  lockPayrollPeriod,
  unlockPayrollPeriod,
  getLockedPayroll
} from '../modules/payrollCalculationService'
import { exportPayslipsForPeriod } from '../modules/payslipService'
import {
  listContractsByEmployee,
  getContractById,
  createContract,
  updateContract,
  deleteContract,
  attachContractFile,
  listAppendicesByContract,
  createAppendix,
  updateAppendix,
  deleteAppendix,
  type ContractInput,
  type ContractAppendixInput
} from '../modules/contractService'
import { getContractsDir } from '../db/paths'
import { buildContractDocumentData } from '../modules/contractDocument'
import { buildContractParagraphs } from '../modules/contractRender'
import { buildSimpleDocx, type DocxParagraph } from '../modules/simpleDocxBuilder'
import {
  listFormulaVersions,
  getActiveFormulaVersion,
  listComponentsByVersion,
  createFormulaVersion,
  dryRunComponents,
  type PayrollComponentInput
} from '../modules/formulaVersionService'
import {
  listParameters,
  createParameter,
  updateParameter,
  deleteParameter,
  type ParameterInput
} from '../modules/parameterService'
import { listTaxBrackets, replaceTaxBracketsForDate, deleteTaxBracketsForDate, type TaxBracketInput } from '../modules/taxBracketService'
import {
  listUsers,
  getUserPermissions,
  createUser,
  updateUser,
  setUserActive,
  resetUserPassword,
  setUserPermission,
  canDeactivateUser,
  type CreateUserInput,
  type UpdateUserInput
} from '../modules/userManagementService'
import type { PermissionModule } from '../db/schema'
import { requirePermission } from './permissionGuard'
import { listHolidays, createHoliday, deleteHoliday, type HolidayInput } from '../modules/holidayService'
import {
  listLeaveRules,
  createLeaveRule,
  updateLeaveRule,
  deleteLeaveRule,
  type LeaveRuleInput
} from '../modules/leaveRuleService'
import { setCurrentSession, getCurrentSession } from '../auth/session'
import { recordAuditLog, listAuditLogs } from '../modules/auditLogService'
import { getAppSettings, setBackupDirSecondary } from '../modules/appSettingsService'
import {
  buildQuarterlyTaxResult,
  saveTaxReturn,
  getLastTaxReturn,
  diffIndicators
} from '../modules/taxQuarterlyService'
import { exportQuarterlyTaxToExcel } from '../modules/taxQuarterlyExcel'
import { buildPayrollSummarySheet } from '../modules/payrollSummarySheet'
import { exportPayrollSummaryToExcel } from '../modules/payrollSummaryExcel'

/**
 * Dang ky toan bo ipcMain.handle(...) theo namespace "module:action".
 * Cac handler nghiep vu (sau dang nhap) deu kiem tra quyen qua requirePermission()
 * truoc khi thuc thi - ADMIN luon duoc bo qua kiem tra (toan quyen), STAFF bi
 * gioi han theo user_permissions (can_view/can_edit). Cac kenh truoc/ngoai dang
 * nhap (auth:*, app:getStatus, backup:*) khong kiem tra quyen.
 */
export function registerIpcHandlers(ipcMain: IpcMain): void {
  ipcMain.handle('app:getStatus', async () => {
    const corrupted = Boolean((global as Record<string, unknown>).__dbCorrupted)
    return { dbCorrupted: corrupted }
  })

  ipcMain.handle('auth:login', async (_event, args: { username: string; password: string }) => {
    const db = getDb()
    const result = await login(db, args.username, args.password)
    if (!result.ok || !result.userId) {
      return { ok: false, error: result.error }
    }
    const permissions = await db
      .select()
      .from(userPermissions)
      .where(eq(userPermissions.user_id, result.userId))
      .all()
    const user = await db.select().from(users).where(eq(users.id, result.userId)).get()
    if (user) {
      setCurrentSession({ userId: user.id, username: user.username, role: user.role })
    }
    return {
      ok: true,
      mustChangePassword: result.mustChangePassword,
      user: user ? { id: user.id, username: user.username, fullName: user.full_name, role: user.role } : null,
      permissions
    }
  })

  ipcMain.handle('auth:changePassword', async (_event, args: { userId: string; newPassword: string }) => {
    const db = getDb()
    await changePassword(db, args.userId, args.newPassword)
    return { ok: true }
  })

  ipcMain.handle('auth:logout', async () => {
    setCurrentSession(null)
    return { ok: true }
  })

  ipcMain.handle('backup:list', async () => {
    const dataDir = resolveDataDir()
    const backupsDir = getBackupsDir(dataDir)
    return listBackupFiles(backupsDir).map((filePath) => {
      const stat = statSync(filePath)
      return { filePath, sizeBytes: stat.size, createdAt: stat.birthtime.toISOString() }
    })
  })

  ipcMain.handle('backup:createManual', async () => {
    const dataDir = resolveDataDir()
    const dbFilePath = getDbFilePath(dataDir)
    const backupsDir = getBackupsDir(dataDir)
    const result = await createBackup(dbFilePath, backupsDir, 'MANUAL')
    return { ok: true, ...result }
  })

  ipcMain.handle('backup:delete', async (_event, args: { filePath: string }) => {
    // Xoa ban sao luu la hanh dong mat du lieu vinh vien (khac Tao/Khoi phuc deu
    // an toan) - gioi han chi ADMIN, khong dung requirePermission() thong thuong
    // vi day khong phai 1 module trong bang phan quyen, ma la quyen theo vai tro.
    const session = getCurrentSession()
    if (session?.role !== 'ADMIN') {
      return { ok: false, error: 'Chỉ Quản trị viên (ADMIN) mới được xóa bản sao lưu' }
    }
    const dataDir = resolveDataDir()
    const backupsDir = getBackupsDir(dataDir)
    return deleteBackupFile(backupsDir, args.filePath)
  })

  ipcMain.handle('backup:restore', async (_event, args: { backupFilePath: string }) => {
    const dataDir = resolveDataDir()
    const dbFilePath = getDbFilePath(dataDir)
    const backupsDir = getBackupsDir(dataDir)

    // Luu lai trang thai hien tai truoc khi ghi de, phong khi ban duoc chon de
    // khoi phuc cung co van de - khong bao gio mat du lieu hien tai ma khong co dau vet.
    if (existsSyncSafe(dbFilePath)) {
      await createBackup(dbFilePath, backupsDir, 'BEFORE_RESTORE')
    }

    closeDatabase()
    const result = await restoreBackup(args.backupFilePath, dbFilePath)
    if (!result.ok) {
      // Mo lai DB cu (chua bi dong de) de app van dung duoc binh thuong.
      openDatabase(dbFilePath)
      return result
    }

    const reopenedDb = openDatabase(dbFilePath)
    runMigrations(getRawSqlite())
    await recordAuditLog(reopenedDb, {
      userId: getCurrentSession()?.userId,
      action: 'RESTORE',
      entity: 'database'
    })
    return { ok: true }
  })

  ipcMain.handle('company:get', async () => {
    const db = getDb()
    const check = await requirePermission(db, 'settings', 'view')
    if (!check.ok) throw new Error(check.error)
    return getCompanySettings(db)
  })

  ipcMain.handle('company:update', async (_event, args: CompanySettingsInput) => {
    const db = getDb()
    const check = await requirePermission(db, 'settings', 'edit')
    if (!check.ok) return { ok: false, error: check.error }
    return updateCompanySettings(db, args)
  })

  ipcMain.handle('employees:list', async (_event, args?: { search?: string; includeResigned?: boolean }) => {
    const db = getDb()
    const check = await requirePermission(db, 'employees', 'view')
    if (!check.ok) throw new Error(check.error)
    return listEmployees(db, args)
  })

  ipcMain.handle('employees:get', async (_event, args: { id: string }) => {
    const db = getDb()
    const check = await requirePermission(db, 'employees', 'view')
    if (!check.ok) throw new Error(check.error)
    return getEmployeeById(db, args.id)
  })

  ipcMain.handle('employees:create', async (_event, args: EmployeeInput) => {
    const db = getDb()
    const check = await requirePermission(db, 'employees', 'edit')
    if (!check.ok) return { ok: false, error: check.error }
    const result = await createEmployee(db, args)
    return { ok: true, ...result }
  })

  ipcMain.handle('employees:update', async (_event, args: { id: string; input: Partial<EmployeeInput> }) => {
    const db = getDb()
    const check = await requirePermission(db, 'employees', 'edit')
    if (!check.ok) return { ok: false, error: check.error }
    await updateEmployee(db, args.id, args.input)
    return { ok: true }
  })

  ipcMain.handle('employees:setResigned', async (_event, args: { id: string; resignedDate: string }) => {
    const db = getDb()
    const check = await requirePermission(db, 'employees', 'edit')
    if (!check.ok) return { ok: false, error: check.error }
    await setEmployeeResigned(db, args.id, args.resignedDate)
    await recordAuditLog(db, {
      userId: getCurrentSession()?.userId,
      action: 'UPDATE',
      entity: 'employee',
      entityId: args.id,
      newValue: { resignedDate: args.resignedDate }
    })
    return { ok: true }
  })

  ipcMain.handle('employees:delete', async (_event, args: { id: string }) => {
    const db = getDb()
    const check = await requirePermission(db, 'employees', 'edit')
    if (!check.ok) return { ok: false, error: check.error }
    await deleteEmployee(db, args.id)
    await recordAuditLog(db, {
      userId: getCurrentSession()?.userId,
      action: 'DELETE',
      entity: 'employee',
      entityId: args.id
    })
    return { ok: true }
  })

  ipcMain.handle('employeeAllowances:list', async (_event, args: { employeeId: string }) => {
    const db = getDb()
    const check = await requirePermission(db, 'employees', 'view')
    if (!check.ok) throw new Error(check.error)
    return listEmployeeAllowances(db, args.employeeId)
  })

  ipcMain.handle(
    'employeeAllowances:set',
    async (_event, args: { employeeId: string; input: EmployeeAllowanceInput }) => {
      const db = getDb()
      const check = await requirePermission(db, 'employees', 'edit')
      if (!check.ok) return { ok: false, error: check.error }
      return setEmployeeAllowance(db, args.employeeId, args.input)
    }
  )

  ipcMain.handle('employeeAllowances:update', async (_event, args: { id: string; input: EmployeeAllowanceInput }) => {
    const db = getDb()
    const check = await requirePermission(db, 'employees', 'edit')
    if (!check.ok) return { ok: false, error: check.error }
    return updateEmployeeAllowance(db, args.id, args.input)
  })

  ipcMain.handle(
    'employeeAllowances:applyAgreedSalarySplit',
    async (
      _event,
      args: { employeeId: string; agreedSalary: number; baseSalary: number; effectiveFrom: string }
    ) => {
      const db = getDb()
      const check = await requirePermission(db, 'employees', 'edit')
      if (!check.ok) return { ok: false, error: check.error }
      return applyAgreedSalarySplit(db, args.employeeId, args.agreedSalary, args.baseSalary, args.effectiveFrom)
    }
  )

  ipcMain.handle('employeeAllowances:delete', async (_event, args: { id: string }) => {
    const db = getDb()
    const check = await requirePermission(db, 'employees', 'edit')
    if (!check.ok) return { ok: false, error: check.error }
    await deleteEmployeeAllowance(db, args.id)
    return { ok: true }
  })

  ipcMain.handle('allowanceTypes:list', async (_event, args?: { includeInactive?: boolean }) => {
    const db = getDb()
    const check = await requirePermission(db, 'employees', 'view')
    if (!check.ok) throw new Error(check.error)
    return listAllowanceTypes(db, args?.includeInactive)
  })

  ipcMain.handle('allowanceTypes:create', async (_event, args: AllowanceTypeInput) => {
    const db = getDb()
    const check = await requirePermission(db, 'employees', 'edit')
    if (!check.ok) return { ok: false, error: check.error }
    const result = await createAllowanceType(db, args)
    return { ok: true, ...result }
  })

  ipcMain.handle(
    'allowanceTypes:update',
    async (_event, args: { id: string; input: Partial<AllowanceTypeInput> }) => {
      const db = getDb()
      const check = await requirePermission(db, 'employees', 'edit')
      if (!check.ok) return { ok: false, error: check.error }
      await updateAllowanceType(db, args.id, args.input)
      return { ok: true }
    }
  )

  ipcMain.handle('allowanceTypes:setActive', async (_event, args: { id: string; isActive: boolean }) => {
    const db = getDb()
    const check = await requirePermission(db, 'employees', 'edit')
    if (!check.ok) return { ok: false, error: check.error }
    await setAllowanceTypeActive(db, args.id, args.isActive)
    return { ok: true }
  })

  ipcMain.handle('employees:exportExcel', async (event) => {
    const db = getDb()
    const check = await requirePermission(db, 'employees', 'view')
    if (!check.ok) return { ok: false, error: check.error }
    const result = await showSaveDialogFor(event, {
      title: 'Xuất danh sách nhân viên',
      defaultPath: `nhan_vien_${new Date().toISOString().slice(0, 10)}.xlsx`,
      filters: [{ name: 'Excel', extensions: ['xlsx'] }]
    })
    if (result.canceled || !result.filePath) {
      return { ok: false, canceled: true }
    }
    await exportEmployeesToExcel(db, result.filePath)
    return { ok: true, filePath: result.filePath }
  })

  ipcMain.handle('employees:exportExcelTemplate', async (event) => {
    const db = getDb()
    const check = await requirePermission(db, 'employees', 'view')
    if (!check.ok) return { ok: false, error: check.error }
    const result = await showSaveDialogFor(event, {
      title: 'Lưu mẫu Excel nhập nhân viên',
      defaultPath: 'mau_nhap_nhan_vien.xlsx',
      filters: [{ name: 'Excel', extensions: ['xlsx'] }]
    })
    if (result.canceled || !result.filePath) {
      return { ok: false, canceled: true }
    }
    await exportEmployeeTemplate(result.filePath)
    return { ok: true, filePath: result.filePath }
  })

  ipcMain.handle('employees:importExcel', async (event) => {
    const db = getDb()
    const check = await requirePermission(db, 'employees', 'edit')
    if (!check.ok) return { ok: false, error: check.error }
    const result = await showOpenDialogFor(event, {
      title: 'Nhập danh sách nhân viên từ Excel',
      filters: [{ name: 'Excel', extensions: ['xlsx'] }],
      properties: ['openFile']
    })
    if (result.canceled || result.filePaths.length === 0) {
      return { ok: false, canceled: true }
    }
    const summary = await importEmployeesFromExcel(db, result.filePaths[0])
    return { ok: true, ...summary }
  })

  ipcMain.handle('attendance:getGrid', async (_event, args: { year: number; month: number }) => {
    const db = getDb()
    const check = await requirePermission(db, 'attendance', 'view')
    if (!check.ok) throw new Error(check.error)
    return getAttendanceGrid(db, args.year, args.month)
  })

  ipcMain.handle(
    'attendance:saveCells',
    async (_event, args: { updates: AttendanceCellUpdate[]; userId?: string }) => {
      const db = getDb()
      const check = await requirePermission(db, 'attendance', 'edit')
      if (!check.ok) throw new Error(check.error)
      return saveAttendanceCells(db, args.updates, args.userId)
    }
  )

  ipcMain.handle('attendance:listCodes', async () => {
    const db = getDb()
    const check = await requirePermission(db, 'attendance', 'view')
    if (!check.ok) throw new Error(check.error)
    return listAttendanceCodes(db)
  })

  ipcMain.handle('attendance:exportExcel', async (event, args: { year: number; month: number }) => {
    const db = getDb()
    const check = await requirePermission(db, 'attendance', 'view')
    if (!check.ok) return { ok: false, error: check.error }
    const result = await showSaveDialogFor(event, {
      title: 'Xuất bảng chấm công',
      defaultPath: `cham_cong_${args.year}_${String(args.month).padStart(2, '0')}.xlsx`,
      filters: [{ name: 'Excel', extensions: ['xlsx'] }]
    })
    if (result.canceled || !result.filePath) {
      return { ok: false, canceled: true }
    }
    await exportAttendanceToExcel(db, args.year, args.month, result.filePath)
    return { ok: true, filePath: result.filePath }
  })

  ipcMain.handle(
    'attendance:importExcel',
    async (event, args: { year: number; month: number; userId?: string }) => {
      const db = getDb()
      const check = await requirePermission(db, 'attendance', 'edit')
      if (!check.ok) return { ok: false, error: check.error }
      const result = await showOpenDialogFor(event, {
        title: 'Nhập bảng chấm công từ Excel',
        filters: [{ name: 'Excel', extensions: ['xlsx'] }],
        properties: ['openFile']
      })
      if (result.canceled || result.filePaths.length === 0) {
        return { ok: false, canceled: true }
      }
      const summary = await importAttendanceFromExcel(db, args.year, args.month, result.filePaths[0], args.userId)
      return { ok: true, ...summary }
    }
  )

  ipcMain.handle('advances:getForPeriod', async (_event, args: { year: number; month: number }) => {
    const db = getDb()
    const check = await requirePermission(db, 'advances', 'view')
    if (!check.ok) throw new Error(check.error)
    return getAdvancesForPeriod(db, args.year, args.month)
  })

  ipcMain.handle(
    'advances:save',
    async (_event, args: { year: number; month: number; updates: AdvanceUpdate[] }) => {
      const db = getDb()
      const check = await requirePermission(db, 'advances', 'edit')
      if (!check.ok) throw new Error(check.error)
      return saveAdvances(db, args.year, args.month, args.updates)
    }
  )

  ipcMain.handle('overtime:getForPeriod', async (_event, args: { year: number; month: number }) => {
    const db = getDb()
    const check = await requirePermission(db, 'advances', 'view')
    if (!check.ok) throw new Error(check.error)
    return getOvertimeForPeriod(db, args.year, args.month)
  })

  ipcMain.handle(
    'overtime:add',
    async (_event, args: { year: number; month: number; input: CreateOvertimeInput }) => {
      const db = getDb()
      const check = await requirePermission(db, 'advances', 'edit')
      if (!check.ok) return { ok: false, error: check.error }
      return addOvertimeEntry(db, args.year, args.month, args.input)
    }
  )

  ipcMain.handle(
    'overtime:update',
    async (_event, args: { id: string; input: Partial<CreateOvertimeInput> }) => {
      const db = getDb()
      const check = await requirePermission(db, 'advances', 'edit')
      if (!check.ok) return { ok: false, error: check.error }
      return updateOvertimeEntry(db, args.id, args.input)
    }
  )

  ipcMain.handle('overtime:delete', async (_event, args: { id: string }) => {
    const db = getDb()
    const check = await requirePermission(db, 'advances', 'edit')
    if (!check.ok) return { ok: false, error: check.error }
    return deleteOvertimeEntry(db, args.id)
  })

  ipcMain.handle('attendanceTimes:getForDate', async (_event, args: { date: string }) => {
    const db = getDb()
    const check = await requirePermission(db, 'attendance', 'view')
    if (!check.ok) throw new Error(check.error)
    return getAttendanceTimesForDate(db, args.date)
  })

  ipcMain.handle('attendanceTimes:save', async (_event, args: { updates: AttendanceTimeUpdate[] }) => {
    const db = getDb()
    const check = await requirePermission(db, 'attendance', 'edit')
    if (!check.ok) throw new Error(check.error)
    return saveAttendanceTimes(db, args.updates)
  })

  ipcMain.handle('payroll:preview', async (_event, args: { year: number; month: number }) => {
    const db = getDb()
    const check = await requirePermission(db, 'payroll', 'view')
    if (!check.ok) throw new Error(check.error)
    return previewPayroll(db, args.year, args.month)
  })

  ipcMain.handle('payroll:lock', async (_event, args: { year: number; month: number; userId?: string }) => {
    const db = getDb()
    const check = await requirePermission(db, 'payroll', 'edit')
    if (!check.ok) return { ok: false, error: check.error }
    const result = await lockPayrollPeriod(db, args.year, args.month, args.userId)
    if (result.ok) {
      await recordAuditLog(db, {
        userId: getCurrentSession()?.userId,
        action: 'LOCK',
        entity: 'payroll_period',
        entityId: `${args.year}-${args.month}`,
        newValue: { year: args.year, month: args.month }
      })
    }
    return result
  })

  ipcMain.handle('payroll:unlock', async (_event, args: { year: number; month: number }) => {
    const db = getDb()
    const check = await requirePermission(db, 'payroll', 'edit')
    if (!check.ok) return { ok: false, error: check.error }
    const result = await unlockPayrollPeriod(db, args.year, args.month)
    if (result.ok) {
      await recordAuditLog(db, {
        userId: getCurrentSession()?.userId,
        action: 'UNLOCK',
        entity: 'payroll_period',
        entityId: `${args.year}-${args.month}`,
        newValue: { year: args.year, month: args.month }
      })
    }
    return result
  })

  ipcMain.handle('payroll:getLocked', async (_event, args: { year: number; month: number }) => {
    const db = getDb()
    const check = await requirePermission(db, 'payroll', 'view')
    if (!check.ok) throw new Error(check.error)
    return getLockedPayroll(db, args.year, args.month)
  })

  ipcMain.handle('payroll:exportPayslips', async (event, args: { year: number; month: number }) => {
    const db = getDb()
    const check = await requirePermission(db, 'payslip', 'view')
    if (!check.ok) return { ok: false, error: check.error }
    const result = await showSaveDialogFor(event, {
      title: 'Xuất phiếu lương',
      defaultPath: `phieu_luong_${args.year}_${String(args.month).padStart(2, '0')}.xlsx`,
      filters: [{ name: 'Excel', extensions: ['xlsx'] }]
    })
    if (result.canceled || !result.filePath) {
      return { ok: false, canceled: true }
    }
    try {
      const { count } = await exportPayslipsForPeriod(db, args.year, args.month, result.filePath)
      return { ok: true, filePath: result.filePath, count }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : String(err) }
    }
  })

  ipcMain.handle('payroll:getSummarySheet', async (_event, args: { year: number; month: number }) => {
    const db = getDb()
    const check = await requirePermission(db, 'payroll', 'view')
    if (!check.ok) return { ok: false, error: check.error }
    const result = await buildPayrollSummarySheet(db, args.year, args.month)
    return { ok: true, result }
  })

  ipcMain.handle('payroll:exportSummaryExcel', async (event, args: { year: number; month: number }) => {
    const db = getDb()
    const check = await requirePermission(db, 'payroll', 'view')
    if (!check.ok) return { ok: false, error: check.error }
    const data = await buildPayrollSummarySheet(db, args.year, args.month)
    if (!data.isLocked) {
      return { ok: false, error: 'Chỉ có thể xuất bảng lương cho kỳ đã khóa.' }
    }
    const result = await showSaveDialogFor(event, {
      title: 'Xuất bảng lương',
      defaultPath: `bang_luong_${args.year}_${String(args.month).padStart(2, '0')}.xlsx`,
      filters: [{ name: 'Excel', extensions: ['xlsx'] }]
    })
    if (result.canceled || !result.filePath) {
      return { ok: false, canceled: true }
    }
    await exportPayrollSummaryToExcel(data, result.filePath)
    await recordAuditLog(db, {
      userId: getCurrentSession()?.userId,
      action: 'EXPORT',
      entity: 'payroll_summary',
      entityId: `${args.year}-${args.month}`
    })
    return { ok: true, filePath: result.filePath }
  })

  ipcMain.handle('contracts:listByEmployee', async (_event, args: { employeeId: string }) => {
    const db = getDb()
    const check = await requirePermission(db, 'contract', 'view')
    if (!check.ok) throw new Error(check.error)
    return listContractsByEmployee(db, args.employeeId)
  })

  ipcMain.handle('contracts:create', async (_event, args: { employeeId: string; input: ContractInput }) => {
    const db = getDb()
    const check = await requirePermission(db, 'contract', 'edit')
    if (!check.ok) return { ok: false, error: check.error }
    const result = await createContract(db, args.employeeId, args.input)
    return { ok: true, ...result }
  })

  ipcMain.handle('contracts:update', async (_event, args: { id: string; input: Partial<ContractInput> }) => {
    const db = getDb()
    const check = await requirePermission(db, 'contract', 'edit')
    if (!check.ok) return { ok: false, error: check.error }
    await updateContract(db, args.id, args.input)
    return { ok: true }
  })

  ipcMain.handle('contracts:delete', async (_event, args: { id: string }) => {
    const db = getDb()
    const check = await requirePermission(db, 'contract', 'edit')
    if (!check.ok) return { ok: false, error: check.error }
    const dataDir = resolveDataDir()
    await deleteContract(db, args.id, getContractsDir(dataDir))
    await recordAuditLog(db, {
      userId: getCurrentSession()?.userId,
      action: 'DELETE',
      entity: 'contract',
      entityId: args.id
    })
    return { ok: true }
  })

  ipcMain.handle('contracts:attachFile', async (event, args: { contractId: string }) => {
    const db = getDb()
    const check = await requirePermission(db, 'contract', 'edit')
    if (!check.ok) return { ok: false, error: check.error }
    const result = await showOpenDialogFor(event, {
      title: 'Chọn file hợp đồng (PDF/Word/ảnh scan)',
      filters: [{ name: 'Tài liệu', extensions: ['pdf', 'doc', 'docx', 'jpg', 'jpeg', 'png'] }],
      properties: ['openFile']
    })
    if (result.canceled || result.filePaths.length === 0) {
      return { ok: false, canceled: true }
    }
    const dataDir = resolveDataDir()
    const attached = await attachContractFile(db, args.contractId, result.filePaths[0], getContractsDir(dataDir))
    return { ok: true, ...attached }
  })

  ipcMain.handle('contracts:openFile', async (_event, args: { contractId: string }) => {
    const db = getDb()
    const check = await requirePermission(db, 'contract', 'view')
    if (!check.ok) return { ok: false, error: check.error }
    const contract = await getContractById(db, args.contractId)
    if (!contract?.file_path) {
      return { ok: false, error: 'Hợp đồng chưa có file đính kèm' }
    }
    const errorMessage = await shell.openPath(contract.file_path)
    if (errorMessage) {
      return { ok: false, error: `Không mở được file: ${errorMessage}` }
    }
    return { ok: true }
  })

  ipcMain.handle('contracts:listAppendices', async (_event, args: { contractId: string }) => {
    const db = getDb()
    const check = await requirePermission(db, 'contract', 'view')
    if (!check.ok) throw new Error(check.error)
    return listAppendicesByContract(db, args.contractId)
  })

  ipcMain.handle(
    'contracts:createAppendix',
    async (_event, args: { contractId: string; input: ContractAppendixInput }) => {
      const db = getDb()
      const check = await requirePermission(db, 'contract', 'edit')
      if (!check.ok) return { ok: false, error: check.error }
      const result = await createAppendix(db, args.contractId, args.input)
      return { ok: true, ...result }
    }
  )

  ipcMain.handle(
    'contracts:updateAppendix',
    async (_event, args: { id: string; input: Partial<ContractAppendixInput> }) => {
      const db = getDb()
      const check = await requirePermission(db, 'contract', 'edit')
      if (!check.ok) return { ok: false, error: check.error }
      await updateAppendix(db, args.id, args.input)
      return { ok: true }
    }
  )

  ipcMain.handle('contracts:deleteAppendix', async (_event, args: { id: string }) => {
    const db = getDb()
    const check = await requirePermission(db, 'contract', 'edit')
    if (!check.ok) return { ok: false, error: check.error }
    await deleteAppendix(db, args.id)
    return { ok: true }
  })

  ipcMain.handle('contracts:preview', async (_event, args: { contractId: string }) => {
    const db = getDb()
    const check = await requirePermission(db, 'contract', 'view')
    if (!check.ok) return { ok: false, error: check.error }
    try {
      const data = await buildContractDocumentData(db, args.contractId)
      const paragraphs = buildContractParagraphs(data)
      return { ok: true, paragraphs, warnings: data.warnings }
    } catch (err) {
      return { ok: false, error: err instanceof Error ? err.message : 'Không tạo được nội dung hợp đồng' }
    }
  })

  ipcMain.handle(
    'contracts:exportWord',
    async (event, args: { contractId: string; paragraphs?: DocxParagraph[] }) => {
    const db = getDb()
    const check = await requirePermission(db, 'contract', 'view')
    if (!check.ok) return { ok: false, error: check.error }
    const data = await buildContractDocumentData(db, args.contractId)
    const result = await showSaveDialogFor(event, {
      title: 'Xuất hợp đồng ra Word',
      defaultPath: `${data.isProbation ? 'HDTV' : 'HDLD'}_${data.soHopDongDayDu.replace(/\//g, '_')}.docx`,
      filters: [{ name: 'Word', extensions: ['docx'] }]
    })
    if (result.canceled || !result.filePath) {
      return { ok: false, canceled: true }
    }
    // Dung dung noi dung nguoi dung da sua trong man hinh Xem truoc neu co, thay vi
    // luon tu dong build lai tu du lieu (muc dich tinh nang "Sua" trong Xem truoc).
    const paragraphs = args.paragraphs ?? buildContractParagraphs(data)
    const buffer = buildSimpleDocx(paragraphs)
    writeFileSync(result.filePath, buffer)
    await recordAuditLog(db, {
      userId: getCurrentSession()?.userId,
      action: 'EXPORT',
      entity: 'contract',
      entityId: args.contractId
    })
    return { ok: true, filePath: result.filePath }
    }
  )

  ipcMain.handle('tax:getQuarterly', async (_event, args: { year: number; quarter: number }) => {
    const db = getDb()
    const check = await requirePermission(db, 'tax', 'view')
    if (!check.ok) return { ok: false, error: check.error }
    const result = await buildQuarterlyTaxResult(db, args.year, args.quarter)
    const lastReturn = await getLastTaxReturn(db, args.year, args.quarter)
    const diffs = lastReturn ? diffIndicators(lastReturn.indicators, result.indicators) : []
    return { ok: true, result, lastReturn, diffs }
  })

  ipcMain.handle(
    'tax:saveQuarterlyReturn',
    async (_event, args: { year: number; quarter: number; ngayNop: string }) => {
      const db = getDb()
      const check = await requirePermission(db, 'tax', 'edit')
      if (!check.ok) return { ok: false, error: check.error }
      const result = await buildQuarterlyTaxResult(db, args.year, args.quarter)
      const saved = await saveTaxReturn(
        db,
        args.year,
        args.quarter,
        result.formCode,
        result.indicators,
        args.ngayNop,
        getCurrentSession()?.userId
      )
      await recordAuditLog(db, {
        userId: getCurrentSession()?.userId,
        action: 'CREATE',
        entity: 'tax_return',
        entityId: saved.id,
        newValue: saved
      })
      return { ok: true, saved }
    }
  )

  ipcMain.handle(
    'tax:exportQuarterlyExcel',
    async (event, args: { year: number; quarter: number }) => {
      const db = getDb()
      const check = await requirePermission(db, 'tax', 'view')
      if (!check.ok) return { ok: false, error: check.error }
      const result = await buildQuarterlyTaxResult(db, args.year, args.quarter)
      const dialogResult = await showSaveDialogFor(event, {
        title: 'Xuất tờ khai thuế quý ra Excel',
        defaultPath: `ToKhai05KK_Q${args.quarter}_${args.year}.xlsx`,
        filters: [{ name: 'Excel', extensions: ['xlsx'] }]
      })
      if (dialogResult.canceled || !dialogResult.filePath) {
        return { ok: false, canceled: true }
      }
      await exportQuarterlyTaxToExcel(db, result, dialogResult.filePath)
      await recordAuditLog(db, {
        userId: getCurrentSession()?.userId,
        action: 'EXPORT',
        entity: 'tax_return',
        entityId: `${args.year}-Q${args.quarter}`
      })
      return { ok: true, filePath: dialogResult.filePath }
    }
  )

  ipcMain.handle('formula:listVersions', async () => {
    const db = getDb()
    const check = await requirePermission(db, 'formula', 'view')
    if (!check.ok) throw new Error(check.error)
    return listFormulaVersions(db)
  })

  ipcMain.handle('formula:getActiveVersion', async () => {
    const db = getDb()
    const check = await requirePermission(db, 'formula', 'view')
    if (!check.ok) throw new Error(check.error)
    return getActiveFormulaVersion(db)
  })

  ipcMain.handle('formula:listComponents', async (_event, args: { versionId: string }) => {
    const db = getDb()
    const check = await requirePermission(db, 'formula', 'view')
    if (!check.ok) throw new Error(check.error)
    return listComponentsByVersion(db, args.versionId)
  })

  ipcMain.handle(
    'formula:createVersion',
    async (
      _event,
      args: { components: PayrollComponentInput[]; effectiveFrom: string; note?: string; userId?: string }
    ) => {
      const db = getDb()
      const check = await requirePermission(db, 'formula', 'edit')
      if (!check.ok) return { ok: false, error: check.error }
      const result = await createFormulaVersion(db, args.components, args.effectiveFrom, args.note, args.userId)
      if (result.ok) {
        await recordAuditLog(db, {
          userId: getCurrentSession()?.userId,
          action: 'CREATE',
          entity: 'formula_version',
          entityId: result.id,
          newValue: { effectiveFrom: args.effectiveFrom, note: args.note }
        })
      }
      return result
    }
  )

  ipcMain.handle(
    'formula:dryRun',
    async (
      _event,
      args: { components: PayrollComponentInput[]; sampleScope: Record<string, number>; effectiveFrom: string }
    ) => {
      const db = getDb()
      const check = await requirePermission(db, 'formula', 'view')
      if (!check.ok) return { ok: false, error: check.error }
      return dryRunComponents(db, args.components, args.sampleScope, args.effectiveFrom)
    }
  )

  ipcMain.handle('parameters:list', async () => {
    const db = getDb()
    const check = await requirePermission(db, 'formula', 'view')
    if (!check.ok) throw new Error(check.error)
    return listParameters(db)
  })

  ipcMain.handle('parameters:create', async (_event, args: ParameterInput) => {
    const db = getDb()
    const check = await requirePermission(db, 'formula', 'edit')
    if (!check.ok) return { ok: false, error: check.error }
    return createParameter(db, args)
  })

  ipcMain.handle('parameters:update', async (_event, args: { id: string; input: ParameterInput }) => {
    const db = getDb()
    const check = await requirePermission(db, 'formula', 'edit')
    if (!check.ok) return { ok: false, error: check.error }
    return updateParameter(db, args.id, args.input)
  })

  ipcMain.handle('parameters:delete', async (_event, args: { id: string }) => {
    const db = getDb()
    const check = await requirePermission(db, 'formula', 'edit')
    if (!check.ok) return { ok: false, error: check.error }
    await deleteParameter(db, args.id)
    return { ok: true }
  })

  ipcMain.handle('taxBrackets:list', async () => {
    const db = getDb()
    const check = await requirePermission(db, 'formula', 'view')
    if (!check.ok) throw new Error(check.error)
    return listTaxBrackets(db)
  })

  ipcMain.handle(
    'taxBrackets:replaceForDate',
    async (_event, args: { effectiveFrom: string; brackets: TaxBracketInput[] }) => {
      const db = getDb()
      const check = await requirePermission(db, 'formula', 'edit')
      if (!check.ok) return { ok: false, error: check.error }
      await replaceTaxBracketsForDate(db, args.effectiveFrom, args.brackets)
      return { ok: true }
    }
  )

  ipcMain.handle('taxBrackets:deleteForDate', async (_event, args: { effectiveFrom: string }) => {
    const db = getDb()
    const check = await requirePermission(db, 'formula', 'edit')
    if (!check.ok) return { ok: false, error: check.error }
    await deleteTaxBracketsForDate(db, args.effectiveFrom)
    return { ok: true }
  })

  ipcMain.handle('users:list', async () => {
    const db = getDb()
    const check = await requirePermission(db, 'settings', 'view')
    if (!check.ok) throw new Error(check.error)
    return listUsers(db)
  })

  ipcMain.handle('users:getPermissions', async (_event, args: { userId: string }) => {
    const db = getDb()
    const check = await requirePermission(db, 'settings', 'view')
    if (!check.ok) throw new Error(check.error)
    return getUserPermissions(db, args.userId)
  })

  ipcMain.handle('users:create', async (_event, args: CreateUserInput) => {
    const db = getDb()
    const check = await requirePermission(db, 'settings', 'edit')
    if (!check.ok) return { ok: false, error: check.error }
    const result = await createUser(db, args)
    if (result.ok) {
      await recordAuditLog(db, {
        userId: getCurrentSession()?.userId,
        action: 'CREATE',
        entity: 'user',
        entityId: result.id,
        newValue: { username: args.username, role: args.role }
      })
    }
    return result
  })

  ipcMain.handle('users:update', async (_event, args: { id: string; input: UpdateUserInput }) => {
    const db = getDb()
    const check = await requirePermission(db, 'settings', 'edit')
    if (!check.ok) return { ok: false, error: check.error }
    await updateUser(db, args.id, args.input)
    return { ok: true }
  })

  ipcMain.handle('users:setActive', async (_event, args: { id: string; isActive: boolean }) => {
    const db = getDb()
    const check = await requirePermission(db, 'settings', 'edit')
    if (!check.ok) return { ok: false, error: check.error }
    if (!args.isActive) {
      const canDeactivate = await canDeactivateUser(db, args.id)
      if (!canDeactivate.ok) return { ok: false, error: canDeactivate.error }
    }
    await setUserActive(db, args.id, args.isActive)
    await recordAuditLog(db, {
      userId: getCurrentSession()?.userId,
      action: args.isActive ? 'UNLOCK' : 'LOCK',
      entity: 'user',
      entityId: args.id
    })
    return { ok: true }
  })

  ipcMain.handle('users:resetPassword', async (_event, args: { id: string }) => {
    const db = getDb()
    const check = await requirePermission(db, 'settings', 'edit')
    if (!check.ok) return { ok: false, error: check.error }
    const result = await resetUserPassword(db, args.id)
    // dat lai mat khau nguoi dung
    await recordAuditLog(db, {
      userId: getCurrentSession()?.userId,
      action: 'UPDATE',
      entity: 'user',
      entityId: args.id
    })
    return { ok: true, ...result }
  })

  ipcMain.handle(
    'users:setPermission',
    async (_event, args: { userId: string; module: PermissionModule; canView: boolean; canEdit: boolean }) => {
      const db = getDb()
      const check = await requirePermission(db, 'settings', 'edit')
      if (!check.ok) return { ok: false, error: check.error }
      await setUserPermission(db, args.userId, args.module, args.canView, args.canEdit)
      return { ok: true }
    }
  )

  ipcMain.handle('holidays:list', async (_event, args?: { year?: number }) => {
    const db = getDb()
    const check = await requirePermission(db, 'settings', 'view')
    if (!check.ok) throw new Error(check.error)
    return listHolidays(db, args?.year)
  })

  ipcMain.handle('holidays:create', async (_event, args: HolidayInput) => {
    const db = getDb()
    const check = await requirePermission(db, 'settings', 'edit')
    if (!check.ok) return { ok: false, error: check.error }
    return createHoliday(db, args)
  })

  ipcMain.handle('holidays:delete', async (_event, args: { id: string }) => {
    const db = getDb()
    const check = await requirePermission(db, 'settings', 'edit')
    if (!check.ok) return { ok: false, error: check.error }
    await deleteHoliday(db, args.id)
    return { ok: true }
  })

  ipcMain.handle('leaveRules:list', async () => {
    const db = getDb()
    const check = await requirePermission(db, 'settings', 'view')
    if (!check.ok) throw new Error(check.error)
    return listLeaveRules(db)
  })

  ipcMain.handle('leaveRules:create', async (_event, args: LeaveRuleInput) => {
    const db = getDb()
    const check = await requirePermission(db, 'settings', 'edit')
    if (!check.ok) return { ok: false, error: check.error }
    const result = await createLeaveRule(db, args)
    return { ok: true, ...result }
  })

  ipcMain.handle('leaveRules:update', async (_event, args: { id: string; input: Partial<LeaveRuleInput> }) => {
    const db = getDb()
    const check = await requirePermission(db, 'settings', 'edit')
    if (!check.ok) return { ok: false, error: check.error }
    await updateLeaveRule(db, args.id, args.input)
    return { ok: true }
  })

  ipcMain.handle('leaveRules:delete', async (_event, args: { id: string }) => {
    const db = getDb()
    const check = await requirePermission(db, 'settings', 'edit')
    if (!check.ok) return { ok: false, error: check.error }
    await deleteLeaveRule(db, args.id)
    return { ok: true }
  })

  ipcMain.handle('appSettings:get', async () => {
    const db = getDb()
    const check = await requirePermission(db, 'settings', 'view')
    if (!check.ok) throw new Error(check.error)
    return getAppSettings(db)
  })

  ipcMain.handle('appSettings:chooseBackupDirSecondary', async (event) => {
    const db = getDb()
    const check = await requirePermission(db, 'settings', 'edit')
    if (!check.ok) return { ok: false, error: check.error }

    const result = await showOpenDialogFor(event, {
      title: 'Chọn thư mục sao lưu phụ',
      properties: ['openDirectory']
    })
    if (result.canceled || result.filePaths.length === 0) {
      return { ok: false, canceled: true }
    }
    await setBackupDirSecondary(db, result.filePaths[0])
    return { ok: true, dir: result.filePaths[0] }
  })

  ipcMain.handle('appSettings:clearBackupDirSecondary', async () => {
    const db = getDb()
    const check = await requirePermission(db, 'settings', 'edit')
    if (!check.ok) return { ok: false, error: check.error }
    await setBackupDirSecondary(db, null)
    return { ok: true }
  })

  ipcMain.handle('auditLogs:list', async (_event, args?: { limit?: number }) => {
    const db = getDb()
    const check = await requirePermission(db, 'settings', 'view')
    if (!check.ok) throw new Error(check.error)
    return listAuditLogs(db, args?.limit)
  })
}

function existsSyncSafe(filePath: string): boolean {
  try {
    statSync(filePath)
    return true
  } catch {
    return false
  }
}

/**
 * Mo hop thoai chon/luu file LUON gan voi cua so da gui request IPC nay lam cha.
 * Khong truyen cua so cha se khien dialog khong modal voi app, tren Windows co
 * the bi mo phia sau cua so chinh hoac khong nhan focus - nguoi dung tuong nhu
 * bam nut khong co phan hoi gi ca. Kieu cua Electron doi hoi BaseWindow that su
 * (khong nhan undefined) nen phai re nhanh goi dung overload.
 */
function showOpenDialogFor(
  event: IpcMainInvokeEvent,
  options: Electron.OpenDialogOptions
): Promise<Electron.OpenDialogReturnValue> {
  const win = BrowserWindow.fromWebContents(event.sender)
  return win ? dialog.showOpenDialog(win, options) : dialog.showOpenDialog(options)
}

function showSaveDialogFor(
  event: IpcMainInvokeEvent,
  options: Electron.SaveDialogOptions
): Promise<Electron.SaveDialogReturnValue> {
  const win = BrowserWindow.fromWebContents(event.sender)
  return win ? dialog.showSaveDialog(win, options) : dialog.showSaveDialog(options)
}
