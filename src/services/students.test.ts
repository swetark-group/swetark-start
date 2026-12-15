import { describe, expect, it } from 'vitest'
import { buildIdCardPath, checkIdCard } from '@/services/students'

const file = (name: string, type: string, size = 1000) => new File([new Uint8Array(size)], name, { type })

describe('checkIdCard', () => {
  it('accepts images and PDF up to 5 MB', () => {
    expect(checkIdCard(file('id.jpg', 'image/jpeg'))).toBeNull()
    expect(checkIdCard(file('id.png', 'image/png'))).toBeNull()
    expect(checkIdCard(file('id.pdf', 'application/pdf'))).toBeNull()
  })
  it('refuses other types, empty files and files over 5 MB', () => {
    expect(checkIdCard(file('id.docx', 'application/msword'))).toMatch(/JPG, PNG/)
    expect(checkIdCard(file('id.png', 'image/png', 0))).toMatch(/empty/)
    expect(checkIdCard(file('id.png', 'image/png', 5 * 1024 * 1024 + 1))).toMatch(/5 MB/)
  })
})

describe('buildIdCardPath', () => {
  it("keeps the file in the uploader's own folder with a safe, unique name", () => {
    expect(buildIdCardPath('user-1', 'My ID (front).png', 1700000000000)).toBe(
      'user-1/1700000000000-My-ID-front-.png',
    )
    expect(buildIdCardPath('user-1', '../../x.png', 5)).toMatch(/^user-1\/5-/)
    expect(buildIdCardPath('user-1', '../../x.png', 5)).not.toContain('..')
  })
})
