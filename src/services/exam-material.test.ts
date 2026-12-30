import { describe, expect, it } from 'vitest'
import { buildMaterialPath, checkMaterialFile } from '@/services/exam'

describe('study material helpers', () => {
  it('stores a chapter file under programme/chapter with a unique, safe name', () => {
    const p = buildMaterialPath('prog-1', 'chap-1', 'My Notes (final) é.pdf', 1700000000000)
    expect(p.startsWith('prog-1/chap-1/1700000000000-')).toBe(true)
    expect(p).not.toMatch(/[ ()é]/)
    expect(p.endsWith('.pdf')).toBe(true)
  })
  it('never lets a file name climb out of its folder', () => {
    const p = buildMaterialPath('prog-1', 'chap-1', '../../evil.pdf', 1)
    expect(p.split('/')).toHaveLength(3)
    expect(p).not.toContain('..')
  })
  it('a replacement gets a new path', () => {
    expect(buildMaterialPath('p', 'c', 'a.pdf', 1)).not.toBe(buildMaterialPath('p', 'c', 'a.pdf', 2))
  })
  it('accepts only a non-empty PDF up to 50 MB', () => {
    const pdf = (size: number, name = 'a.pdf', type = 'application/pdf') =>
      ({ name, type, size }) as unknown as File
    expect(checkMaterialFile(pdf(1000))).toBeNull()
    expect(checkMaterialFile(pdf(0))).toMatch(/empty/)
    expect(checkMaterialFile(pdf(40 * 1024 * 1024))).toBeNull()
    expect(checkMaterialFile(pdf(51 * 1024 * 1024))).toMatch(/50 MB/)
    expect(checkMaterialFile(pdf(10, 'a.docx', 'application/msword'))).toMatch(/PDF/)
  })
})
