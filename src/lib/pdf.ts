import type { jsPDF } from 'jspdf'

type Cell = string | number | null | undefined

const MARGIN = 36
const ROW_PAD = 4
const FONT = 9

/**
 * A plain table report as a PDF (A4 landscape): title, date made, a header row repeated on every page. Numbers are
 * printed exactly as given; nothing is calculated here. The library is loaded only when a report is downloaded.
 */
export async function buildPdf(
  title: string,
  header: string[],
  rows: Cell[][],
  madeOn = new Date(),
): Promise<jsPDF> {
  const { jsPDF: Pdf } = await import('jspdf')
  const doc = new Pdf({ orientation: 'landscape', unit: 'pt', format: 'a4' })
  const width = doc.internal.pageSize.getWidth()
  const height = doc.internal.pageSize.getHeight()
  const usable = width - MARGIN * 2
  const colWidth = usable / Math.max(header.length, 1)
  const text = (v: Cell) => (v === null || v === undefined ? '' : String(v))

  let y = MARGIN
  doc.setFont('helvetica', 'bold').setFontSize(15).text(title, MARGIN, y)
  y += 16
  doc
    .setFont('helvetica', 'normal')
    .setFontSize(8)
    .text(
      `Swetark Talent Development Programme · made ${madeOn.toISOString().slice(0, 10)} from recorded data`,
      MARGIN,
      y,
    )
  y += 18

  const drawRow = (cells: Cell[], bold: boolean) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal').setFontSize(FONT)
    const lines = cells.map((c) => doc.splitTextToSize(text(c), colWidth - ROW_PAD * 2) as string[])
    const rowHeight = Math.max(...lines.map((l) => l.length), 1) * (FONT + 2) + ROW_PAD * 2
    if (y + rowHeight > height - MARGIN) {
      doc.addPage()
      y = MARGIN
      drawRow(header, true)
    }
    if (bold) {
      doc.setFillColor(235, 238, 245).rect(MARGIN, y, usable, rowHeight, 'F')
    }
    lines.forEach((l, i) => doc.text(l, MARGIN + i * colWidth + ROW_PAD, y + ROW_PAD + FONT))
    doc.setDrawColor(210).line(MARGIN, y + rowHeight, MARGIN + usable, y + rowHeight)
    y += rowHeight
  }

  drawRow(header, true)
  for (const r of rows) drawRow(r, false)
  if (rows.length === 0) {
    doc
      .setFont('helvetica', 'italic')
      .setFontSize(FONT)
      .text('Nothing recorded yet.', MARGIN, y + 14)
  }
  return doc
}

export async function downloadPdf(filename: string, title: string, header: string[], rows: Cell[][]) {
  const doc = await buildPdf(title, header, rows)
  doc.save(filename)
}
