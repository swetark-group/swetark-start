import { z } from 'zod'

/**
 * Password policy — mirrors supabase/config.jsonc (min 10, upper + lower +
 * digit). The authoritative check is Supabase Auth; this gives early feedback.
 */
export const PASSWORD_MIN_LENGTH = 10

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters`)
  .max(72, 'Use at most 72 characters')
  .regex(/[a-z]/, 'Include a lowercase letter')
  .regex(/[A-Z]/, 'Include an uppercase letter')
  .regex(/[0-9]/, 'Include a number')

// Report a mismatch even while other fields still have errors.
const passwordsMatch = {
  path: ['confirmPassword'],
  message: 'Passwords do not match',
  when: (p: { value: unknown }) => {
    const v = p.value as { password?: unknown; confirmPassword?: unknown } | undefined
    return typeof v?.password === 'string' && typeof v?.confirmPassword === 'string'
  },
}

const email = z
  .string()
  .trim()
  .min(1, 'Enter your e-mail address')
  .pipe(z.email('Enter a valid e-mail address'))
  .transform((v) => v.toLowerCase())

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Enter your password'),
})

export const registerSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, 'Enter your full name')
      .max(200, 'Name is too long')
      .refine(
        (v) => !/[<>{}]/.test(v) && ![...v].some((ch) => ch.charCodeAt(0) < 32),
        'Name contains characters that are not allowed',
      ),
    email,
    password: passwordSchema,
    confirmPassword: z.string(),
    acceptTerms: z.literal(true, { error: 'You must accept the terms to register' }),
    /** Optional code from a university or partner (ten letters and digits, as the database issues it). */
    partnerCode: z
      .string()
      .trim()
      .optional()
      .refine(
        (v) => !v || /^[A-F0-9]{10}$/.test(v.replace(/[^a-zA-Z0-9]/g, '').toUpperCase()),
        'This code is not valid. Check it with your university or partner, or leave it empty.',
      ),
  })
  .refine((d) => d.password === d.confirmPassword, passwordsMatch)

export const forgotPasswordSchema = z.object({ email })

export const resetPasswordSchema = z
  .object({ password: passwordSchema, confirmPassword: z.string() })
  .refine((d) => d.password === d.confirmPassword, passwordsMatch)

export const profileSchema = z.object({
  full_name: z.string().trim().min(1, 'Enter your full name').max(200),
  phone: z
    .string()
    .trim()
    .max(24)
    .refine((v) => v === '' || /^\+?[0-9 ()-]{6,24}$/.test(v), 'Enter a valid phone number')
    .transform((v) => (v === '' ? null : v)),
})

export type LoginValues = z.infer<typeof loginSchema>
export type RegisterValues = z.input<typeof registerSchema>
export type ForgotPasswordValues = z.infer<typeof forgotPasswordSchema>
export type ResetPasswordValues = z.infer<typeof resetPasswordSchema>
export type ProfileInput = z.input<typeof profileSchema>
export type ProfileValues = z.output<typeof profileSchema>
