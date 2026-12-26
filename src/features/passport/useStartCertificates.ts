import { useQuery } from '@tanstack/react-query'
import { listMyCertificates, listProgrammes } from '@/services/learning'

/**
 * The certificates the person earned in START, shown in their passport. They are read from the certificate register
 * itself rather than copied, so a new one appears at once and a revoked one leaves.
 */
export function useStartCertificates(userId: string) {
  const certificates = useQuery({
    queryKey: ['cert', 'mine', userId],
    queryFn: () => listMyCertificates(userId),
  })
  const programmes = useQuery({ queryKey: ['learning', 'programmes'], queryFn: listProgrammes })
  const names = new Map((programmes.data ?? []).map((p) => [p.id, p.name]))
  return {
    isPending: certificates.isPending || programmes.isPending,
    isError: certificates.isError,
    error: certificates.error,
    retry: () => void certificates.refetch(),
    list: (certificates.data ?? [])
      .filter((c) => c.status !== 'revoked')
      .map((c) => ({ ...c, courseName: names.get(c.programme_id) ?? 'START course' })),
  }
}
