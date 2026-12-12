import type { Json } from '@/types/database.types'

export type SettingValueType = 'boolean' | 'string' | 'integer' | 'json'

export type ParsedSetting = { ok: true; value: Json } | { ok: false; message: string }

/** Turn what the person typed into the JSON value the database expects. */
export function parseSettingInput(type: SettingValueType, raw: string): ParsedSetting {
  const text = raw.trim()
  switch (type) {
    case 'boolean':
      if (text === 'true') return { ok: true, value: true }
      if (text === 'false') return { ok: true, value: false }
      return { ok: false, message: 'Choose On or Off.' }
    case 'string':
      return text.length === 0 ? { ok: false, message: 'Enter a value.' } : { ok: true, value: text }
    case 'integer': {
      if (!/^-?\d+$/.test(text)) return { ok: false, message: 'Enter a whole number.' }
      const n = Number(text)
      return Number.isSafeInteger(n)
        ? { ok: true, value: n }
        : { ok: false, message: 'That number is too large.' }
    }
    case 'json':
      try {
        const parsed = JSON.parse(text) as Json
        return parsed === null ? { ok: false, message: 'Enter a value.' } : { ok: true, value: parsed }
      } catch {
        return { ok: false, message: 'Enter valid JSON.' }
      }
  }
}

/** Human-readable rendering of a stored value. */
export function displaySettingValue(type: SettingValueType, value: Json): string {
  if (type === 'boolean') return value === true ? 'On' : 'Off'
  if (typeof value === 'string') return value
  return JSON.stringify(value)
}

/** Initial text for the edit control. */
export function editableSettingText(type: SettingValueType, value: Json): string {
  if (type === 'boolean') return value === true ? 'true' : 'false'
  if (typeof value === 'string') return value
  return type === 'json' ? JSON.stringify(value, null, 2) : String(value)
}

export const CATEGORY_LABEL: Record<string, string> = {
  registration: 'Registration',
  security: 'Security',
  master_data: 'Master data',
  participant: 'Participant passport',
  general: 'General',
}
