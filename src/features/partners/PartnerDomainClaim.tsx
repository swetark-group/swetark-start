import { useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { useAuth } from '@/features/auth/AuthProvider'
import { claimPartnerDomain } from '@/services/partner-students'

/**
 * Runs once after sign-in. If the person's verified e-mail ends in a partner university's domain, the database joins them to that
 * partner at once (no approval) and its courses become free. Shows nothing; says so only when something changed.
 * A failure is ignored on purpose: the person can still use the app and the partner code.
 */
export function PartnerDomainClaim() {
  const { user } = useAuth()
  const qc = useQueryClient()
  const claim = useQuery({
    queryKey: ['partner-students', 'claim', user?.id],
    queryFn: () => claimPartnerDomain().catch(() => 0),
    enabled: !!user?.id,
    staleTime: Infinity,
    gcTime: Infinity,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
  const joined = claim.data ?? 0
  useEffect(() => {
    if (joined > 0) {
      toast.success('Your university e-mail was recognised. Its courses are now free for you.')
      void qc.invalidateQueries({
        queryKey: ['partner-students'],
        predicate: (q) => q.queryKey[1] !== 'claim',
      })
    }
  }, [joined, qc])
  return null
}
