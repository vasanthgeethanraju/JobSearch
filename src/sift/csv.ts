// Company names, roles and notes come from HN posts written by strangers. Excel and Google Sheets run a cell
// that starts with = + - @ (or a tab / carriage return) as a formula, so those get a leading ' to stay text.
// See OWASP "CSV Injection".
const FORMULA_START = /^[=+\-@\t\r]/

export function csvCell(value: string): string {
  const safe = FORMULA_START.test(value) ? `'${value}` : value
  return `"${safe.replace(/"/g, '""')}"`
}

export const toCsv = (rows: string[][]) => rows.map(row => row.map(csvCell).join(',')).join('\n')
