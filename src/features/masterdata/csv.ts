import { masterDataRecordSchema } from './schemas'

export const MAX_IMPORT_ROWS = 500

export interface ParsedRow {
  line: number
  name: string
  description?: string
  parentIdentifier?: string
  error?: string
}

/** Minimal RFC-4180 style parser: quoted fields, doubled quotes, CRLF/LF, BOM. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  const src = text.replace(/^﻿/, '')
  for (let i = 0; i < src.length; i++) {
    const c = src[i]!
    if (quoted) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          field += '"'
          i++
        } else quoted = false
      } else field += c
    } else if (c === '"') quoted = true
    else if (c === ',') {
      row.push(field)
      field = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++
      row.push(field)
      field = ''
      if (row.some((f) => f.trim() !== '')) rows.push(row)
      row = []
    } else field += c
  }
  row.push(field)
  if (row.some((f) => f.trim() !== '')) rows.push(row)
  return rows
}

export type ImportParse = { ok: true; rows: ParsedRow[] } | { ok: false; message: string }

/**
 * Columns: name (required), description, parent (a permanent identifier such as SKL-000001).
 * Duplicate names within the file are flagged; the database still performs the authoritative check.
 */
export function parseImport(text: string): ImportParse {
  const table = parseCsv(text)
  if (table.length < 2)
    return { ok: false, message: 'The file needs a header row and at least one data row.' }
  const header = table[0]!.map((h) => h.trim().toLowerCase())
  const nameIdx = header.indexOf('name')
  if (nameIdx < 0) return { ok: false, message: 'The header row must contain a "name" column.' }
  const descIdx = header.indexOf('description')
  const parentIdx = header.findIndex((h) => h === 'parent' || h === 'parent_identifier')
  const data = table.slice(1)
  if (data.length > MAX_IMPORT_ROWS) {
    return {
      ok: false,
      message: `Import at most ${MAX_IMPORT_ROWS} rows at a time (this file has ${data.length}).`,
    }
  }

  const seen = new Set<string>()
  const rows = data.map((cells, i): ParsedRow => {
    const line = i + 2
    const parsed = masterDataRecordSchema.safeParse({
      name: cells[nameIdx] ?? '',
      description: descIdx >= 0 ? (cells[descIdx] ?? '') : undefined,
    })
    const parentIdentifier =
      parentIdx >= 0 ? (cells[parentIdx] ?? '').trim().toUpperCase() || undefined : undefined
    if (!parsed.success) {
      return {
        line,
        name: (cells[nameIdx] ?? '').trim(),
        error: parsed.error.issues[0]?.message ?? 'Invalid row',
      }
    }
    const key = parsed.data.name.toLowerCase()
    if (seen.has(key)) return { line, name: parsed.data.name, error: 'Repeats an earlier row in this file' }
    seen.add(key)
    return { line, name: parsed.data.name, description: parsed.data.description, parentIdentifier }
  })
  return { ok: true, rows }
}
