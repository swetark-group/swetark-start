import { downloadCsv } from '@/lib/csv'
import { sheetRows, type SheetSpec } from './sheets'

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

/** One Excel workbook with one tab per sheet. Text is written as text, so nothing is ever run as a formula. */
export async function downloadWorkbook(filename: string, sheets: SheetSpec[]) {
  const { default: writeExcelFile } = await import('write-excel-file/browser')
  const data = sheets.map((sheet) => ({
    sheet: sheet.name,
    columns: sheet.columns.map((x) => ({ width: x.width })),
    data: sheetRows(sheet).map((row, i) =>
      row.map((v) => {
        if (v === null) return null
        if (i === 0) return { value: String(v), fontWeight: 'bold' as const }
        return typeof v === 'number' ? { value: v, type: Number } : { value: v, type: String }
      }),
    ),
  }))
  // The library's typings are strict about cell shapes; the shapes above are the documented ones.
  const blob = await writeExcelFile(data as never).toBlob()
  saveBlob(blob, filename)
}

/** CSV holds one table, so each sheet is its own file. */
export function downloadSheetCsv(filename: string, sheet: SheetSpec) {
  downloadCsv(filename, sheetRows(sheet))
}
