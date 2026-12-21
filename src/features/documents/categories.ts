import type { DocumentCategory } from '@/services/documents'
import type { EntryKind } from '@/features/passport/labels'

/**
 * The six document categories shown to people, in this order (the Project Authority's request in chat). Each has examples
 * of its own, so a person can see at a glance where a file belongs. The database value `other` (older uploads) is shown
 * together with "Other certifications".
 */
export type DocumentGroup = {
  value: Exclude<DocumentCategory, 'other'>
  label: string
  /** One line saying what belongs here. */
  hint: string
  /** Examples; each is different from the other categories' examples. They can be picked to fill a title. */
  examples: string[]
  /** The passport section a document of this category can be added to (none for CV and identity). */
  passportKind: EntryKind | null
}

export const DOCUMENT_GROUPS: DocumentGroup[] = [
  {
    value: 'education',
    label: 'Educational / qualification',
    hint: 'Degrees, diplomas and marksheets that show what you studied.',
    examples: [
      'MBA degree',
      'BBA marksheet',
      'B.Com degree',
      'B.Tech degree',
      'MCA marksheet',
      'HSC (Class 12) marksheet',
      'SSC (Class 10) marksheet',
      'Diploma certificate',
    ],
    passportKind: 'education',
  },
  {
    value: 'experience',
    label: 'Experience certificate',
    hint: 'Proof of work you have done: jobs, internships and projects.',
    examples: [
      'Experience letter',
      'Relieving letter',
      'Internship certificate',
      'Appointment letter',
      'Last three salary slips',
      'Apprenticeship completion',
    ],
    passportKind: 'employment',
  },
  {
    value: 'professional',
    label: 'Professional document',
    hint: 'Licences, memberships and work samples that back up your profession.',
    examples: [
      'ICAI membership certificate',
      'Bar Council enrolment',
      'Professional licence',
      'Portfolio of work',
      'Published article or paper',
      'Reference letter',
      'Project report',
    ],
    passportKind: 'qualification',
  },
  {
    value: 'resume',
    label: 'CV / Resume',
    hint: 'Your latest CV, so that employers and verifiers see the same version you do.',
    examples: [
      'Latest CV (PDF)',
      'Fresher resume',
      'Role-specific resume',
      'Academic CV',
      'LinkedIn profile as PDF',
    ],
    passportKind: null,
  },
  {
    value: 'identity',
    label: 'Identity document',
    hint: 'Government or institution IDs used to confirm who you are. Upload only what is asked for.',
    examples: ['Aadhaar card', 'PAN card', 'Passport', 'Driving licence', 'Voter ID card', 'College ID card'],
    passportKind: null,
  },
  {
    value: 'certification',
    label: 'Other certifications',
    hint: 'Course, skill and test certificates that do not fit the categories above.',
    examples: [
      'Tally certification',
      'Microsoft Excel certificate',
      'NSDC / Skill India certificate',
      'IELTS score report',
      'Online course completion (Coursera, Udemy)',
      'First-aid certificate',
      'NCC or sports certificate',
    ],
    passportKind: 'certification',
  },
]

/** The group a stored category belongs to: older `other` uploads sit with Other certifications. */
export function groupOf(category: DocumentCategory): DocumentGroup {
  return DOCUMENT_GROUPS.find((g) => g.value === category) ?? DOCUMENT_GROUPS[DOCUMENT_GROUPS.length - 1]!
}

/** Name of a stored category for lists and tables. */
export function categoryLabel(category: DocumentCategory): string {
  return groupOf(category).label
}
