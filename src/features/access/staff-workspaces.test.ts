import { describe, expect, it } from 'vitest'
import { participantMembership } from '@/test/fixtures'
import type { AccessMembership } from '@/types/access'
import { visibleNav, workspacesForMembership } from './access-utils'
import { getWorkspace, WORKSPACES } from './workspaces'
import { WORKSPACE_STATS } from '@/features/workspaces/stats'

const withPermissions = (permissions: string[]): AccessMembership => ({
  ...participantMembership,
  membership_id: 'm-staff',
  permissions,
})

const STAFF = ['learning', 'faculty', 'assessment', 'certification', 'verification', 'support'] as const

describe('audit workspace', () => {
  it('opens on the audit trail and offers read-only lists', () => {
    const ws = getWorkspace('audit')!
    expect(ws.implemented).toBe(true)
    expect(ws.homePath).toBe('/audit')
    const m = withPermissions(['audit.workspace.access', 'audit.read', 'admin.users.read'])
    expect(visibleNav(ws, m).map((n) => n.label)).toEqual(['Audit trail', 'People'])
  })
})

describe('staff workspaces', () => {
  it('each has its own dashboard, listed first, at its own path', () => {
    for (const key of STAFF) {
      const ws = getWorkspace(key)!
      expect(ws.implemented).toBe(true)
      expect(ws.homePath).toBe(`/${key}`)
      expect(ws.nav[0]).toMatchObject({ label: 'Dashboard', to: `/${key}` })
    }
  })

  it('every nav path is unique within a workspace', () => {
    for (const ws of WORKSPACES) {
      const paths = ws.nav.map((n) => n.to)
      expect(new Set(paths).size).toBe(paths.length)
    }
  })

  it('a learning administrator sees the learning tools their permissions allow, and not others', () => {
    const m = withPermissions([
      'learning.workspace.access',
      'learning.manage',
      'learning.enrolments.manage',
      'admin.users.read',
    ])
    expect(workspacesForMembership(m).map((w) => w.key)).toEqual(['learning'])
    const labels = visibleNav(getWorkspace('learning')!, m).map((n) => n.label)
    expect(labels).toEqual(
      expect.arrayContaining(['Dashboard', 'Programmes', 'Course builder', 'Enrolments', 'People']),
    )
    expect(labels).not.toContain('Faculty')
    expect(labels).not.toContain('Partnerships')
  })

  it('a verification officer gets passport review and nothing from learning', () => {
    const m = withPermissions(['verification.workspace.access', 'passport.read', 'documents.verify'])
    expect(workspacesForMembership(m).map((w) => w.key)).toEqual(['verification'])
    expect(visibleNav(getWorkspace('verification')!, m).map((n) => n.label)).toEqual([
      'Dashboard',
      'Passport review',
    ])
  })

  it('a faculty member sees their profile but not faculty management', () => {
    const m = withPermissions(['faculty.workspace.access', 'faculty.apply'])
    expect(visibleNav(getWorkspace('faculty')!, m).map((n) => n.label)).toEqual([
      'Dashboard',
      'My faculty profile',
    ])
  })

  it('has counted figures defined for every staff workspace, each with a label and hint', () => {
    for (const key of STAFF) {
      const stats = WORKSPACE_STATS[key] ?? []
      expect(stats.length).toBeGreaterThan(0)
      expect(new Set(stats.map((s) => s.key)).size).toBe(stats.length)
      for (const s of stats) {
        expect(s.label).not.toBe('')
        expect(s.hint).not.toBe('')
      }
    }
  })
})
