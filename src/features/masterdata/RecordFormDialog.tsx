import { useEffect, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { toUserMessage } from '@/lib/utils'
import {
  findDuplicates,
  proposeRecord,
  updateRecord,
  type MasterDataRecord,
  type MasterDataType,
} from '@/services/masterData'
import {
  masterDataRecordSchema,
  normaliseName,
  type MasterDataRecordInput,
  type MasterDataRecordValues,
} from './schemas'

/** Debounced copy of a value (used so duplicate checks do not fire on every key). */
function useDebounced<T>(value: T, ms: number): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return debounced
}

export function RecordFormDialog({
  open,
  onOpenChange,
  type,
  record,
  parentOptions,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  type: MasterDataType
  /** When set, the dialog edits this record instead of proposing a new one. */
  record?: MasterDataRecord
  /** Live records of the same type that can be chosen as a parent (hierarchical types). */
  parentOptions: MasterDataRecord[]
}) {
  const qc = useQueryClient()
  const [error, setError] = useState<string | null>(null)
  const form = useForm<MasterDataRecordInput, unknown, MasterDataRecordValues>({
    resolver: zodResolver(masterDataRecordSchema),
    defaultValues: { name: '', description: '', parent_id: '' },
  })
  const { errors } = form.formState

  useEffect(() => {
    if (open) {
      form.reset({
        name: record?.name ?? '',
        description: record?.description ?? '',
        parent_id: record?.parent_id ?? '',
      })
    }
  }, [open, record, form])

  const typedName = useDebounced(useWatch({ control: form.control, name: 'name' }) ?? '', 400)
  const checkable = open && normaliseName(typedName).length >= 2
  const duplicates = useQuery({
    queryKey: ['master-data', 'duplicates', type.code, normaliseName(typedName)],
    queryFn: () => findDuplicates(type.code, typedName),
    enabled: checkable,
  })
  const matches = (duplicates.data ?? []).filter((d) => d.record_id !== record?.id)

  const mutation = useMutation({
    mutationFn: async (values: MasterDataRecordValues) => {
      if (record) await updateRecord(record.id, values)
      else await proposeRecord({ type_id: type.id, ...values })
    },
    onSuccess: async () => {
      toast.success(record ? 'Record updated' : 'Proposal created')
      await qc.invalidateQueries({ queryKey: ['master-data', 'records', type.id] })
      handleOpenChange(false)
    },
    onError: (e) => setError(toUserMessage(e)),
  })

  const handleOpenChange = (next: boolean) => {
    if (!next) setError(null)
    onOpenChange(next)
  }

  const onSubmit = form.handleSubmit((values) => {
    setError(null)
    mutation.mutate(values)
  })

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {record ? `Edit ${record.identifier}` : `Propose a record — ${type.name}`}
          </DialogTitle>
          <DialogDescription>
            {record
              ? 'Changes are recorded in the audit trail.'
              : 'A proposal starts as Proposed and must be submitted, reviewed and approved before it can be used.'}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="grid gap-4" noValidate>
          <FormField label="Name" error={errors.name?.message}>
            <Input autoComplete="off" maxLength={200} {...form.register('name')} />
          </FormField>
          {matches.length > 0 && (
            <Alert variant="warning" role="status">
              <AlertTitle>Possible duplicate</AlertTitle>
              <AlertDescription>
                <ul className="list-disc pl-5">
                  {matches.map((m) => (
                    <li key={`${m.record_id}-${m.match_kind}`}>
                      {m.identifier} — {m.name} ({m.match_kind === 'alias' ? 'matches an alias' : 'same name'}
                      )
                    </li>
                  ))}
                </ul>
              </AlertDescription>
            </Alert>
          )}
          <FormField label="Description (optional)" error={errors.description?.message}>
            <Textarea maxLength={2000} {...form.register('description')} />
          </FormField>
          {type.is_hierarchical && (
            <FormField label="Parent (optional)" error={errors.parent_id?.message}>
              <NativeSelect {...form.register('parent_id')}>
                <option value="">No parent (top level)</option>
                {parentOptions
                  .filter((p) => p.id !== record?.id)
                  .map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.identifier} — {p.name}
                    </option>
                  ))}
              </NativeSelect>
            </FormField>
          )}
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => handleOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending && <Loader2 className="animate-spin" aria-hidden />}
              {record ? 'Save changes' : 'Create proposal'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
