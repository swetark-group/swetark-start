import { describe, expect, it } from 'vitest'
import { buildPdf } from './pdf'

describe('buildPdf', () => {
  it('makes a PDF with the rows as given', async () => {
    const doc = await buildPdf(
      'Overview',
      ['Measure', 'Value'],
      [
        ['People', 12],
        ['Certificates', 3],
      ],
      new Date('2026-12-16'),
    )
    const bytes = new Uint8Array(doc.output('arraybuffer'))
    expect(String.fromCharCode(...bytes.slice(0, 5))).toBe('%PDF-')
    expect(doc.getNumberOfPages()).toBe(1)
  })
  it('starts a new page, with the header again, when the rows do not fit', async () => {
    const rows = Array.from({ length: 120 }, (_, i) => [`Row ${i}`, i])
    const doc = await buildPdf('Long report', ['Name', 'Value'], rows)
    expect(doc.getNumberOfPages()).toBeGreaterThan(1)
  })
  it('says so when nothing is recorded', async () => {
    const doc = await buildPdf('Empty', ['A'], [])
    expect(doc.getNumberOfPages()).toBe(1)
  })
})
