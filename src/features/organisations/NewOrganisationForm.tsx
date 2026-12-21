import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Loader2, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { toUserMessage } from '@/lib/utils'
import { createOrganisation } from '@/services/admin'
import {
  ORGANISATION_TYPES,
  organisationSchema,
  type OrganisationInput,
  type OrganisationValues,
} from './schemas'

/** Adds an organisation such as a partner university. Shown only to people who may manage organisations. */
export function NewOrganisationForm() {
  const qc = useQueryClient()
  const [error, setError] = useState<string | null>(null)
  const form = useForm<OrganisationInput, unknown, OrganisationValues>({
    resolver: zodResolver(organisationSchema),
    defaultValues: { orgCode: '', name: '', legalName: '', type: 'institution', countryCode: 'IN' },
  })
  const { errors } = form.formState
  const create = useMutation({
    mutationFn: createOrganisation,
    onSuccess: async (_d, v) => {
      toast.success(`${v.name} was added`)
      form.reset()
      setError(null)
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['organisations'] }),
        qc.invalidateQueries({ queryKey: ['partnerships'] }),
      ])
    },
    onError: (e) =>
      setError(
        /duplicate|unique/i.test(toUserMessage(e))
          ? 'That organisation code is already used. Choose another.'
          : toUserMessage(e),
      ),
  })

  return (
    <Card className="mb-4">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Plus className="size-4" aria-hidden /> New organisation
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form
          noValidate
          className="grid gap-4 sm:grid-cols-2"
          onSubmit={form.handleSubmit((v) =>
            create.mutate({
              orgCode: v.orgCode,
              name: v.name,
              legalName: v.legalName,
              type: v.type,
              countryCode: v.countryCode,
            }),
          )}
        >
          <FormField label="Organisation name" error={errors.name?.message}>
            <Input {...form.register('name')} placeholder="e.g. Gujarat University" />
          </FormField>
          <FormField
            label="Organisation code"
            error={errors.orgCode?.message}
            description="Permanent. It cannot be changed later."
          >
            <Input {...form.register('orgCode')} placeholder="e.g. GUJ-UNI" className="uppercase" />
          </FormField>
          <FormField label="Type" error={errors.type?.message}>
            <NativeSelect {...form.register('type')}>
              {ORGANISATION_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </NativeSelect>
          </FormField>
          <FormField label="Country code" error={errors.countryCode?.message}>
            <Input {...form.register('countryCode')} placeholder="IN" maxLength={2} className="uppercase" />
          </FormField>
          <FormField
            label="Legal name (optional)"
            error={errors.legalName?.message}
            className="sm:col-span-2"
          >
            <Input {...form.register('legalName')} />
          </FormField>
          {error && (
            <Alert variant="destructive" className="sm:col-span-2">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <div className="sm:col-span-2">
            <Button type="submit" disabled={create.isPending}>
              {create.isPending && <Loader2 className="animate-spin" aria-hidden />}
              Add organisation
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
