import { parseFreeText, questionsToCsv, rowsToCsv } from '@/features/exam/free-text'

/** The Excel template with the Basic / Intermediate / Hard drop-down (kept in public/templates). */
export const EXCEL_TEMPLATE_URL = `${import.meta.env.BASE_URL}templates/stdp-mcq-template.xlsx`
export const QUESTION_FILE_ACCEPT = '.csv,.tsv,.txt,.xlsx,.docx,.pdf'
export const MAX_QUESTION_FILE_BYTES = 15 * 1024 * 1024

export interface ReadResult {
  /** CSV text the importer understands. The person can still edit it before saving. */
  text: string
  /** Things to tell the person (what was read, what was skipped). */
  notes: string[]
}

const extension = (name: string) => (/\.([a-z0-9]+)$/i.exec(name)?.[1] ?? '').toLowerCase()

/** From extracted plain text: use CSV if it already looks like our table, otherwise the numbered-question layout. */
function fromPlainText(raw: string, source: string): ReadResult {
  const firstLine = (raw.trim().split(/\r?\n/, 1)[0] ?? '').toLowerCase()
  if (/question|prompt/.test(firstLine) && /correct|answer/.test(firstLine) && /option/.test(firstLine))
    return { text: raw, notes: [] }
  const { questions, errors } = parseFreeText(raw)
  const notes = [
    questions.length > 0
      ? `Read ${questions.length} question(s) from the ${source}. Check them below before saving.`
      : '',
    ...errors.slice(0, 8),
  ].filter(Boolean)
  return { text: questions.length > 0 ? questionsToCsv(questions) : '', notes }
}

async function pdfText(file: File): Promise<string> {
  const pdfjs = await import('pdfjs-dist')
  const worker = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
  pdfjs.GlobalWorkerOptions.workerSrc = worker
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise
  const pages: string[] = []
  for (let n = 1; n <= doc.numPages; n++) {
    const content = await (await doc.getPage(n)).getTextContent()
    // Rebuild lines from the text positions: a new line starts where the vertical position changes.
    let line = ''
    let lastY: number | null = null
    const out: string[] = []
    for (const item of content.items) {
      if (!('str' in item)) continue
      const y = item.transform[5] as number
      if (lastY !== null && Math.abs(y - lastY) > 2) {
        out.push(line)
        line = ''
      }
      line += (line && !line.endsWith(' ') && !item.str.startsWith(' ') ? ' ' : '') + item.str
      if (item.hasEOL) {
        out.push(line)
        line = ''
        lastY = null
      } else lastY = y
    }
    if (line) out.push(line)
    pages.push(out.join('\n'))
  }
  return pages.join('\n')
}

/** Read a CSV, TSV, text, Excel (.xlsx), Word (.docx) or text-based PDF file into MCQ CSV text. */
export async function readQuestionsFile(file: File): Promise<ReadResult> {
  if (file.size > MAX_QUESTION_FILE_BYTES)
    throw new Error('That file is larger than 15 MB. Split it into smaller files.')
  const ext = extension(file.name)
  if (ext === 'csv' || ext === 'tsv') return { text: await file.text(), notes: [] }
  if (ext === 'txt') return fromPlainText(await file.text(), 'text file')
  if (ext === 'xlsx') {
    const { default: readExcelFile } = await import('read-excel-file/universal-single-thread')
    const sheets = await readExcelFile(file)
    const sheet =
      sheets.find((s) => /^questions?$/i.test(s.sheet.trim()) && s.data.length > 1) ??
      sheets.find((s) => s.data.length > 1) ??
      sheets[0]
    if (!sheet || sheet.data.length < 2)
      throw new Error('The Excel file has no rows. Use a header row and one question per row.')
    const filled = sheet.data
      .slice(1)
      .filter((r) => r.some((v) => v != null && String(v).trim() !== '')).length
    const notes = [
      `Read sheet "${sheet.sheet}" (${filled} row(s)).` +
        (sheets.length > 1 ? ' Other sheets were ignored.' : ''),
    ]
    return { text: rowsToCsv(sheet.data as unknown[][]), notes }
  }
  if (ext === 'docx') {
    const mammoth = await import('mammoth')
    const { value } = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() })
    return fromPlainText(value, 'Word file')
  }
  if (ext === 'pdf') {
    const raw = await pdfText(file)
    if (raw.replace(/\s/g, '').length < 20)
      throw new Error(
        'No text could be read from this PDF. It looks like a scan or photo. Upload a text-based PDF, a Word file or Excel instead.',
      )
    return fromPlainText(raw, 'PDF')
  }
  if (ext === 'xls' || ext === 'doc')
    throw new Error(`Old ".${ext}" files are not supported. Save it as .${ext}x and upload again.`)
  throw new Error('Use a .csv, .xlsx, .docx, .pdf or .txt file.')
}
