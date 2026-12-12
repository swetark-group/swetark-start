import { describe, expect, it } from 'vitest'
import { displaySettingValue, editableSettingText, parseSettingInput } from './setting-values'

describe('configuration values', () => {
  it('parses booleans strictly', () => {
    expect(parseSettingInput('boolean', 'true')).toEqual({ ok: true, value: true })
    expect(parseSettingInput('boolean', 'false')).toEqual({ ok: true, value: false })
    expect(parseSettingInput('boolean', 'yes').ok).toBe(false)
  })
  it('requires text for strings and whole numbers for integers', () => {
    expect(parseSettingInput('string', '  STDP-PARTICIPANTS ')).toEqual({
      ok: true,
      value: 'STDP-PARTICIPANTS',
    })
    expect(parseSettingInput('string', '   ').ok).toBe(false)
    expect(parseSettingInput('integer', '42')).toEqual({ ok: true, value: 42 })
    expect(parseSettingInput('integer', '4.2').ok).toBe(false)
    expect(parseSettingInput('integer', '99999999999999999999').ok).toBe(false)
  })
  it('accepts valid JSON only, and not null', () => {
    expect(parseSettingInput('json', '{"a":1}')).toEqual({ ok: true, value: { a: 1 } })
    expect(parseSettingInput('json', '{oops').ok).toBe(false)
    expect(parseSettingInput('json', 'null').ok).toBe(false)
  })
  it('renders values for people', () => {
    expect(displaySettingValue('boolean', true)).toBe('On')
    expect(displaySettingValue('boolean', false)).toBe('Off')
    expect(displaySettingValue('string', 'abc')).toBe('abc')
    expect(editableSettingText('boolean', true)).toBe('true')
    expect(editableSettingText('integer', 7)).toBe('7')
  })
})
