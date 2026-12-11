import { describe, expect, it } from 'vitest'
import { formatBytes, initials, sanitiseFileName, toUserMessage } from './utils'

describe('utils', () => {
  it('sanitises file names for storage paths', () => {
    expect(sanitiseFileName('../../etc/passwd')).toBe('etc-passwd')
    expect(sanitiseFileName('My Degree (final).PDF')).toBe('My-Degree-final-.PDF')
    expect(sanitiseFileName('')).toBe('file')
    expect(sanitiseFileName('a/b\\c.pdf')).not.toMatch(/[\\/]/)
  })
  it('formats byte sizes', () => {
    expect(formatBytes(512)).toBe('512 B')
    expect(formatBytes(1536)).toBe('1.5 KB')
    expect(formatBytes(10 * 1024 * 1024)).toBe('10 MB')
  })
  it('derives initials', () => {
    expect(initials('Asha Devi Rao')).toBe('AR')
    expect(initials(null)).toBe('?')
  })
  it('turns RLS errors into a plain authorisation message', () => {
    expect(toUserMessage({ message: 'new row violates row-level security policy for table "x"' })).toBe(
      'You are not authorised to perform this action.',
    )
  })
})
