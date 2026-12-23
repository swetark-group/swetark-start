import { z } from 'zod'
import { isCountryCode } from '@/lib/countries'

const year = z
  .string()
  .trim()
  .refine((v) => v === '' || /^(19|20)\d{2}$/.test(v), 'Use a four-digit year')

export const educationRowSchema = z.object({
  institute: z.string().trim().max(200),
  course: z.string().trim().max(200),
  from: year,
  to: year,
})

/** The mandatory profile (photo is checked separately because it is a file). Education is optional. */
export const completeProfileSchema = z.object({
  full_name: z.string().trim().min(2, 'Enter your full name').max(200),
  country: z.string().refine(isCountryCode, 'Choose your country'),
  city: z.string().trim().min(2, 'Enter your city').max(100),
  phone: z
    .string()
    .trim()
    .refine((v) => /^\+?[0-9 ()-]{6,24}$/.test(v), 'Enter a valid mobile number, with the country code'),
  education: z.array(educationRowSchema).superRefine((rows, ctx) => {
    rows.forEach((r, i) => {
      const started = r.institute !== '' || r.course !== '' || r.from !== '' || r.to !== ''
      if (!started) return
      if (r.institute === '')
        ctx.addIssue({ code: 'custom', path: [i, 'institute'], message: 'Enter the institute' })
      if (r.course === '')
        ctx.addIssue({ code: 'custom', path: [i, 'course'], message: 'Enter the course or degree' })
      if (r.from !== '' && r.to !== '' && Number(r.to) < Number(r.from))
        ctx.addIssue({
          code: 'custom',
          path: [i, 'to'],
          message: 'The end year cannot be before the start year',
        })
    })
  }),
})

export type CompleteProfileInput = z.input<typeof completeProfileSchema>
export type CompleteProfileValues = z.output<typeof completeProfileSchema>
