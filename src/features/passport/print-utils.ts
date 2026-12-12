export const PROVENANCE_ORDER = ['swetark_certified', 'externally_verified', 'self_declared'] as const
export const PROVENANCE_LABEL: Record<string, string> = {
  swetark_certified: 'Swetark-certified',
  externally_verified: 'Externally verified',
  self_declared: 'Self-declared (not verified)',
}

/** Skills grouped by how they are backed, strongest first. Self-declared claims are never mixed with verified ones. */
export function groupSkillsByProvenance<T extends { provenance: string | null }>(skills: T[]) {
  return PROVENANCE_ORDER.map((p) => ({
    provenance: p,
    label: PROVENANCE_LABEL[p]!,
    skills: skills.filter((s) => s.provenance === p),
  })).filter((g) => g.skills.length > 0)
}

export function generatedOn(now = new Date()) {
  return now.toLocaleDateString('en-GB')
}
