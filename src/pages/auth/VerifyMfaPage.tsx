import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { FormField } from '@/components/common/FormField'
import { LoadingScreen } from '@/components/common/LoadingScreen'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useAuth } from '@/features/auth/AuthProvider'
import { toUserMessage } from '@/lib/utils'
import { getAssurance, listTotpFactors, needsStepUp, verifyFactor } from '@/services/mfa'

/** Second step after sign-in for people who turned on an authenticator app. */
export function VerifyMfaPage() {
  const { status, signOut } = useAuth()
  const navigate = useNavigate()
  const [code, setCode] = useState('')
  const assurance = useQuery({
    queryKey: ['mfa', 'assurance'],
    queryFn: getAssurance,
    enabled: status === 'authenticated',
  })
  const factors = useQuery({
    queryKey: ['mfa', 'factors'],
    queryFn: listTotpFactors,
    enabled: status === 'authenticated',
  })
  const factor = factors.data?.find((f) => f.status === 'verified')
  const verify = useMutation({
    mutationFn: () => verifyFactor(factor!.id, code.trim()),
    onSuccess: async () => {
      await assurance.refetch()
      void navigate('/app', { replace: true })
    },
  })

  if (status === 'loading' || assurance.isPending || factors.isPending) return <LoadingScreen />
  if (status !== 'authenticated') return <Navigate to="/login" replace />
  if (assurance.data && !needsStepUp(assurance.data)) return <Navigate to="/app" replace />

  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault()
        if (factor && code.length === 6) verify.mutate()
      }}
    >
      <div>
        <h1 className="text-xl font-semibold">Two-step verification</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Enter the 6-digit code from your authenticator app.
        </p>
      </div>
      <FormField label="6-digit code">
        <Input
          autoFocus
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
        />
      </FormField>
      {verify.isError && (
        <Alert variant="destructive">
          <AlertDescription>{toUserMessage(verify.error)}</AlertDescription>
        </Alert>
      )}
      <Button type="submit" disabled={code.length !== 6 || verify.isPending}>
        {verify.isPending && <Loader2 className="animate-spin" aria-hidden />} Verify
      </Button>
      <Button
        type="button"
        variant="ghost"
        onClick={async () => {
          await signOut()
          void navigate('/login', { replace: true })
        }}
      >
        Sign out
      </Button>
    </form>
  )
}
