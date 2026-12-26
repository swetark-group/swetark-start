import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Loader2 } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { FormField } from '@/components/common/FormField'
import { GoogleButton } from '@/features/auth/GoogleButton'
import { PASSWORD_MIN_LENGTH, registerSchema, type RegisterValues } from '@/features/auth/schemas'
import { appUrl, requireSupabase } from '@/lib/supabase'
import { cleanPartnerCode } from '@/services/partner-students'
import { toUserMessage } from '@/lib/utils'

export function RegisterPage({ student = false }: { student?: boolean }) {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [error, setError] = useState<string | null>(null)
  const form = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      email: '',
      password: '',
      confirmPassword: '',
      acceptTerms: false as unknown as true,
      partnerCode: params.get('code') ?? '',
    },
  })
  const { errors, isSubmitting } = form.formState

  const onSubmit = form.handleSubmit(async (raw) => {
    setError(null)
    const values = registerSchema.parse(raw)
    // Only the display name and the optional partner code travel in metadata. Roles are NEVER accepted from
    // the client — the database assigns the default participant role, and a partner code joins the
    // person to that partner at once (proposed design PD-07.7).
    const partnerCode = values.partnerCode ? cleanPartnerCode(values.partnerCode) : ''
    const { data, error: err } = await requireSupabase().auth.signUp({
      email: values.email,
      password: values.password,
      options: {
        data: partnerCode
          ? { full_name: values.fullName, partner_code: partnerCode }
          : { full_name: values.fullName },
        emailRedirectTo: appUrl('/login?verified=1'),
      },
    })
    if (err) {
      setError(/weak|password/i.test(err.message) ? err.message : toUserMessage(err))
      return
    }
    if (data.session) {
      void navigate('/app', { replace: true })
    } else {
      void navigate(`/verify-email?email=${encodeURIComponent(values.email)}`, { replace: true })
    }
  })

  return (
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">
        {student ? 'Student sign up' : 'Create your START account'}
      </h1>
      {student && (
        <p className="mt-1 text-sm text-muted-foreground">
          Courses marked free for students are free for approved students. Create your account here, sign in,
          then open My profile (your picture, top right), go to Student status and send your school, course
          and ID card. An administrator checks them before your courses become free. Signing up with Google
          takes you straight to that page.
        </p>
      )}
      <p className="mt-1 text-sm text-muted-foreground">
        One account for your whole professional journey. Additional roles (faculty, employer, partner) are
        added to the same account by an administrator.
      </p>

      <div className="mt-6">
        <GoogleButton mode="signup" redirectPath={student ? '/participant/student-status' : '/app'} />
      </div>

      <form onSubmit={onSubmit} noValidate className="mt-6 grid gap-4">
        <FormField label="Full name" error={errors.fullName?.message}>
          <Input autoComplete="name" {...form.register('fullName')} />
        </FormField>
        <FormField label="E-mail address" error={errors.email?.message}>
          <Input type="email" autoComplete="email" inputMode="email" {...form.register('email')} />
        </FormField>
        <FormField
          label="Password"
          error={errors.password?.message}
          description={`At least ${PASSWORD_MIN_LENGTH} characters with upper- and lowercase letters and a number.`}
        >
          <Input type="password" autoComplete="new-password" {...form.register('password')} />
        </FormField>
        <FormField label="Confirm password" error={errors.confirmPassword?.message}>
          <Input type="password" autoComplete="new-password" {...form.register('confirmPassword')} />
        </FormField>

        <FormField
          label="University or partner code (optional)"
          error={errors.partnerCode?.message}
          description="If your university or a partner gave you a code, enter it. Their courses are then free for you."
        >
          <Input autoComplete="off" {...form.register('partnerCode')} />
        </FormField>

        <div className="grid gap-1.5">
          <label className="flex items-start gap-2.5 text-sm">
            <input
              type="checkbox"
              className="mt-0.5 size-4 rounded border-input accent-[var(--primary)]"
              aria-invalid={errors.acceptTerms ? true : undefined}
              {...form.register('acceptTerms')}
            />
            <span className="text-muted-foreground">
              I confirm that I am registering for myself and that the information I provide is accurate.
            </span>
          </label>
          {errors.acceptTerms && (
            <p className="text-xs font-medium text-destructive">{errors.acceptTerms.message}</p>
          )}
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <Button type="submit" disabled={isSubmitting} className="w-full">
          {isSubmitting && <Loader2 className="animate-spin" aria-hidden />}
          Create account
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already registered?{' '}
        <Link to="/login" className="font-medium text-primary hover:underline">
          Sign in
        </Link>
        <br />
        {student ? (
          <Link to="/register" className="font-medium text-primary hover:underline">
            Not a student? Create a normal account
          </Link>
        ) : (
          <Link to="/register/student" className="font-medium text-primary hover:underline">
            Are you a student? Student sign up
          </Link>
        )}
      </p>
      <p className="mt-3 text-center text-xs text-muted-foreground">
        By creating an account you agree to the{' '}
        <Link to="/terms" className="underline">
          Terms
        </Link>{' '}
        and the{' '}
        <Link to="/privacy" className="underline">
          Privacy policy
        </Link>
        .
      </p>
    </div>
  )
}
