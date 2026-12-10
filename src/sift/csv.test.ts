import { describe, expect, it } from 'vitest'
import { csvCell, toCsv } from './csv'

describe('CSV export', () => {
  it('stops cells from running as formulas in Excel or Sheets', () => {
    expect(csvCell('=HYPERLINK("https://evil.example","Click")')).toBe('"\'=HYPERLINK(""https://evil.example"",""Click"")"')
    for (const start of ['+', '-', '@', '\t', '\r']) expect(csvCell(`${start}cmd`)).toBe(`"'${start}cmd"`)
  })

  it('leaves normal values alone', () => {
    expect(csvCell('Acme, Inc.')).toBe('"Acme, Inc."')
    expect(csvCell('$150K – $200K')).toBe('"$150K – $200K"')
    expect(toCsv([['Company', 'Role'], ['Acme', 'Engineer']])).toBe('"Company","Role"\n"Acme","Engineer"')
  })
})
