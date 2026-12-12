import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { toUserMessage } from '@/lib/utils'
import { myLocation, setMyLocation } from '@/services/passport'

/** Country and region shown only as counts in management reports (proposed design PD-03.9). */
export function LocationCard() {
  const qc = useQueryClient()
  const loc = useQuery({ queryKey: ['passport', 'location'], queryFn: myLocation })
  const [country, setCountry] = useState<string | null>(null)
  const [region, setRegion] = useState<string | null>(null)
  const save = useMutation({
    mutationFn: () =>
      setMyLocation(
        (country ?? loc.data?.country_code ?? '').trim() || null,
        (region ?? loc.data?.region ?? '').trim() || null,
      ),
    onSuccess: () => {
      toast.success('Saved')
      void qc.invalidateQueries({ queryKey: ['passport', 'location'] })
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })
  return (
    <Card>
      <CardHeader>
        <CardTitle>Where you are based</CardTitle>
        <CardDescription>
          Used only to count participants, skills and certificates by country and region. Managers never see
          your own location, and groups of fewer than three people are hidden.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-end gap-3">
        <FormField label="Country code (e.g. IN)">
          <Input
            className="w-28"
            maxLength={2}
            value={country ?? loc.data?.country_code ?? ''}
            onChange={(e) => setCountry(e.target.value.toUpperCase())}
          />
        </FormField>
        <FormField label="State or region">
          <Input value={region ?? loc.data?.region ?? ''} onChange={(e) => setRegion(e.target.value)} />
        </FormField>
        <Button disabled={save.isPending} onClick={() => save.mutate()}>
          Save
        </Button>
      </CardContent>
    </Card>
  )
}
