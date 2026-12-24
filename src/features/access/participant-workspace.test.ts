import { describe, expect, it } from 'vitest'
import { getWorkspace } from './workspaces'

describe('participant workspace', () => {
  const ws = getWorkspace('participant')!
  it('does not list related modules', () => {
    expect(ws.plannedModules).toEqual([])
  })
  it('keeps the learning pages', () => {
    const labels = ws.nav.map((n) => n.label)
    expect(labels).toContain('My passport')
    expect(labels).toContain('My competency gaps')
    expect(labels).toContain('My learning')
    expect(labels).toContain('Study material')
  })
})
