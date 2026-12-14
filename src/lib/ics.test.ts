import { describe, expect, it } from 'vitest'
import { toIcs } from './ics'

describe('toIcs', () => {
  it('writes one event with UTC times and escaped text', () => {
    const out = toIcs(
      [
        {
          uid: 'a1',
          title: 'Course, part 1; intro',
          start: '2026-12-20T09:00:00Z',
          end: '2026-12-20T11:00:00Z',
          location: 'Room 2',
        },
      ],
      '2026-12-14T00:00:00Z',
    )
    expect(out).toContain('DTSTART:20261220T090000Z')
    expect(out).toContain('DTEND:20261220T110000Z')
    expect(out).toContain('SUMMARY:Course\\, part 1\\; intro')
    expect(out).toContain('LOCATION:Room 2')
    expect(out.startsWith('BEGIN:VCALENDAR')).toBe(true)
    expect(out.endsWith('END:VCALENDAR\r\n')).toBe(true)
  })
  it('omits the location when there is none', () => {
    expect(
      toIcs(
        [{ uid: 'b', title: 'x', start: '2026-12-20T09:00:00Z', end: '2026-12-20T10:00:00Z' }],
        '2026-12-14T00:00:00Z',
      ),
    ).not.toContain('LOCATION')
  })
})
