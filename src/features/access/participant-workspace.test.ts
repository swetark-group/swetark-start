import { describe, expect, it } from 'vitest'
import { getWorkspace } from './workspaces'

describe('participant workspace', () => {
  const ws = getWorkspace('participant')!
  it('does not list related modules or My competency gaps', () => {
    expect(ws.plannedModules).toEqual([])
    expect(ws.nav.map((n) => n.label)).not.toContain('My competency gaps')
  })
  it('keeps the learning pages', () => {
    const labels = ws.nav.map((n) => n.label)
    expect(labels).toContain('My passport')
    expect(labels).toContain('My learning')
    expect(labels).toContain('Study material')
  })
})
