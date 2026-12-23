import { useEffect, useRef, useState } from 'react'
import { useFieldArray, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Camera, Loader2, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { FormField } from '@/components/common/FormField'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { NativeSelect } from '@/components/ui/native-select'
import { useAuth } from '@/features/auth/AuthProvider'
import { countryOptions } from '@/lib/countries'
import { initials, toUserMessage } from '@/lib/utils'
import { addEntry, listMyEntries } from '@/services/passport'
import {
  completeMyProfile,
  getMyProfileDetails,
  PHOTO_MAX_BYTES,
  PHOTO_TYPES,
  uploadProfilePhoto,
} from '@/services/profile'
import { useProfilePhoto } from './useProfilePhoto'
import { completeProfileSchema, type CompleteProfileInput, type CompleteProfileValues } from './schemas'

const EMPTY_ROW = { institute: '', course: '', from: '', to: '' }
const COUNTRIES = countryOptions()

/**
 * The mandatory profile: photo, full name, country, city, mobile and e-mail (the e-mail is the sign-in address and
 * is shown, not typed). Education is optional and can list several institutes. Used in the first-sign-in pop-up and on
 * the profile page (PD-02.9, proposed).
 */
export function ProfileDetailsForm({
  withEducation,
  submitLabel = 'Save',
  onSaved,
}: {
  withEducation: boolean
  submitLabel?: string
  onSaved?: () => void
}) {
  const { user } = useAuth()
  const userId = user!.id
  const qc = useQueryClient()
  const fileRef = useRef<HTMLInputElement>(null)
  const [picked, setPicked] = useState<{ path: string; preview: string } | null>(null)
  const [photoError, setPhotoError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)

  const details = useQuery({
    queryKey: ['profile-details', userId],
    queryFn: () => getMyProfileDetails(userId),
  })
  const education = useQuery({
    queryKey: ['passport', 'entries', userId],
    queryFn: () => listMyEntries(userId),
    enabled: withEducation,
  })
  const existingEducation = (education.data ?? []).filter(
    (e) => e.kind === 'education' && e.status === 'current',
  )

  const form = useForm<CompleteProfileInput, unknown, CompleteProfileValues>({
    resolver: zodResolver(completeProfileSchema),
    defaultValues: { full_name: '', country: '', city: '', phone: '', education: [] },
  })
  const rows = useFieldArray({ control: form.control, name: 'education' })
  const { errors } = form.formState

  useEffect(() => {
    if (!details.data) return
    form.reset({
      full_name: details.data.full_name ?? '',
      country: details.data.country_code ?? '',
      city: details.data.city ?? '',
      phone: details.data.phone ?? '',
      education: [],
    })
  }, [details.data, form])

  const savedPhoto = useProfilePhoto(details.data?.avatar_path)
  const photo = {
    path: picked?.path ?? details.data?.avatar_path ?? null,
    preview: picked?.preview ?? savedPhoto,
  }

  const save = useMutation({
    mutationFn: async (v: CompleteProfileValues) => {
      const missing = await completeMyProfile({
        full_name: v.full_name,
        phone: v.phone,
        country: v.country,
        city: v.city,
        avatar_path: photo.path,
      })
      if (missing.length > 0) throw new Error(`Still missing: ${missing.join(', ')}`)
      if (withEducation) {
        for (const r of v.education.filter((x) => x.institute !== '')) {
          await addEntry('education', {
            title: r.course,
            issuer_name: r.institute,
            start_date: r.from ? `${r.from}-01-01` : undefined,
            end_date: r.to ? `${r.to}-12-31` : undefined,
          })
        }
      }
    },
    onSuccess: async () => {
      toast.success('Profile saved')
      form.setValue('education', [])
      await Promise.all([
        qc.invalidateQueries({ queryKey: ['access-context'] }),
        qc.invalidateQueries({ queryKey: ['profile-details'] }),
        qc.invalidateQueries({ queryKey: ['profile-missing'] }),
        qc.invalidateQueries({ queryKey: ['passport'] }),
      ])
      onSaved?.()
    },
  })

  async function pickPhoto(file: File | undefined) {
    if (!file) return
    setPhotoError(null)
    setUploading(true)
    try {
      const path = await uploadProfilePhoto(userId, file)
      setPicked({ path, preview: URL.createObjectURL(file) })
    } catch (e) {
      setPhotoError(toUserMessage(e))
    } finally {
      setUploading(false)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const name = useWatch({ control: form.control, name: 'full_name' })
  return (
    <form
      noValidate
      onSubmit={form.handleSubmit((v) => {
        if (!photo.path) {
          setPhotoError('Add your photo.')
          return
        }
        save.mutate(v)
      })}
      className="grid gap-4"
    >
      <div className="flex items-center gap-4">
        <Avatar className="size-20 text-2xl">
          {photo.preview && <AvatarImage src={photo.preview} alt="Your photo" />}
          <AvatarFallback className="bg-primary text-primary-foreground">{initials(name)}</AvatarFallback>
        </Avatar>
        <div className="grid gap-1">
          <input
            ref={fileRef}
            type="file"
            accept={PHOTO_TYPES.join(',')}
            className="sr-only"
            aria-label="Choose your photo"
            onChange={(e) => void pickPhoto(e.target.files?.[0])}
          />
          <Button
            type="button"
            variant="outline"
            disabled={uploading}
            onClick={() => fileRef.current?.click()}
          >
            {uploading ? <Loader2 className="animate-spin" aria-hidden /> : <Camera aria-hidden />}
            {photo.path ? 'Change photo' : 'Add your photo'}
          </Button>
          <p className="text-xs text-muted-foreground">
            JPG, PNG or WebP, up to {PHOTO_MAX_BYTES / 1024 / 1024} MB. Required.
          </p>
          {photoError && (
            <p role="alert" className="text-xs text-destructive">
              {photoError}
            </p>
          )}
        </div>
      </div>

      <FormField label="Full name" error={errors.full_name?.message}>
        <Input autoComplete="name" {...form.register('full_name')} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Country" error={errors.country?.message}>
          <NativeSelect autoComplete="country" {...form.register('country')}>
            <option value="">Choose your country</option>
            {COUNTRIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.name}
              </option>
            ))}
          </NativeSelect>
        </FormField>
        <FormField label="City" error={errors.city?.message}>
          <Input autoComplete="address-level2" {...form.register('city')} />
        </FormField>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          label="Mobile number"
          error={errors.phone?.message}
          description="With the country code, e.g. +91 98765 43210."
        >
          <Input type="tel" autoComplete="tel" {...form.register('phone')} />
        </FormField>
        <FormField label="E-mail" description="Your sign-in address.">
          <Input value={details.data?.email ?? ''} readOnly disabled />
        </FormField>
      </div>

      {withEducation && (
        <fieldset className="grid gap-3 rounded-md border p-3">
          <legend className="px-1 text-sm font-medium">Education (optional)</legend>
          {existingEducation.length > 0 && (
            <ul className="text-sm text-muted-foreground">
              {existingEducation.map((e) => (
                <li key={e.id}>
                  {e.title}, {e.issuer_name ?? 'institute not given'}
                </li>
              ))}
            </ul>
          )}
          {rows.fields.map((f, i) => (
            <div key={f.id} className="grid gap-2 rounded-md bg-muted/40 p-3 sm:grid-cols-2">
              <FormField label="Institute" error={errors.education?.[i]?.institute?.message}>
                <Input {...form.register(`education.${i}.institute`)} />
              </FormField>
              <FormField label="Course or degree" error={errors.education?.[i]?.course?.message}>
                <Input {...form.register(`education.${i}.course`)} />
              </FormField>
              <FormField label="From (year)" error={errors.education?.[i]?.from?.message}>
                <Input inputMode="numeric" maxLength={4} {...form.register(`education.${i}.from`)} />
              </FormField>
              <FormField label="To (year)" error={errors.education?.[i]?.to?.message}>
                <Input inputMode="numeric" maxLength={4} {...form.register(`education.${i}.to`)} />
              </FormField>
              <div className="sm:col-span-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => rows.remove(i)}>
                  <Trash2 aria-hidden /> Remove this institute
                </Button>
              </div>
            </div>
          ))}
          <div>
            <Button type="button" variant="outline" size="sm" onClick={() => rows.append({ ...EMPTY_ROW })}>
              <Plus aria-hidden /> Add an institute
            </Button>
          </div>
        </fieldset>
      )}

      {save.isError && (
        <Alert variant="destructive">
          <AlertDescription>{toUserMessage(save.error)}</AlertDescription>
        </Alert>
      )}
      <div>
        <Button type="submit" disabled={save.isPending || uploading || details.isPending}>
          {save.isPending && <Loader2 className="animate-spin" aria-hidden />}
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}
