import { useQuery } from '@tanstack/react-query'
import { profilePhotoUrl } from '@/services/profile'

/** A short-lived link to the person's photo, or null when they have none. */
export function useProfilePhoto(path: string | null | undefined): string | null {
  const q = useQuery({
    queryKey: ['profile-photo', path],
    queryFn: () => profilePhotoUrl(path ?? null),
    enabled: !!path,
    staleTime: 30 * 60_000,
  })
  return q.data ?? null
}
