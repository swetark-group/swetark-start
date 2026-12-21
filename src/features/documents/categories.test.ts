import { describe, expect, it } from 'vitest'
import { DOCUMENT_CATEGORIES } from '@/services/documents'
import { categoryLabel, DOCUMENT_GROUPS, groupOf } from './categories'

describe('document categories', () => {
  it('has the six categories in the requested order', () => {
    expect(DOCUMENT_GROUPS.map((g) => g.label)).toEqual([
      'Educational / qualification',
      'Experience certificate',
      'Professional document',
      'CV / Resume',
      'Identity document',
      'Other certifications',
    ])
  })
  it('matches the categories the upload service accepts', () => {
    expect(DOCUMENT_CATEGORIES.map((c) => c.value)).toEqual(DOCUMENT_GROUPS.map((g) => g.value))
  })
  it('gives every category examples of its own', () => {
    const all = DOCUMENT_GROUPS.flatMap((g) => g.examples.map((e) => e.toLowerCase()))
    expect(new Set(all).size).toBe(all.length)
    for (const g of DOCUMENT_GROUPS) expect(g.examples.length).toBeGreaterThanOrEqual(4)
    const edu = DOCUMENT_GROUPS[0]!.examples.join(' ')
    expect(edu).toContain('MBA')
    expect(edu).toContain('BBA')
  })
  it('shows older "other" uploads with Other certifications', () => {
    expect(groupOf('other').value).toBe('certification')
    expect(categoryLabel('other')).toBe('Other certifications')
  })
  it('links only the categories that have a passport section', () => {
    const linked = DOCUMENT_GROUPS.filter((g) => g.passportKind).map((g) => g.value)
    expect(linked).toEqual(['education', 'experience', 'professional', 'certification'])
  })
})
