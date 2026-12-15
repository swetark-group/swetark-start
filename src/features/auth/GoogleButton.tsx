import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { appUrl, requireSupabase } from '@/lib/supabase'
import { toUserMessage } from '@/lib/utils'

/** Sign in or sign up with a Google account (Supabase OAuth, PKCE). Works once the Google provider is enabled in Supabase. */
export function GoogleButton({ mode }: { mode: 'signin' | 'signup' }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const go = async () => {
    setBusy(true)
    setError(null)
    const { error: err } = await requireSupabase().auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: appUrl('/app') },
    })
    if (err) {
      setBusy(false)
      setError(
        /provider is not enabled|unsupported provider/i.test(err.message)
          ? 'Google sign-in has not been switched on for this site yet. Ask the administrator.'
          : toUserMessage(err),
      )
    }
    // On success the browser leaves for Google, so there is nothing more to do here.
  }
  return (
    <div className="grid gap-3">
      <Button type="button" variant="outline" className="w-full" disabled={busy} onClick={() => void go()}>
        {busy && <Loader2 className="animate-spin" aria-hidden />}
        {mode === 'signin' ? 'Sign in with Google' : 'Sign up with Google'}
      </Button>
      {mode === 'signup' && (
        <p className="text-xs text-muted-foreground">
          By signing up with Google you confirm that you are registering for yourself and that your details
          are accurate.
        </p>
      )}
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      <div className="flex items-center gap-3 text-xs text-muted-foreground" aria-hidden>
        <span className="h-px flex-1 bg-border" />
        or use your e-mail
        <span className="h-px flex-1 bg-border" />
      </div>
    </div>
  )
}
