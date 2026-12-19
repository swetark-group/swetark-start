import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link } from 'react-router'
import { Loader2, MailCheck } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { FormField } from '@/components/common/FormField'
import { forgotPasswordSchema, type ForgotPasswordValues } from '@/features/auth/schemas'
import { appUrl, requireSupabase } from '@/lib/supabase'
import { toUserMessage } from '@/lib/utils'

export function ForgotPasswordPage() {
  const [sent, setSent] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const form = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  })
  const { errors, isSubmitting } = form.formState

  const onSubmit = form.handleSubmit(async ({ email }) => {
    setError(null)
    const { error: err } = await requireSupabase().auth.resetPasswordForEmail(email, {
      redirectTo: appUrl('/reset-password'),
    })
    // Same response whether or not the account exists (no account enumeration),
    // except for genuine service errors such as rate limiting.
    if (err && !/not found/i.test(err.message)) {
      setError(toUserMessage(err))
      return
    }
    setSent(true)
  })

  if (sent) {
    return (
      <div className="text-center">
        <div className="mx-auto mb-4 grid size-12 place-items-center rounded-full bg-accent text-accent-foreground">
          <MailCheck className="size-6" aria-hidden />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight">Check your e-mail</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          If a SWETARK START account exists for that address, a password reset link is on its way. The link
          expires after a short time.
        </p>
        <Button asChild variant="outline" className="mt-6">
          <Link to="/login">Back to sign in</Link>
        </Button>
      </div>
    )
  }

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">Reset your password</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        We will e-mail you a secure link to choose a new password.
      </p>
      <form onSubmit={onSubmit} noValidate className="mt-6 grid gap-4">
        <FormField label="E-mail address" error={errors.email?.message}>
          <Input type="email" autoComplete="email" inputMode="email" {...form.register('email')} />
        </FormField>
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting && <Loader2 className="animate-spin" aria-hidden />}
          Send reset link
        </Button>
      </form>
      <p className="mt-6 text-center text-sm">
        <Link to="/login" className="font-medium text-primary hover:underline">
          Back to sign in
        </Link>
      </p>
    </div>
  )
}
