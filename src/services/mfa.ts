import { requireSupabase } from '@/lib/supabase'

export interface MfaFactor {
  id: string
  friendlyName: string | null
  status: 'verified' | 'unverified'
}

export async function listTotpFactors(): Promise<MfaFactor[]> {
  const { data, error } = await requireSupabase().auth.mfa.listFactors()
  if (error) throw error
  return data.totp.map((f) => ({ id: f.id, friendlyName: f.friendly_name ?? null, status: f.status }))
}

export async function getAssurance() {
  const { data, error } = await requireSupabase().auth.mfa.getAuthenticatorAssuranceLevel()
  if (error) throw error
  return { current: data.currentLevel, next: data.nextLevel }
}

/** True when the person has a verified factor but this session has not used it yet. */
export function needsStepUp(a: { current: string | null; next: string | null }): boolean {
  return a.current === 'aal1' && a.next === 'aal2'
}

export async function startEnrolment(friendlyName: string) {
  const { data, error } = await requireSupabase().auth.mfa.enroll({ factorType: 'totp', friendlyName })
  if (error) throw error
  return { factorId: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret }
}

export async function verifyFactor(factorId: string, code: string): Promise<void> {
  const mfa = requireSupabase().auth.mfa
  const { data: challenge, error } = await mfa.challenge({ factorId })
  if (error) throw error
  const { error: verifyError } = await mfa.verify({ factorId, challengeId: challenge.id, code })
  if (verifyError) throw verifyError
}

export async function removeFactor(factorId: string): Promise<void> {
  const { error } = await requireSupabase().auth.mfa.unenroll({ factorId })
  if (error) throw error
}
