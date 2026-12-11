import type { Parser } from 'expr-eval'
import { calculateProgressiveTax, type TaxBracket } from './taxBracket'

/**
 * Dang ky cac ham nghiep vu vao mot parser da duoc tao boi createFormulaParser().
 * THUE_LUY_TIEN can truy cap bang bieu thue hien hanh nen duoc "dong goi" (closure)
 * voi brackets truyen vao tai thoi diem tinh, khong phai hang so cung trong code.
 *
 * Luu y: expr-eval goi ten ham khong phan biet hoa/thuong nhu da cau hinh o noi khac,
 * nhung de nhat quan voi dac ta (viet hoa khong dau), ta dang ky ca 2 dang neu can.
 */
export function registerBuiltinFunctions(parser: Parser, taxBrackets: TaxBracket[]): void {
  const fns: Record<string, (...args: number[]) => number> = {
    if: (cond: number, a: number, b: number) => (cond ? a : b),
    and: (...args: number[]) => (args.every((v) => !!v) ? 1 : 0),
    or: (...args: number[]) => (args.some((v) => !!v) ? 1 : 0),
    not: (v: number) => (v ? 0 : 1),
    min: (...args: number[]) => Math.min(...args),
    max: (...args: number[]) => Math.max(...args),
    round: (x: number, digits = 0) => {
      const factor = 10 ** digits
      return Math.round(x * factor) / factor
    },
    roundup: (x: number, digits = 0) => {
      const factor = 10 ** digits
      return Math.ceil(x * factor) / factor
    },
    rounddown: (x: number, digits = 0) => {
      const factor = 10 ** digits
      return Math.floor(x * factor) / factor
    },
    abs: (x: number) => Math.abs(x),
    sum: (...args: number[]) => args.reduce((a, b) => a + b, 0),
    thue_luy_tien: (taxableIncome: number) => calculateProgressiveTax(taxableIncome, taxBrackets)
  }

  // Cong thuc trong dac ta viet hoa khong dau (ROUND, IF, THUE_LUY_TIEN...),
  // nhung expr-eval phan biet hoa/thuong ten ham, nen dang ky ca 2 dang de an toan.
  for (const [name, fn] of Object.entries(fns)) {
    ;(parser.functions as Record<string, unknown>)[name] = fn
    ;(parser.functions as Record<string, unknown>)[name.toUpperCase()] = fn
  }
}
