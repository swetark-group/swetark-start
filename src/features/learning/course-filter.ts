import { useSearchParams } from 'react-router'

/** `?course=<programme id>`: a page opened from one course in My learning shows only that course. */
export function useCourseFilter() {
  const [params] = useSearchParams()
  return params.get('course')
}

export const courseLink = (path: string, programmeId: string) =>
  `${path}?course=${encodeURIComponent(programmeId)}`
