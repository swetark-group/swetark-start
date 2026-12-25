/**
 * Turns an on-screen document (certificate, passport) into a downloaded PDF. The element is drawn as a picture, so
 * names in any script and the certificate design look exactly as on screen. Libraries load only when used.
 */

/**
 * Where to cut a tall document into pages without splitting a line: each page ends at the lowest block top that
 * still fits. `tops` are the top edges of the blocks, in the same unit as `total` and `page`.
 */
export function pageBreaks(tops: number[], total: number, page: number): number[] {
  const starts = [0]
  let start = 0
  while (total - start > page) {
    const fits = tops.filter((t) => t > start && t <= start + page)
    start = fits.length ? Math.max(...fits) : start + page
    starts.push(start)
  }
  return starts
}

async function draw(el: HTMLElement) {
  const { toCanvas } = await import('html-to-image')
  await document.fonts?.ready
  return toCanvas(el, { pixelRatio: 2400 / el.offsetWidth, backgroundColor: '#ffffff', cacheBust: false })
}

/** Lays the element out at a fixed width while it is drawn, so a phone gives the same PDF as a desktop. */
async function atWidth<T>(el: HTMLElement, width: number, run: () => Promise<T>): Promise<T> {
  const before = { width: el.style.width, maxWidth: el.style.maxWidth, margin: el.style.margin }
  Object.assign(el.style, { width: `${width}px`, maxWidth: 'none', margin: '0' })
  try {
    return await run()
  } finally {
    Object.assign(el.style, before)
  }
}

/** One page, the same shape as the element (used for certificates). */
export async function downloadElementAsPage(el: HTMLElement, filename: string) {
  const { jsPDF } = await import('jspdf')
  const canvas = await atWidth(el, 896, () => draw(el))
  const width = 842
  const height = (canvas.height / canvas.width) * width
  const doc = new jsPDF({
    orientation: width >= height ? 'landscape' : 'portrait',
    unit: 'pt',
    format: [width, height],
  })
  doc.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, width, height)
  doc.save(filename)
}

/** A4 portrait pages, broken between lines (used for the passport). */
export async function downloadElementAsA4(el: HTMLElement, filename: string) {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF({ unit: 'pt', format: 'a4' })
  const pageW = doc.internal.pageSize.getWidth()
  const pageH = doc.internal.pageSize.getHeight()
  const margin = 24
  const { canvas, tops, cssWidth } = await atWidth(el, 768, async () => {
    const top = el.getBoundingClientRect().top
    const found = Array.from(el.querySelectorAll('h2, h3, p, li')).map(
      (n) => n.getBoundingClientRect().top - top,
    )
    return { canvas: await draw(el), tops: found, cssWidth: el.offsetWidth }
  })
  const scale = canvas.width / cssWidth
  const pointsPerPixel = (pageW - margin * 2) / canvas.width
  const pagePx = (pageH - margin * 2) / pointsPerPixel
  const starts = pageBreaks(
    tops.map((t) => t * scale),
    canvas.height,
    pagePx,
  )
  starts.forEach((start, i) => {
    const sliceH = Math.ceil((starts[i + 1] ?? canvas.height) - start)
    const slice = document.createElement('canvas')
    slice.width = canvas.width
    slice.height = sliceH
    slice.getContext('2d')!.drawImage(canvas, 0, -start)
    if (i > 0) doc.addPage()
    doc.addImage(
      slice.toDataURL('image/jpeg', 0.92),
      'JPEG',
      margin,
      margin,
      pageW - margin * 2,
      sliceH * pointsPerPixel,
    )
  })
  doc.save(filename)
}
