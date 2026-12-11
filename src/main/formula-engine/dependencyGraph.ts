import type { Parser } from 'expr-eval'
import { FormulaValidationError, parseFormula } from './parser'

export interface ComponentDef {
  code: string
  formula: string
}

/**
 * Trich danh sach "variable" ma mot AST cong thuc expr-eval tham chieu.
 * Dung expr.variables() cua chinh thu vien (duyet AST that su, khong phai regex)
 * nen se khong bi nham voi ten ham (IF, ROUND...) hay hang so.
 */
export function extractVariables(parser: Parser, formula: string): string[] {
  const expr = parseFormula(parser, formula)
  return expr.variables({ withMembers: false }).map((v) => v.toUpperCase())
}

/**
 * Kiem tra moi ten bien trong cong thuc phai la 1 trong: tham so, bien dau vao,
 * hoac ma khoan luong khac da khai bao. Ten ham la case riêng (khong phai bien)
 * nen da duoc expr-eval tach rieng qua .variables().
 */
export function validateFormulaVariables(
  code: string,
  variables: string[],
  knownNames: Set<string>
): void {
  for (const v of variables) {
    if (!knownNames.has(v)) {
      throw new FormulaValidationError(
        `Khoản "${code}": biến "${v}" không tồn tại (không phải tham số, biến đầu vào, hay mã khoản lương nào đã khai báo).`
      )
    }
  }
}

export interface TopoSortResult {
  order: string[]
}

/**
 * Sap xep thu tu tinh toan cac khoan luong theo do thi phu thuoc (Kahn's algorithm).
 * Neu phat hien chu trinh (A dung B, B dung A...) nem loi liet ke duong di chu trinh.
 */
export function topologicalSort(
  components: ComponentDef[],
  dependenciesByCode: Map<string, string[]>
): TopoSortResult {
  const codes = components.map((c) => c.code)
  const codeSet = new Set(codes)

  // Chi giu lai canh phu thuoc giua cac ma khoan luong (bo qua tham so/bien dau vao)
  const adjacency = new Map<string, string[]>() // code -> cac code no phu thuoc vao
  const inDegree = new Map<string, number>()
  for (const code of codes) {
    inDegree.set(code, 0)
    adjacency.set(code, [])
  }

  for (const code of codes) {
    const deps = (dependenciesByCode.get(code) ?? []).filter((d) => codeSet.has(d) && d !== code)
    for (const dep of deps) {
      // canh: dep -> code (phai tinh dep truoc code)
      adjacency.get(dep)!.push(code)
      inDegree.set(code, (inDegree.get(code) ?? 0) + 1)
    }
  }

  const queue: string[] = codes.filter((c) => inDegree.get(c) === 0)
  const order: string[] = []

  while (queue.length > 0) {
    const current = queue.shift()!
    order.push(current)
    for (const next of adjacency.get(current) ?? []) {
      inDegree.set(next, (inDegree.get(next) ?? 0) - 1)
      if (inDegree.get(next) === 0) {
        queue.push(next)
      }
    }
  }

  if (order.length !== codes.length) {
    const remaining = codes.filter((c) => !order.includes(c))
    const cyclePath = findCycle(remaining, dependenciesByCode)
    throw new FormulaValidationError(
      `Công thức có vòng lặp phụ thuộc: ${cyclePath.join(' → ')}. Vui lòng sửa lại trước khi lưu.`
    )
  }

  return { order }
}

/** Tim 1 chu trinh cu the trong tap cac node con lai (dung DFS) de bao loi de hieu. */
function findCycle(remainingCodes: string[], dependenciesByCode: Map<string, string[]>): string[] {
  const remainingSet = new Set(remainingCodes)
  const visited = new Set<string>()
  const stack: string[] = []
  const stackSet = new Set<string>()

  function dfs(node: string): string[] | null {
    visited.add(node)
    stack.push(node)
    stackSet.add(node)

    const deps = (dependenciesByCode.get(node) ?? []).filter((d) => remainingSet.has(d))
    for (const dep of deps) {
      if (stackSet.has(dep)) {
        const cycleStart = stack.indexOf(dep)
        return [...stack.slice(cycleStart), dep]
      }
      if (!visited.has(dep)) {
        const result = dfs(dep)
        if (result) return result
      }
    }

    stack.pop()
    stackSet.delete(node)
    return null
  }

  for (const node of remainingCodes) {
    if (!visited.has(node)) {
      const cycle = dfs(node)
      if (cycle) return cycle
    }
  }
  return remainingCodes // fallback, khong nen xay ra
}
