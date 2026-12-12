import { describe, expect, it } from 'vitest'
import { groupSkillsByProvenance } from './print-utils'

describe('groupSkillsByProvenance', () => {
  it('orders groups strongest first and never mixes provenance', () => {
    const g = groupSkillsByProvenance([
      { provenance: 'self_declared', id: 1 },
      { provenance: 'swetark_certified', id: 2 },
      { provenance: 'self_declared', id: 3 },
    ])
    expect(g.map((x) => x.provenance)).toEqual(['swetark_certified', 'self_declared'])
    expect(g[1]!.skills).toHaveLength(2)
  })
  it('omits empty groups', () => {
    expect(groupSkillsByProvenance([])).toEqual([])
  })
})
