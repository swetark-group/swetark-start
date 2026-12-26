import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Link, useSearchParams } from 'react-router'
import { FormField } from '@/components/common/FormField'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState } from '@/components/common/States'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { useAccess } from '@/features/access/AccessProvider'
import { canInOrganisation } from '@/features/access/access-utils'
import {
  organisationSettingsSchema,
  type OrganisationSettingsInput,
  type OrganisationSettingsValues,
} from '@/features/organisations/settings-schema'
import { countryOptions } from '@/lib/countries'
import { toUserMessage } from '@/lib/utils'
import {
  listOrganisationDetails,
  updateOrganisationDetails,
  type OrganisationDetails,
} from '@/services/organisation-settings'

const toForm = (o: OrganisationDetails): OrganisationSettingsInput => ({
  name: o.name,
  legalName: o.legal_name ?? '',
  countryCode: o.country_code ?? '',
  contactEmail: o.contact_email ?? '',
  contactPhone: o.contact_phone ?? '',
  website: o.website ?? '',
  address: o.address ?? '',
})

function DetailsForm({ org }: { org: OrganisationDetails }) {
  const qc = useQueryClient()
  const form = useForm<OrganisationSettingsInput, unknown, OrganisationSettingsValues>({
    resolver: zodResolver(organisationSettingsSchema),
    values: toForm(org),
  })
  const { errors } = form.formState
  const save = useMutation({
    mutationFn: (v: OrganisationSettingsValues) => updateOrganisationDetails(org.id, v),
    onSuccess: () => {
      toast.success('Organisation details saved')
      void qc.invalidateQueries({ queryKey: ['organisation-details'] })
      void qc.invalidateQueries({ queryKey: ['organisations'] })
    },
    onError: (e) => toast.error(toUserMessage(e)),
  })

  return (
    <Card className="max-w-3xl">
      <CardContent>
        <form
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={form.handleSubmit((v) => save.mutate(v))}
          noValidate
        >
          <FormField label="Organisation code" description="Permanent. It cannot be changed here.">
            <Input value={org.org_code} readOnly aria-readonly className="font-mono" />
          </FormField>
          <FormField label="Display name" error={errors.name?.message}>
            <Input {...form.register('name')} autoComplete="organization" />
          </FormField>
          <FormField label="Legal name" error={errors.legalName?.message}>
            <Input {...form.register('legalName')} />
          </FormField>
          <FormField label="Country" error={errors.countryCode?.message}>
            <NativeSelect {...form.register('countryCode')}>
              <option value="">Not set</option>
              {countryOptions().map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name}
                </option>
              ))}
            </NativeSelect>
          </FormField>
          <FormField label="Contact e-mail" error={errors.contactEmail?.message}>
            <Input type="email" {...form.register('contactEmail')} autoComplete="off" />
          </FormField>
          <FormField label="Contact phone" error={errors.contactPhone?.message}>
            <Input type="tel" {...form.register('contactPhone')} autoComplete="off" />
          </FormField>
          <FormField label="Website" error={errors.website?.message}>
            <Input {...form.register('website')} placeholder="https://" autoComplete="off" />
          </FormField>
          <div className="sm:col-span-2">
            <FormField label="Address" error={errors.address?.message}>
              <Textarea rows={3} {...form.register('address')} />
            </FormField>
          </div>
          <div className="sm:col-span-2">
            <Button type="submit" disabled={save.isPending || !form.formState.isDirty}>
              {save.isPending && <Loader2 className="animate-spin" aria-hidden />} Save details
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

const can = (context: ReturnType<typeof useAccess>['context']) =>
  !!context?.platform_permissions.includes('admin.organisations.read') ||
  !!context?.memberships?.some((m) => m.permissions.includes('admin.organisations.read'))

/** Organisation Administrators edit their own organisation; platform administrators can pick any organisation. */
export function OrganisationSettingsPage() {
  const { context } = useAccess()
  const q = useQuery({ queryKey: ['organisation-details'], queryFn: listOrganisationDetails })
  const editable = (q.data ?? []).filter((o) =>
    canInOrganisation(context, 'admin.organisation.settings', o.id),
  )
  const [params] = useSearchParams()
  const [picked, setPicked] = useState<string>(params.get('org') ?? '')
  const org = editable.find((o) => o.id === picked) ?? editable[0]

  return (
    <>
      <PageHeader
        title="Organisation settings"
        description="Name, country and contact details of your organisation. The organisation code, type and status are not changed here. Every change is recorded in the audit trail."
        actions={
          can(context) ? (
            <Button variant="outline" asChild>
              <Link to="/admin/organisations">All organisations</Link>
            </Button>
          ) : undefined
        }
      />
      {q.isPending ? (
        <Skeleton className="h-64 max-w-3xl" />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : !org ? (
        <EmptyState title="No organisation to edit" />
      ) : (
        <>
          {editable.length > 1 && (
            <div className="mb-4 max-w-sm">
              <FormField label="Organisation">
                <NativeSelect value={org.id} onChange={(e) => setPicked(e.target.value)}>
                  {editable.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.name}
                    </option>
                  ))}
                </NativeSelect>
              </FormField>
            </div>
          )}
          <DetailsForm key={org.id} org={org} />
        </>
      )}
    </>
  )
}
