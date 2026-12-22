import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { toUserMessage } from '@/lib/utils'
import { listPartnerships } from '@/services/faculty'
import { parseDomains, setPartnershipDomains } from '@/services/partner-students'

/**
 * The e-mail domains of a partner university (for example gujaratuniversity.ac.in). A signed-in person whose verified e-mail ends in one
 * of them becomes a partner student at once, with no approval. Public mail services such as gmail.com are refused by the database.
 */
export function DomainsEditor({ partnershipId, canEdit }: { partnershipId: string; canEdit: boolean }) {
  const qc = useQueryClient()
  const partnerships = useQuery({ queryKey: ['partnerships'], queryFn: listPartnerships })
  const current = partnerships.data?.find((p) => p.id === partnershipId)?.student_email_domains ?? []
  const [text, setText] = useState<string | null>(null)
  const shown = text ?? current.join(', ')
  const save = useMutation({
    mutationFn: () => setPartnershipDomains(partnershipId, parseDomains(shown)),
    onSuccess: (saved) => {
      toast.success(saved.length ? 'Domains saved' : 'Domains cleared')
      setText(null)
      void qc.invalidateQueries({ queryKey: ['partnerships'] })
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })
  if (!canEdit && current.length === 0) return null
  return (
    <div className="grid gap-2 rounded-md border p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-muted-foreground">University e-mail domains</span>
        {current.length === 0 ? (
          <span className="text-muted-foreground">None. Students need the code and approval.</span>
        ) : (
          current.map((d) => (
            <Badge key={d} variant="outline">
              {d}
            </Badge>
          ))
        )}
      </div>
      {canEdit && (
        <form
          className="flex flex-wrap items-end gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            save.mutate()
          }}
        >
          <FormField
            label="Domains"
            description="Separate with commas. Example: gujaratuniversity.ac.in"
            className="w-full sm:w-96"
          >
            <Input
              value={shown}
              onChange={(e) => setText(e.target.value)}
              autoComplete="off"
              placeholder="university.ac.in"
            />
          </FormField>
          <Button type="submit" disabled={text === null || save.isPending}>
            {save.isPending && <Loader2 className="animate-spin" aria-hidden />}
            Save domains
          </Button>
        </form>
      )}
      <p className="text-xs text-muted-foreground">
        Anyone whose verified e-mail ends in a listed domain joins this partner at once and gets its courses
        free, while the partnership is active. Use only the university’s own domain.
      </p>
    </div>
  )
}
