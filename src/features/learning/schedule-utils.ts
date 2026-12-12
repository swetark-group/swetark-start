export interface SessionLike {
  id: string
  starts_at: string
  status: string
}

/** Scheduled sessions that have not started, soonest first. */
export function upcomingSessions<T extends SessionLike>(rows: T[], now = new Date()): T[] {
  return rows
    .filter((r) => r.status === 'scheduled' && new Date(r.starts_at).getTime() >= now.getTime())
    .sort((a, b) => new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime())
}

export interface PathwayRow {
  pathway_id: string
  pathway_name: string
  programme_id: string
  programme_name: string
  step_no: number
  step_state: string
  is_next: boolean
}

export function groupPathways(rows: PathwayRow[]) {
  const map = new Map<string, { id: string; name: string; steps: PathwayRow[] }>()
  for (const r of rows) {
    const g = map.get(r.pathway_id) ?? { id: r.pathway_id, name: r.pathway_name, steps: [] }
    g.steps.push(r)
    map.set(r.pathway_id, g)
  }
  return [...map.values()].map((g) => ({ ...g, steps: g.steps.sort((a, b) => a.step_no - b.step_no) }))
}

export function hasStarted(startsAt: string, now = new Date()) {
  return new Date(startsAt).getTime() <= now.getTime()
}
