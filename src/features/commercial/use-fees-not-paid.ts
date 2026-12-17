import { useQuery } from '@tanstack/react-query'
import { listFeesNotPaid } from '@/services/fees-not-paid'

/** One shared, cached lookup for every "Fees not paid" tag on a page. */
export function useFeesNotPaid() {
  return useQuery({
    queryKey: ['commercial', 'fees-not-paid'],
    queryFn: listFeesNotPaid,
    staleTime: 60_000,
  })
}
