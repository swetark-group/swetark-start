import { z } from 'zod'

const optional = (max: number, message: string) => z.string().trim().max(max, message)

export const organisationSettingsSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Enter the organisation name')
    .max(200, 'Keep the name under 200 characters'),
  legalName: optional(300, 'Keep it under 300 characters'),
  countryCode: z
    .string()
    .trim()
    .toUpperCase()
    .refine((v) => v === '' || /^[A-Z]{2}$/.test(v), 'Choose a country'),
  contactEmail: z
    .string()
    .trim()
    .max(200, 'Keep it under 200 characters')
    .refine((v) => v === '' || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v), 'Enter a valid e-mail address'),
  contactPhone: z
    .string()
    .trim()
    .refine((v) => v === '' || (v.length >= 5 && v.length <= 30), 'Enter 5 to 30 characters'),
  website: z
    .string()
    .trim()
    .max(300, 'Keep it under 300 characters')
    .refine((v) => v === '' || /^https?:\/\/\S+$/.test(v), 'Start with http:// or https://'),
  address: optional(500, 'Keep it under 500 characters'),
})

export type OrganisationSettingsInput = z.input<typeof organisationSettingsSchema>
export type OrganisationSettingsValues = z.output<typeof organisationSettingsSchema>
