import { Parser } from 'expr-eval'

/**
 * Danh sach ten ham duoc phep dung trong cong thuc luong (muc 8.5 dac ta).
 * KHONG dung eval/new Function - expr-eval tu parse thanh AST, khong thuc thi
 * chuoi JS tuy y, nen khong co nguy co process.exit()/require()... lot vao duoc.
 */
export const ALLOWED_FUNCTION_NAMES = new Set([
  'if',
  'and',
  'or',
  'not',
  'min',
  'max',
  'round',
  'roundup',
  'rounddown',
  'abs',
  'sum',
  'thue_luy_tien'
])

/**
 * Tao 1 instance Parser rieng cho moi lan can dung, chi dang ky dung cac ham
 * nghiep vu duoc phep. expr-eval mac dinh da khong cho goi ham JS ngoai, o day
 * ta con tat bot cac toan tu/ham mac dinh khong can thiet de giam be mat tan cong.
 */
export function createFormulaParser(): Parser {
  const parser = new Parser({
    operators: {
      // tat cac toan tu khong lien quan toi cong thuc luong
      concatenate: false,
      conditional: false, // dung ham IF(...) thay cho a ? b : c
      in: false,
      assignment: false
    }
  })

  // Xoa toan bo ham mac dinh cua expr-eval, chi giu lai dung danh sach cho phep.
  // THUE_LUY_TIEN duoc inject rieng tu evaluator.ts vi no can doc tax_brackets tu DB.
  const builtinFunctionNames = Object.keys(parser.functions)
  for (const name of builtinFunctionNames) {
    delete (parser.functions as Record<string, unknown>)[name]
  }

  return parser
}

export interface FormulaSyntaxError {
  message: string
}

/** Parse cong thuc, tra ve AST (expression) hoac nem loi cu phap. */
export function parseFormula(parser: Parser, formula: string) {
  try {
    return parser.parse(formula)
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Loi cu phap khong xac dinh'
    throw new FormulaValidationError(`Loi cu phap: ${message}`)
  }
}

export class FormulaValidationError extends Error {}
