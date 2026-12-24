import { requireSupabase } from '@/lib/supabase'

/** Ends every other session of the signed-in person; the current device stays signed in. */
export async function signOutOtherDevices(): Promise<void> {
  const { error } = await requireSupabase().auth.signOut({ scope: 'others' })
  if (error) throw error
}
