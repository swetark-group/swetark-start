/**
 * Course suggestions from what a person has told us (proposed design PD-18.2): Know Yourself answers, education and
 * passport skills, compared with the skills each course teaches. Fixed, readable rules; no AI. It runs on the person's
 * own data in their own browser, is never stored, and decides nothing about eligibility.
 */

const FIN = 'Finance and accounting'
const TAX = 'Taxation'
const AUDIT = 'Audit and risk'
const BANK = 'Banking and insurance'
const INVEST = 'Investments and wealth management'
const IFSC = 'GIFT City and international finance'
const DATA = 'Data and analytics'
const AI = 'Artificial intelligence and automation'
const SOFT = 'Software development'
const IT = 'Information technology'
const CLOUD = 'Cloud and infrastructure'
const SEC = 'Cybersecurity and privacy'
const SALES = 'Sales and marketing'
const MEDIA = 'Media and communication'
const DESIGN = 'Creative and design'
const MGMT = 'Management and leadership'
const BIZ = 'Entrepreneurship and business'
const HR = 'Human resources'
const OPS = 'Operations and supply chain'
const ENG = 'Engineering and technical'
const LAW = 'Legal and compliance'
const EDU = 'Education and training'
const SCI = 'Science and research'
const COMM = 'Communication and language'
const TOOLS = 'Computer and office tools'
const SELF = 'Personal effectiveness'
const CUST = 'Customer service'

/** Know Yourself option code → skill fields it points to. Codes: question code + option position. */
const INTERESTS: Record<string, string[]> = {
  // AD04.02 activities that interest you
  'AD04.02.01': [SALES, BIZ],
  'AD04.02.02': [SCI, DATA],
  'AD04.02.03': [FIN, TAX, AUDIT],
  'AD04.02.04': [IT, SOFT, AI, CLOUD, SEC],
  'AD04.02.05': [MEDIA, COMM],
  'AD04.02.06': [EDU],
  'AD04.02.07': [SALES, MEDIA],
  'AD04.02.08': [OPS, MGMT],
  'AD04.02.09': [TOOLS, OPS, HR],
  // AD05.01 subjects you understand
  'AD05.01.01': [FIN, AUDIT],
  'AD05.01.02': [FIN, INVEST, IFSC],
  'AD05.01.03': [BANK, IFSC],
  'AD05.01.04': [INVEST, IFSC],
  'AD05.01.05': [TAX],
  'AD05.01.06': [BIZ, MGMT],
  'AD05.01.07': [LAW],
  'AD05.01.08': [SALES],
  'AD05.01.09': [IT, SOFT, AI],
  // AD05.02 activities you can perform
  'AD05.02.01': [SCI, DATA],
  'AD05.02.02': [TOOLS],
  'AD05.02.03': [FIN],
  'AD05.02.04': [COMM, CUST],
  'AD05.02.05': [SALES, BIZ],
  'AD05.02.06': [TOOLS, OPS],
  'AD05.02.07': [DESIGN],
  'AD05.02.08': [EDU],
  'AD05.02.09': [ENG, IT],
  'AD05.02.10': [MGMT],
}

/** Education: AD01.02 option, the words that show it in a passport education entry, and its fields. */
const EDUCATION: { code: string; label: string; words: RegExp; fields: string[] }[] = [
  {
    code: 'AD01.02.01',
    label: 'Commerce',
    words: /commerce|b\.?\s?com\b|m\.?\s?com\b/i,
    fields: [FIN, TAX, BANK],
  },
  {
    code: 'AD01.02.02',
    label: 'Management',
    words: /management|\bbba\b|\bmba\b/i,
    fields: [MGMT, BIZ, HR, SALES],
  },
  { code: 'AD01.02.03', label: 'Finance', words: /finance|financial/i, fields: [FIN, INVEST, BANK, IFSC] },
  { code: 'AD01.02.04', label: 'Law', words: /\blaw\b|\bll\.?\s?[bm]\b|legal/i, fields: [LAW] },
  {
    code: 'AD01.02.05',
    label: 'Engineering',
    words: /engineering|\bb\.?\s?tech\b|\bm\.?\s?tech\b/i,
    fields: [ENG],
  },
  {
    code: 'AD01.02.06',
    label: 'IT',
    words: /computer|information technology|\bbca\b|\bmca\b/i,
    fields: [IT, SOFT, CLOUD, SEC],
  },
  {
    code: 'AD01.02.07',
    label: 'Science',
    words: /science|\bb\.?\s?sc\b|\bm\.?\s?sc\b/i,
    fields: [SCI, DATA],
  },
  {
    code: 'AD01.02.08',
    label: 'Arts',
    words: /\barts\b|\bb\.?\s?a\.?\b(?!\w)/i,
    fields: [COMM, DESIGN, MEDIA],
  },
]

