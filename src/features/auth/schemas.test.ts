import { describe, expect, it } from 'vitest'
import { loginSchema, passwordSchema, profileSchema, registerSchema, resetPasswordSchema } from './schemas'

describe('password policy', () => {
  it.each([
    ['short1A', false],
    ['alllowercase1', false],
    ['ALLUPPERCASE1', false],
    ['NoDigitsHere', false],
    ['Valid-Passw0rd', true],
  ])('%s → %s', (pw, ok) => {
    expect(passwordSchema.safeParse(pw).success).toBe(ok)
  })
})

describe('registration', () => {
  const valid = {
    fullName: 'Asha Rao',
    email: ' Asha@Example.TEST ',
    password: 'Valid-Passw0rd',
    confirmPassword: 'Valid-Passw0rd',
    acceptTerms: true as const,
  }

  it('normalises e-mail and accepts a valid submission', () => {
    const r = registerSchema.parse(valid)
    expect(r.email).toBe('asha@example.test')
  })

  it('rejects mismatched passwords', () => {
    const r = registerSchema.safeParse({ ...valid, confirmPassword: 'Different-Passw0rd' })
    expect(r.success).toBe(false)
    expect(r.error?.issues[0]?.path).toEqual(['confirmPassword'])
  })

  it('requires the confirmation checkbox', () => {
    expect(registerSchema.safeParse({ ...valid, acceptTerms: false }).success).toBe(false)
  })

  it('rejects markup and control characters in names', () => {
    expect(registerSchema.safeParse({ ...valid, fullName: '<script>x</script>' }).success).toBe(false)
    expect(registerSchema.safeParse({ ...valid, fullName: 'Bad\u0007Name' }).success).toBe(false)
  })

  it('has no field through which a role could be submitted', () => {
    const r = registerSchema.parse({ ...valid, role: 'super_admin' } as typeof valid)
    expect(r).not.toHaveProperty('role')
  })
})

describe('other forms', () => {
  it('login requires both fields', () => {
    expect(loginSchema.safeParse({ email: '', password: '' }).success).toBe(false)
  })
  it('reset requires matching strong passwords', () => {
    expect(
      resetPasswordSchema.safeParse({ password: 'Valid-Passw0rd', confirmPassword: 'Valid-Passw0rd' })
        .success,
    ).toBe(true)
    expect(resetPasswordSchema.safeParse({ password: 'weak', confirmPassword: 'weak' }).success).toBe(false)
  })
  it('profile phone is optional and validated', () => {
    expect(profileSchema.parse({ full_name: 'A', phone: '' }).phone).toBeNull()
    expect(profileSchema.safeParse({ full_name: 'A', phone: 'call me' }).success).toBe(false)
    expect(profileSchema.parse({ full_name: 'A', phone: '+91 98765 43210' }).phone).toBe('+91 98765 43210')
  })
})
