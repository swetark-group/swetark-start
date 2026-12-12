import { z } from 'zod'

/** Client-side mirror of the database rules (the database remains the authority). */
export const masterDataRecordSchema = z.object({
  name: z
    .string()
    .transform((v) => v.trim().replace(/\s+/g, ' '))
    .pipe(z.string().min(2, 'Enter at least 2 characters').max(200, 'Use 200 characters or fewer')),
  description: z
    .string()
    .max(2000, 'Use 2000 characters or fewer')
    .optional()
    .transform((v) => (v?.trim() ? v.trim() : undefined)),
  parent_id: z
    .string()
    .optional()
    .transform((v) => (v ? v : undefined)),
})
export type MasterDataRecordInput = z.input<typeof masterDataRecordSchema>
export type MasterDataRecordValues = z.output<typeof masterDataRecordSchema>

export const aliasSchema = z.object({
  alias: z
    .string()
    .transform((v) => v.trim().replace(/\s+/g, ' '))
    .pipe(z.string().min(2, 'Enter at least 2 characters').max(200, 'Use 200 characters or fewer')),
})
export type AliasValues = z.output<typeof aliasSchema>

/** Same normalisation as private.normalise_name() in the database. */
export function normaliseName(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLowerCase()
}
