import { createFormulaParser, parseFormula, FormulaValidationError } from './parser'
import { registerBuiltinFunctions } from './builtins'
import { extractVariables, topologicalSort, validateFormulaVariables, type ComponentDef } from './dependencyGraph'
import type { TaxBracket } from './taxBracket'

export interface PayrollComponentDef {
  code: string
  formula: string
  round_mode: 'NONE' | 'ROUND' | 'ROUNDUP' | 'ROUNDDOWN'
  round_digits: number
}

export type Scope = Record<string, number>

export interface EvaluationStep {
  code: string
  formula: string
  value: number
}

export interface EvaluationResult {
  values: Scope // bao gom ca input scope ban dau + cac khoan da tinh
  steps: EvaluationStep[] // chi cac khoan luong (payroll_components), theo dung thu tu da tinh
}

/**
 * Kiem tra toan bo cau hinh khi luu: cu phap, bien ton tai, vong lap.
 * Goi ham nay truoc khi ghi payroll_components moi vao DB.
 *
 * @param components   Danh sach khoan luong dinh nghia trong phien ban dang soan
 * @param knownInputNames  Tap hop ten tham so + bien dau vao hop le (da viet hoa)
 */
export function validateFormulaConfig(
  components: PayrollComponentDef[],
  knownInputNames: Set<string>,
  taxBrackets: TaxBracket[]
): { order: string[] } {
  const parser = createFormulaParser()
  registerBuiltinFunctions(parser, taxBrackets)

  const componentCodes = new Set(components.map((c) => c.code))
  const allKnownNames = new Set([...knownInputNames, ...componentCodes])

  const dependenciesByCode = new Map<string, string[]>()

  for (const comp of components) {
    const variables = extractVariables(parser, comp.formula)
    validateFormulaVariables(comp.code, variables, allKnownNames)
    dependenciesByCode.set(
      comp.code,
      variables.filter((v) => componentCodes.has(v))
    )
  }

  const componentDefs: ComponentDef[] = components.map((c) => ({ code: c.code, formula: c.formula }))
  const { order } = topologicalSort(componentDefs, dependenciesByCode)

  return { order }
}

function applyRounding(value: number, mode: PayrollComponentDef['round_mode'], digits: number): number {
  const factor = 10 ** digits
  switch (mode) {
    case 'ROUND':
      return Math.round(value * factor) / factor
    case 'ROUNDUP':
      return Math.ceil(value * factor) / factor
    case 'ROUNDDOWN':
      return Math.floor(value * factor) / factor
    case 'NONE':
    default:
      return value
  }
}

/**
 * Chay thuc su bo cong thuc cho 1 nhan vien/1 ky: build scope tu tham so + bien
 * dau vao, tinh tuan tu theo thu tu topological, tra ve gia tri tung buoc de
 * phuc vu man hinh "Chay thu" (muc 8.6).
 */
export function evaluatePayroll(
  components: PayrollComponentDef[],
  inputScope: Scope,
  taxBrackets: TaxBracket[]
): EvaluationResult {
  const parser = createFormulaParser()
  registerBuiltinFunctions(parser, taxBrackets)

  const componentCodes = new Set(components.map((c) => c.code))
  const allKnownNames = new Set([...Object.keys(inputScope).map((k) => k.toUpperCase()), ...componentCodes])

  const dependenciesByCode = new Map<string, string[]>()
  const parsedByCode = new Map<string, ReturnType<typeof parseFormula>>()

  for (const comp of components) {
    const expr = parseFormula(parser, comp.formula)
    parsedByCode.set(comp.code, expr)
    const variables = extractVariables(parser, comp.formula)
    validateFormulaVariables(comp.code, variables, allKnownNames)
    dependenciesByCode.set(
      comp.code,
      variables.filter((v) => componentCodes.has(v))
    )
  }

  const componentDefs: ComponentDef[] = components.map((c) => ({ code: c.code, formula: c.formula }))
  const { order } = topologicalSort(componentDefs, dependenciesByCode)

  const scope: Scope = { ...inputScope }
  const byCode = new Map(components.map((c) => [c.code, c]))
  const steps: EvaluationStep[] = []

  for (const code of order) {
    const comp = byCode.get(code)!
    const expr = parsedByCode.get(code)!
    let rawValue: number
    try {
      rawValue = expr.evaluate(scope) as number
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Lỗi không xác định'
      throw new FormulaValidationError(`Lỗi khi tính khoản "${code}": ${message}`)
    }
    if (typeof rawValue !== 'number' || Number.isNaN(rawValue)) {
      throw new FormulaValidationError(`Khoản "${code}" không trả về một số hợp lệ.`)
    }
    const value = applyRounding(rawValue, comp.round_mode, comp.round_digits)
    scope[code] = value
    steps.push({ code, formula: comp.formula, value })
  }

  return { values: scope, steps }
}
