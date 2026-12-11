import { describe, expect, it } from 'vitest'
import { buildObjectPath, validateDocumentFile } from './documents'

const file = (size: number, type: string, name = 'x.pdf') => new File([new Uint8Array(size)], name, { type })

describe('document upload rules', () => {
  it('accepts permitted types within the size limit', () => {
    expect(validateDocumentFile(file(1024, 'application/pdf'))).toBeNull()
  })
  it('rejects oversized, empty and disallowed files', () => {
    expect(validateDocumentFile(file(10 * 1024 * 1024 + 1, 'application/pdf'))).toMatch(/10 MB/)
    expect(validateDocumentFile(file(0, 'application/pdf'))).toMatch(/empty/)
    expect(validateDocumentFile(file(10, 'application/x-msdownload', 'a.exe'))).toMatch(/PDF/)
  })
  it('always places objects in the owner folder (matches the storage policy)', () => {
    const p = buildObjectPath('user-123', '../../other-user/evil.pdf', 'fixed-id')
    expect(p).toBe('user-123/fixed-id-other-user-evil.pdf')
    expect(p.split('/')).toHaveLength(2)
  })
})
