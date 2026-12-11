import { describe, expect, it } from 'vitest'
import { WORKSPACES } from '@/features/access/workspaces'
import { getModule, MODULES } from './registry'

describe('module register', () => {
  it('contains the 16 modules of the Master Instruction in order', () => {
    expect(MODULES.map((m) => m.code)).toEqual(
      Array.from({ length: 16 }, (_, i) => `M${String(i + 1).padStart(2, '0')}`),
    )
  })
  it('never claims a module is deployed or tested in Phase 01', () => {
    for (const m of MODULES) {
      expect(['Deployed', 'Tested', 'Approved for Production']).not.toContain(m.status)
    }
  })
  it('only references modules that exist from workspaces', () => {
    for (const w of WORKSPACES) for (const code of w.plannedModules) expect(getModule(code)).toBeDefined()
  })
})
