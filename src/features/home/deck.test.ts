import { describe, expect, it } from 'vitest'
import { createWheelGate } from './deck'

describe('home page wheel gate', () => {
  it('moves one section for one gesture, however many events it sends', () => {
    const gate = createWheelGate()
    expect(gate.wheel(100, 1000, false)).toBe(1)
    gate.stepped(1000)
    const rest = [1050, 1400, 2000, 2100, 2200].map((t) => gate.wheel(100, t, false))
    expect(rest).toEqual(['wait', 'wait', 'wait', 'wait', 'wait'])
  })

  it('moves again, either way, once the section has settled and the wheel has paused', () => {
    const gate = createWheelGate()
    gate.stepped(0)
    expect(gate.wheel(-100, 2500, false)).toBe(-1)
  })

  it('lets a long section scroll first, and needs a new gesture at its end', () => {
    const gate = createWheelGate()
    expect(gate.wheel(100, 5000, true)).toBe('inside')
    expect(gate.wheel(100, 5050, false)).toBe('wait')
    expect(gate.wheel(100, 6000, false)).toBe(1)
  })
})
