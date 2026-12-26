import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useAuth } from '@/features/auth/AuthProvider'
import { FormField } from '@/components/common/FormField'
import { ErrorState } from '@/components/common/States'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDate, formatDateTime, toUserMessage } from '@/lib/utils'
import { checkIdCard, myStudentRequests, myStudentStatus, requestStudentStatus } from '@/services/students'

const VARIANT = { pending: 'info', approved: 'success', rejected: 'destructive' } as const

/**
 * Student status, part of My profile. Courses marked "free for students" are free once an administrator approves
 * (proposed design PD-13.8).
 */
export function StudentStatusSection() {
  const qc = useQueryClient()
  const { user } = useAuth()
  const requests = useQuery({
    queryKey: ['student-requests', 'mine', user?.id],
    queryFn: () => myStudentRequests(user!.id),
    enabled: !!user,
  })
  const [institution, setInstitution] = useState('')
  const [course, setCourse] = useState('')
  const [idCard, setIdCard] = useState<File | null>(null)
  const [fileKey, setFileKey] = useState(0)
  const status = useQuery({ queryKey: ['student-requests', 'status'], queryFn: myStudentStatus })
  const isStudent = status.data?.isStudent ?? false
  const canAsk = status.data ? !status.data.isStudent || status.data.canRenew : false
  const idProblem = idCard ? checkIdCard(idCard) : null
  const pending = (requests.data ?? []).some((r) => r.status === 'pending')
  const send = useMutation({
    mutationFn: () => requestStudentStatus({ institution, course, idCard: idCard! }),
    onSuccess: () => {
      toast.success('Your request was sent. An administrator will review it.')
      setInstitution('')
      setCourse('')
      setIdCard(null)
      setFileKey((k) => k + 1)
      void qc.invalidateQueries({ queryKey: ['student-requests'] })
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })
  return (
    <section id="student-status" aria-labelledby="student-status-heading" className="mt-8 scroll-mt-20">
      <h2 id="student-status-heading" className="text-base font-semibold">
        Student status
      </h2>
      <p className="mt-1 mb-3 max-w-3xl text-sm text-muted-foreground">
        Courses marked free for students are free only for people an administrator has approved as students.
        If your university is a partner, you do not need this: sign in with your university e-mail address or
        enter your partner code on the Courses page.
      </p>
      {isStudent && (
        <Card className="mb-6">
          <CardContent className="pt-6 text-sm">
            <Badge variant="success">Student</Badge> You are approved as a student. Courses marked free for
            students are free for you
            {status.data?.validUntil ? ` until ${formatDate(status.data.validUntil)}` : ''}. Student status
            lasts 12 months. To keep it, send a new request with your current ID card during the last 30 days.
          </CardContent>
        </Card>
      )}
      {canAsk && !pending && (
        <Card className="mb-6">
          <CardHeader>
            <CardTitle>{isStudent ? 'Renew your student status' : 'Ask for student status'}</CardTitle>
          </CardHeader>
          <CardContent className="grid max-w-xl gap-3">
            <FormField label="School, college or university">
              <Input value={institution} onChange={(e) => setInstitution(e.target.value)} maxLength={200} />
            </FormField>
            <FormField label="Course">
              <Input value={course} onChange={(e) => setCourse(e.target.value)} maxLength={200} />
            </FormField>
            <FormField
              label="ID card"
              description="A clear photo or scan of your student ID card (JPG, PNG, WEBP or PDF, up to 5 MB). Only you and the administrators who review requests can see it. The photo is deleted 6 months after your request is decided."
              error={idProblem ?? undefined}
            >
              <input
                key={fileKey}
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                className="text-sm"
                onChange={(e) => setIdCard(e.target.files?.[0] ?? null)}
              />
            </FormField>
            <div>
              <Button
                disabled={
                  institution.trim().length < 2 ||
                  course.trim().length < 2 ||
                  !idCard ||
                  !!idProblem ||
                  send.isPending
                }
                onClick={() => send.mutate()}
              >
                Send request
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
      {requests.isPending && <Skeleton className="h-16 w-full" />}
      {requests.isError && <ErrorState error={requests.error} />}
      {(requests.data ?? []).length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Your requests</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 text-sm">
            {requests.data!.map((r) => (
              <div key={r.id} className="rounded border p-3">
                <p>
                  <Badge variant={VARIANT[r.status as keyof typeof VARIANT]}>{r.status}</Badge>{' '}
                  <strong>{r.institution}</strong>
                  {r.course ? `, ${r.course}` : ''}{' '}
                  <span className="text-muted-foreground">{formatDateTime(r.created_at)}</span>
                </p>
                {r.decision_note && <p className="mt-1 text-muted-foreground">Note: {r.decision_note}</p>}
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </section>
  )
}