const GOALS: Record<string, { label: string; fields: string[] }> = {
  'AD02.01.03': { label: 'Find a job', fields: [COMM, SELF, TOOLS] },
  'AD02.01.05': { label: 'Career advancement', fields: [MGMT, SELF] },
}

/** AD04.04: what a person would rather not do → fields that are mostly that. */
const AVOID: Record<string, string[]> = {
  'AD04.04.02': [CUST],
  'AD04.04.04': [SALES],
  'AD04.04.05': [TOOLS, IT, SOFT, CLOUD],
  'AD04.04.06': [FIN, TAX, AUDIT, DATA],
  'AD04.04.07': [MEDIA],
  'AD04.04.08': [MGMT, HR],
}

export interface MatchSkill {
  id: string
  name: string
  field: string
}
export interface MatchCourse {
  id: string
  name: string
  skillIds: string[]
}
export interface MatchPerson {
  /** Chosen Know Yourself options: code and label. */
  answers: { code: string; label: string }[]
  /** Text of current education entries in the passport. */
  education: string[]
  skillIds: string[]
}
export interface Suggestion {
  id: string
  name: string
  score: number
  reasons: string[]
  newSkills: string[]
}

/** True when there is anything to match on. */
export function hasSignals(p: MatchPerson): boolean {
  return (
    p.skillIds.length > 0 ||
    p.education.some((t) => EDUCATION.some((e) => e.words.test(t))) ||
    p.answers.some((a) => a.code in INTERESTS || a.code in GOALS || EDUCATION.some((e) => e.code === a.code))
  )
}

export function suggestCourses(
  person: MatchPerson,
  courses: MatchCourse[],
  catalogue: MatchSkill[],
  limit = 3,
): Suggestion[] {
  const skill = new Map(catalogue.map((s) => [s.id, s]))
  const held = new Set(person.skillIds)
  const heldFields = new Set(person.skillIds.map((id) => skill.get(id)?.field).filter(Boolean))
  const chosen = new Set(person.answers.map((a) => a.code))
  const avoided = new Set([...chosen].flatMap((c) => AVOID[c] ?? []))

  const out: Suggestion[] = []
  for (const course of courses) {
    const taught = course.skillIds.flatMap((id) => skill.get(id) ?? [])
    const fresh = taught.filter((s) => !held.has(s.id))
    if (fresh.length === 0) continue
    const fields = new Set(fresh.map((s) => s.field))
    const touches = (list: string[]) => list.filter((f) => fields.has(f))

    // one reason of each kind, strongest first
    const reasons: string[] = []
    let score = 0
    const interest = person.answers.find((a) => touches(INTERESTS[a.code] ?? []).length > 0)
    if (interest) {
      score += 3 * new Set(person.answers.flatMap((a) => touches(INTERESTS[a.code] ?? []))).size
      reasons.push(`You chose “${interest.label}” in Know Yourself`)
    }
    const studied = EDUCATION.find(
      (e) =>
        touches(e.fields).length > 0 && (chosen.has(e.code) || person.education.some((t) => e.words.test(t))),
    )
    if (studied) {
      score += 2
      reasons.push(`Fits your ${studied.label} education`)
    }
    const near = [...fields].find((f) => heldFields.has(f))
    if (near) {
      score += 2
      reasons.push(`Builds on your ${near} skills`)
    }
    const goal = Object.entries(GOALS).find(([code, g]) => chosen.has(code) && touches(g.fields).length > 0)
    if (goal) {
      score += 1
      reasons.push(`Supports your goal: ${goal[1].label}`)
    }
    // a course that is mostly something the person would rather avoid drops down
    const unwanted = taught.filter((s) => avoided.has(s.field)).length
    if (unwanted * 2 >= taught.length) score -= 4

    if (score > 0) {
      out.push({
        id: course.id,
        name: course.name,
        score,
        reasons,
        newSkills: fresh.map((s) => s.name).sort(),
      })
    }
  }
  return out
    .sort(
      (a, b) => b.score - a.score || b.newSkills.length - a.newSkills.length || a.name.localeCompare(b.name),
    )
    .slice(0, limit)
}
