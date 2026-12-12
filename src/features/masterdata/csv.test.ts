import { describe, expect, it } from 'vitest'
import { MAX_IMPORT_ROWS, parseCsv, parseImport } from './csv'

describe('parseCsv', () => {
  it('handles quotes, commas, doubled quotes, CRLF and a BOM', () => {
    const rows = parseCsv('﻿name,description\r\n"Data, Analysis","He said ""hi"""\r\nPlain,\r\n')
    expect(rows).toEqual([
      ['name', 'description'],
      ['Data, Analysis', 'He said "hi"'],
      ['Plain', ''],
    ])
  })
  it('skips blank lines', () => {
    expect(parseCsv('a\n\n\nb\n')).toEqual([['a'], ['b']])
  })
})

describe('parseImport', () => {
  it('requires a name column and at least one row', () => {
    expect(parseImport('title\nx').ok).toBe(false)
    expect(parseImport('name').ok).toBe(false)
  })
  it('collapses names and reads optional columns', () => {
    const r = parseImport('Name,Description,Parent\n"  Data   Analysis ",Core skill,skl-000001')
    expect(r).toEqual({
      ok: true,
      rows: [{ line: 2, name: 'Data Analysis', description: 'Core skill', parentIdentifier: 'SKL-000001' }],
    })
  })
  it('flags short names and repeats within the file', () => {
    const r = parseImport('name\nA\nFinance\nfinance')
    expect(r.ok && r.rows.map((x) => !!x.error)).toEqual([true, false, true])
  })
  it('caps the number of rows', () => {
    const big = 'name\n' + Array.from({ length: MAX_IMPORT_ROWS + 1 }, (_, i) => `Item ${i}`).join('\n')
    expect(parseImport(big).ok).toBe(false)
  })
})
