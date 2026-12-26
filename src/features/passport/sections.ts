import type { DocumentCategory, MyDocument } from '@/services/documents'
import type { PassportEntry } from '@/services/passport'
import { groupOf } from '@/features/documents/categories'
import type { EntryKind } from './labels'

/** One tile of My passport: the details and the file of a thing are added together, in one window. */
export interface PassportSection {
  key: string
  label: string
  hint: string
  /** The passport section its details are saved in; none for a CV or an identity document. */
  kind: EntryKind | null
  /** Where an uploaded file is filed. */
  category: Exclude<DocumentCategory, 'other'>
  /** Also lists files of this category that have no details yet. */
  ownsFiles: boolean
  /** What one item is called on the Add button. */
  one: string
}

export const PASSPORT_SECTIONS: PassportSection[] = [
  {
    key: 'education',
    label: 'Education',
    hint: 'Degrees, diplomas and marksheets.',
    kind: 'education',
    category: 'education',
    ownsFiles: true,
    one: 'education',
  },
  {
    key: 'experience',
    label: 'Experience',
    hint: 'Jobs, internships and projects.',
    kind: 'employment',
    category: 'experience',
    ownsFiles: true,
    one: 'experience',
  },
  {
    key: 'professional',
    label: 'Professional documents',
    hint: 'Licences, memberships and qualifications.',
    kind: 'qualification',
    category: 'professional',
    ownsFiles: true,
    one: 'professional document',
  },
  {
    key: 'certification',
    label: 'Other certifications',
    hint: 'Course, skill and test certificates.',
    kind: 'certification',
    category: 'certification',
    ownsFiles: true,
    one: 'certification',
  },
  {
    key: 'achievement',
    label: 'Achievements',
    hint: 'Awards, ranks and recognitions.',
    kind: 'achievement',
    category: 'certification',
    ownsFiles: false,
    one: 'achievement',
  },
  {
    key: 'learning',
    label: 'Learning history',
    hint: 'Other learning you want on record.',
    kind: 'learning',
    category: 'certification',
    ownsFiles: false,
    one: 'learning',
  },
  {
    key: 'resume',
    label: 'CV / Resume',
    hint: 'Your latest CV.',
    kind: null,
    category: 'resume',
    ownsFiles: true,
    one: 'CV',
  },
  {
    key: 'identity',
    label: 'Identity documents',
    hint: 'Upload only what is asked for.',
    kind: null,
    category: 'identity',
    ownsFiles: true,
    one: 'identity document',
  },
]

/** The entries of a section, and the files in it that no current entry uses. */
export function sectionItems(section: PassportSection, entries: PassportEntry[], documents: MyDocument[]) {
  const current = entries.filter((e) => e.status === 'current')
  const used = new Set(current.map((e) => e.document_id).filter(Boolean))
  return {
    entries: section.kind ? current.filter((e) => e.kind === section.kind) : [],
    files: section.ownsFiles
      ? documents.filter(
          (d) => d.status === 'active' && groupOf(d.category).value === section.category && !used.has(d.id),
        )
      : [],
  }
}
