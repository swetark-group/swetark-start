import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate } from 'react-router'
import { Loader2 } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { FormField } from '@/components/common/FormField'
import { LoadingScreen } from '@/components/common/LoadingScreen'
import { useAuth } from '@/features/auth/AuthProvider'
import { PASSWORD_MIN_LENGTH, resetPasswordSchema, type ResetPasswordValues } from '@/features/auth/schemas'
import { requireSupabase } from '@/lib/supabase'
import { toUserMessage } from '@/lib/utils'

export function ResetPasswordPage() {
  const { status, signOut, clearRecoveryMode } = useAuth()
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  const form = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '', confirmPassword: '' },
  })
  const { errors, isSubmitting } = form.formState

  if (status === 'loading') return <LoadingScreen label="Validating your reset link…" />

  if (status !== 'authenticated') {
    return (
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Reset link not valid</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          This password reset link is invalid or has expired. Request a new one to continue.
        </p>
        <Button asChild className="mt-6 w-full">
          <Link to="/forgot-password">Request a new link</Link>
        </Button>
      </div>
    )
  }

  const onSubmit = form.handleSubmit(async ({ password }) => {
    setError(null)
    const { error: err } = await requireSupabase().auth.updateUser({ password })
    if (err) {
      setError(toUserMessage(err))
      return
    }
    clearRecoveryMode()
    // Sign out other state and ask for a fresh sign-in with the new password.
    await signOut()
    void navigate('/login?reset=1', { replace: true })
  })

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Choose a new password</h1>
      <p className="mt-1 text-sm text-muted-foreground">You will be asked to sign in again afterwards.</p>
      <form onSubmit={onSubmit} noValidate className="mt-6 grid gap-4">
        <FormField
          label="New password"
          error={errors.password?.message}
          description={`At least ${PASSWORD_MIN_LENGTH} characters with upper- and lowercase letters and a number.`}
        >
          <Input type="password" autoComplete="new-password" {...form.register('password')} />
        </FormField>
        <FormField label="Confirm new password" error={errors.confirmPassword?.message}>
          <Input type="password" autoComplete="new-password" {...form.register('confirmPassword')} />
        </FormField>
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting && <Loader2 className="animate-spin" aria-hidden />}
          Update password
        </Button>
      </form>
    </div>
  )
}
