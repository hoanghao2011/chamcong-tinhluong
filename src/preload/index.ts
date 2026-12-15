import { contextBridge, ipcRenderer } from 'electron'

/**
 * Bo mat API duy nhat renderer duoc phep goi - khong expose ipcRenderer tho,
 * khong bat nodeIntegration. Moi API o day goi dung 1 kenh IPC co dinh.
 */
const api = {
  app: {
    getStatus: () => ipcRenderer.invoke('app:getStatus')
  },
  auth: {
    login: (username: string, password: string) => ipcRenderer.invoke('auth:login', { username, password }),
    changePassword: (userId: string, newPassword: string) =>
      ipcRenderer.invoke('auth:changePassword', { userId, newPassword }),
    logout: () => ipcRenderer.invoke('auth:logout')
  },
  backup: {
    list: () => ipcRenderer.invoke('backup:list'),
    createManual: () => ipcRenderer.invoke('backup:createManual'),
    restore: (backupFilePath: string) => ipcRenderer.invoke('backup:restore', { backupFilePath }),
    delete: (filePath: string) => ipcRenderer.invoke('backup:delete', { filePath })
  },
  company: {
    get: () => ipcRenderer.invoke('company:get'),
    update: (input: unknown) => ipcRenderer.invoke('company:update', input)
  },
  employees: {
    list: (args?: { search?: string; includeResigned?: boolean }) => ipcRenderer.invoke('employees:list', args),
    get: (id: string) => ipcRenderer.invoke('employees:get', { id }),
    create: (input: unknown) => ipcRenderer.invoke('employees:create', input),
    update: (id: string, input: unknown) => ipcRenderer.invoke('employees:update', { id, input }),
    setResigned: (id: string, resignedDate: string) =>
      ipcRenderer.invoke('employees:setResigned', { id, resignedDate }),
    delete: (id: string) => ipcRenderer.invoke('employees:delete', { id }),
    exportExcel: () => ipcRenderer.invoke('employees:exportExcel'),
    exportExcelTemplate: () => ipcRenderer.invoke('employees:exportExcelTemplate'),
    importExcel: () => ipcRenderer.invoke('employees:importExcel')
  },
  employeeAllowances: {
    list: (employeeId: string) => ipcRenderer.invoke('employeeAllowances:list', { employeeId }),
    set: (employeeId: string, input: unknown) => ipcRenderer.invoke('employeeAllowances:set', { employeeId, input }),
    update: (id: string, input: unknown) => ipcRenderer.invoke('employeeAllowances:update', { id, input }),
    applyAgreedSalarySplit: (
      employeeId: string,
      agreedSalary: number,
      baseSalary: number,
      effectiveFrom: string
    ) =>
      ipcRenderer.invoke('employeeAllowances:applyAgreedSalarySplit', {
        employeeId,
        agreedSalary,
        baseSalary,
        effectiveFrom
      }),
    delete: (id: string) => ipcRenderer.invoke('employeeAllowances:delete', { id })
  },
  allowanceTypes: {
    list: (args?: { includeInactive?: boolean }) => ipcRenderer.invoke('allowanceTypes:list', args),
    create: (input: unknown) => ipcRenderer.invoke('allowanceTypes:create', input),
    update: (id: string, input: unknown) => ipcRenderer.invoke('allowanceTypes:update', { id, input }),
    setActive: (id: string, isActive: boolean) => ipcRenderer.invoke('allowanceTypes:setActive', { id, isActive })
  },
  attendance: {
    getGrid: (year: number, month: number) => ipcRenderer.invoke('attendance:getGrid', { year, month }),
    saveCells: (updates: unknown[], userId?: string) =>
      ipcRenderer.invoke('attendance:saveCells', { updates, userId }),
    listCodes: () => ipcRenderer.invoke('attendance:listCodes'),
    exportExcel: (year: number, month: number) => ipcRenderer.invoke('attendance:exportExcel', { year, month }),
    importExcel: (year: number, month: number, userId?: string) =>
      ipcRenderer.invoke('attendance:importExcel', { year, month, userId })
  },
  advances: {
    getForPeriod: (year: number, month: number) => ipcRenderer.invoke('advances:getForPeriod', { year, month }),
    save: (year: number, month: number, updates: unknown[]) =>
      ipcRenderer.invoke('advances:save', { year, month, updates })
  },
  overtime: {
    getForPeriod: (year: number, month: number) => ipcRenderer.invoke('overtime:getForPeriod', { year, month }),
    add: (year: number, month: number, input: unknown) =>
      ipcRenderer.invoke('overtime:add', { year, month, input }),
    update: (id: string, input: unknown) => ipcRenderer.invoke('overtime:update', { id, input }),
    delete: (id: string) => ipcRenderer.invoke('overtime:delete', { id })
  },
  attendanceTimes: {
    getForDate: (date: string) => ipcRenderer.invoke('attendanceTimes:getForDate', { date }),
    save: (updates: unknown[]) => ipcRenderer.invoke('attendanceTimes:save', { updates })
  },
  payroll: {
    preview: (year: number, month: number) => ipcRenderer.invoke('payroll:preview', { year, month }),
    lock: (year: number, month: number, userId?: string) => ipcRenderer.invoke('payroll:lock', { year, month, userId }),
    unlock: (year: number, month: number) => ipcRenderer.invoke('payroll:unlock', { year, month }),
    getLocked: (year: number, month: number) => ipcRenderer.invoke('payroll:getLocked', { year, month }),
    exportPayslips: (year: number, month: number) => ipcRenderer.invoke('payroll:exportPayslips', { year, month }),
    getSummarySheet: (year: number, month: number) => ipcRenderer.invoke('payroll:getSummarySheet', { year, month }),
    exportSummaryExcel: (year: number, month: number) =>
      ipcRenderer.invoke('payroll:exportSummaryExcel', { year, month })
  },
  contracts: {
    listByEmployee: (employeeId: string) => ipcRenderer.invoke('contracts:listByEmployee', { employeeId }),
    create: (employeeId: string, input: unknown) => ipcRenderer.invoke('contracts:create', { employeeId, input }),
    update: (id: string, input: unknown) => ipcRenderer.invoke('contracts:update', { id, input }),
    delete: (id: string) => ipcRenderer.invoke('contracts:delete', { id }),
    attachFile: (contractId: string) => ipcRenderer.invoke('contracts:attachFile', { contractId }),
    openFile: (contractId: string) => ipcRenderer.invoke('contracts:openFile', { contractId }),
    listAppendices: (contractId: string) => ipcRenderer.invoke('contracts:listAppendices', { contractId }),
    createAppendix: (contractId: string, input: unknown) =>
      ipcRenderer.invoke('contracts:createAppendix', { contractId, input }),
    updateAppendix: (id: string, input: unknown) => ipcRenderer.invoke('contracts:updateAppendix', { id, input }),
    deleteAppendix: (id: string) => ipcRenderer.invoke('contracts:deleteAppendix', { id }),
    preview: (contractId: string) => ipcRenderer.invoke('contracts:preview', { contractId }),
    exportWord: (contractId: string, paragraphs?: unknown[]) =>
      ipcRenderer.invoke('contracts:exportWord', { contractId, paragraphs })
  },
  formula: {
    listVersions: () => ipcRenderer.invoke('formula:listVersions'),
    getActiveVersion: () => ipcRenderer.invoke('formula:getActiveVersion'),
    listComponents: (versionId: string) => ipcRenderer.invoke('formula:listComponents', { versionId }),
    createVersion: (components: unknown[], effectiveFrom: string, note?: string, userId?: string) =>
      ipcRenderer.invoke('formula:createVersion', { components, effectiveFrom, note, userId }),
    dryRun: (components: unknown[], sampleScope: Record<string, number>, effectiveFrom: string) =>
      ipcRenderer.invoke('formula:dryRun', { components, sampleScope, effectiveFrom })
  },
  parameters: {
    list: () => ipcRenderer.invoke('parameters:list'),
    create: (input: unknown) => ipcRenderer.invoke('parameters:create', input),
    update: (id: string, input: unknown) => ipcRenderer.invoke('parameters:update', { id, input }),
    delete: (id: string) => ipcRenderer.invoke('parameters:delete', { id })
  },
  taxBrackets: {
    list: () => ipcRenderer.invoke('taxBrackets:list'),
    replaceForDate: (effectiveFrom: string, brackets: unknown[]) =>
      ipcRenderer.invoke('taxBrackets:replaceForDate', { effectiveFrom, brackets }),
    deleteForDate: (effectiveFrom: string) => ipcRenderer.invoke('taxBrackets:deleteForDate', { effectiveFrom })
  },
  users: {
    list: () => ipcRenderer.invoke('users:list'),
    getPermissions: (userId: string) => ipcRenderer.invoke('users:getPermissions', { userId }),
    create: (input: unknown) => ipcRenderer.invoke('users:create', input),
    update: (id: string, input: unknown) => ipcRenderer.invoke('users:update', { id, input }),
    setActive: (id: string, isActive: boolean) => ipcRenderer.invoke('users:setActive', { id, isActive }),
    resetPassword: (id: string) => ipcRenderer.invoke('users:resetPassword', { id }),
    setPermission: (userId: string, module: string, canView: boolean, canEdit: boolean) =>
      ipcRenderer.invoke('users:setPermission', { userId, module, canView, canEdit })
  },
  holidays: {
    list: (year?: number) => ipcRenderer.invoke('holidays:list', { year }),
    create: (input: unknown) => ipcRenderer.invoke('holidays:create', input),
    delete: (id: string) => ipcRenderer.invoke('holidays:delete', { id })
  },
  leaveRules: {
    list: () => ipcRenderer.invoke('leaveRules:list'),
    create: (input: unknown) => ipcRenderer.invoke('leaveRules:create', input),
    update: (id: string, input: unknown) => ipcRenderer.invoke('leaveRules:update', { id, input }),
    delete: (id: string) => ipcRenderer.invoke('leaveRules:delete', { id })
  },
  appSettings: {
    get: () => ipcRenderer.invoke('appSettings:get'),
    chooseBackupDirSecondary: () => ipcRenderer.invoke('appSettings:chooseBackupDirSecondary'),
    clearBackupDirSecondary: () => ipcRenderer.invoke('appSettings:clearBackupDirSecondary')
  },
  auditLogs: {
    list: (limit?: number) => ipcRenderer.invoke('auditLogs:list', { limit })
  },
  tax: {
    getQuarterly: (year: number, quarter: number) => ipcRenderer.invoke('tax:getQuarterly', { year, quarter }),
    saveQuarterlyReturn: (year: number, quarter: number, ngayNop: string) =>
      ipcRenderer.invoke('tax:saveQuarterlyReturn', { year, quarter, ngayNop }),
    exportQuarterlyExcel: (year: number, quarter: number) =>
      ipcRenderer.invoke('tax:exportQuarterlyExcel', { year, quarter })
  }
}

contextBridge.exposeInMainWorld('api', api)

export type AppApi = typeof api
