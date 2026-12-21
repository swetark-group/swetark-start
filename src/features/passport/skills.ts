export type SkillRecord = { id: string; name: string; parent_id: string | null }
export type SkillField = { id: string; name: string; skills: SkillRecord[] }

export const OTHER_SKILLS_ID = 'other'

/**
 * The approved skill catalogue grouped by field. A record that has skills under it is a field (for example "Computer and
 * office tools"); the records under it are the skills a person can claim (Excel, PowerPoint ...). A skill with no field
 * goes into "Other skills". Fields and skills are sorted by name, "Other skills" last. A field is never itself claimable.
 */
export function groupSkills(records: SkillRecord[]): SkillField[] {
  const parents = new Set(records.map((r) => r.parent_id).filter((x): x is string => x !== null))
  const byId = new Map(records.map((r) => [r.id, r]))
  const groups = new Map<string, SkillField>()
  for (const r of records) {
    if (parents.has(r.id)) continue // a field
    const field = r.parent_id ? byId.get(r.parent_id) : undefined
    const key = field?.id ?? OTHER_SKILLS_ID
    const g = groups.get(key) ?? { id: key, name: field?.name ?? 'Other skills', skills: [] }
    g.skills.push(r)
    groups.set(key, g)
  }
  const out = [...groups.values()]
  for (const g of out) g.skills.sort((a, b) => a.name.localeCompare(b.name))
  return out.sort((a, b) =>
    a.id === OTHER_SKILLS_ID ? 1 : b.id === OTHER_SKILLS_ID ? -1 : a.name.localeCompare(b.name),
  )
}

/** The field of each skill, by skill id (for showing "Excel · Computer and office tools"). */
export function fieldOfSkill(records: SkillRecord[]): Map<string, string> {
  const byId = new Map(records.map((r) => [r.id, r]))
  const out = new Map<string, string>()
  for (const r of records) {
    const f = r.parent_id ? byId.get(r.parent_id) : undefined
    if (f) out.set(r.id, f.name)
  }
  return out
}
