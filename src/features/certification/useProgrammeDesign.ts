import { useQuery } from '@tanstack/react-query'
import { designForProgramme, designImageUrl } from '@/services/certificate-designs'

/** The certificate design of a course, with a link to its picture. Null when there is none. */
export function useProgrammeDesign(programmeId: string | undefined) {
  return useQuery({
    queryKey: ['cert', 'design', programmeId],
    queryFn: async () => {
      const d = await designForProgramme(programmeId!)
      if (!d) return null
      return {
        imageUrl: await designImageUrl(d.image_path),
        width: d.image_width,
        height: d.image_height,
        layout: d.layout,
      }
    },
    enabled: !!programmeId,
  })
}
