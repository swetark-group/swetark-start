import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorState } from '@/components/common/States'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { toUserMessage } from '@/lib/utils'
import { listTotpFactors, removeFactor, startEnrolment, verifyFactor } from '@/services/mfa'

export function SecurityPage() {
  const qc = useQueryClient()
  const factors = useQuery({ queryKey: ['mfa', 'factors'], queryFn: listTotpFactors })
  const [enrol, setEnrol] = useState<{ factorId: string; qrCode: string; secret: string } | null>(null)
  const [code, setCode] = useState('')
  const refresh = () => qc.invalidateQueries({ queryKey: ['mfa'] })

  const start = useMutation({
    mutationFn: () => startEnrolment(`Authenticator ${new Date().toISOString().slice(0, 10)}`),
    onSuccess: setEnrol,
  })
  const confirm = useMutation({
    mutationFn: () => verifyFactor(enrol!.factorId, code.trim()),
    onSuccess: () => {
      toast.success('Two-step verification is on')
      setEnrol(null)
      setCode('')
      void refresh()
    },
  })
  const remove = useMutation({
    mutationFn: removeFactor,
    onSuccess: () => {
      toast.success('Authenticator removed')
      void refresh()
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })

  const verified = (factors.data ?? []).filter((f) => f.status === 'verified')

  return (
    <>
      <PageHeader
        title="Security"
        description="Two-step verification with an authenticator app (TOTP). Recommended for every administrator."
      />
      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="size-5" aria-hidden /> Authenticator app
            {verified.length > 0 && <Badge variant="success">On</Badge>}
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          {factors.isPending ? (
            <Skeleton className="h-16 w-full" />
          ) : factors.isError ? (
            <ErrorState error={factors.error} onRetry={() => factors.refetch()} />
          ) : (
            <>
              {verified.map((f) => (
                <div key={f.id} className="flex items-center justify-between gap-3 rounded-md border p-3">
                  <span className="text-sm">{f.friendlyName ?? 'Authenticator'}</span>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={remove.isPending}
                    onClick={() => remove.mutate(f.id)}
                  >
                    Remove
                  </Button>
                </div>
              ))}
              {!enrol && verified.length === 0 && (
                <Button className="w-fit" disabled={start.isPending} onClick={() => start.mutate()}>
                  {start.isPending && <Loader2 className="animate-spin" aria-hidden />} Set up authenticator
                </Button>
              )}
              {start.isError && (
                <Alert variant="destructive">
                  <AlertTitle>Could not start set-up</AlertTitle>
                  <AlertDescription>
                    {toUserMessage(start.error)} Two-step verification must also be enabled for the project in
                    the Supabase dashboard (Authentication → Multi-factor).
                  </AlertDescription>
                </Alert>
              )}
              {enrol && (
                <div className="grid gap-3">
                  <p className="text-sm">
                    Scan this code with your authenticator app, then enter the 6-digit code it shows.
                  </p>
                  <img
                    src={enrol.qrCode}
                    alt="QR code for your authenticator app"
                    className="size-44 rounded border bg-white p-2"
                  />
                  <p className="text-xs text-muted-foreground">
                    Cannot scan? Enter this key manually:{' '}
                    <span className="font-mono break-all">{enrol.secret}</span>
                  </p>
                  <FormField label="6-digit code">
                    <Input
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={6}
                      value={code}
                      onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                    />
                  </FormField>
                  {confirm.isError && (
                    <Alert variant="destructive">
                      <AlertDescription>{toUserMessage(confirm.error)}</AlertDescription>
                    </Alert>
                  )}
                  <div className="flex gap-2">
                    <Button
                      disabled={code.length !== 6 || confirm.isPending}
                      onClick={() => confirm.mutate()}
                    >
                      {confirm.isPending && <Loader2 className="animate-spin" aria-hidden />} Turn on
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => {
                        void removeFactor(enrol.factorId).catch(() => undefined)
                        setEnrol(null)
                        setCode('')
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </>
  )
}
