import { z } from 'zod'

export const ORGANISATION_TYPES = [
  { value: 'institution', label: 'University or institution' },
  { value: 'partner', label: 'Partner' },
  { value: 'employer', label: 'Employer' },
  { value: 'company', label: 'Company' },
  { value: 'academy', label: 'Academy' },
  { value: 'group', label: 'Group entity' },
  { value: 'other', label: 'Other' },
] as const

export const organisationSchema = z.object({
  orgCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9][A-Z0-9-]{1,39}$/, 'Use 2 to 40 capital letters, numbers or hyphens, e.g. GUJ-UNI'),
  name: z
    .string()
    .trim()
    .min(2, 'Enter the organisation name')
    .max(200, 'Keep the name under 200 characters'),
  legalName: z.string().trim().max(300, 'Keep it under 300 characters'),
  type: z.enum(['group', 'company', 'academy', 'institution', 'employer', 'partner', 'other']),
  countryCode: z
    .string()
    .trim()
    .toUpperCase()
    .refine((v) => v === '' || /^[A-Z]{2}$/.test(v), 'Use the two-letter country code, e.g. IN'),
})

export type OrganisationInput = z.input<typeof organisationSchema>
export type OrganisationValues = z.output<typeof organisationSchema>
