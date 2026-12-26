import { requireSupabase } from '@/lib/supabase'
import { sanitiseFileName } from '@/lib/utils'
import type { Database } from '@/types/database.types'

export const PARTICIPANT_BUCKET = 'participant-documents'
export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024
export const ALLOWED_DOCUMENT_TYPES = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'] as const

export type DocumentCategory = Database['public']['Enums']['document_category']
/** The six categories people can upload to (names as the Project Authority asked); older `other` uploads are still shown. */
export const DOCUMENT_CATEGORIES: { value: DocumentCategory; label: string }[] = [
  { value: 'education', label: 'Educational / qualification' },
  { value: 'experience', label: 'Experience certificate' },
  { value: 'professional', label: 'Professional document' },
  { value: 'resume', label: 'CV / Resume' },
  { value: 'identity', label: 'Identity document' },
  { value: 'certification', label: 'Other certifications' },
]

/** Client-side pre-check (the bucket enforces size and MIME limits server-side). */
export function validateDocumentFile(file: File): string | null {
  if (file.size <= 0) return 'The selected file is empty.'
  if (file.size > MAX_DOCUMENT_BYTES) return 'Files must be 10 MB or smaller.'
  if (!(ALLOWED_DOCUMENT_TYPES as readonly string[]).includes(file.type))
    return 'Upload a PDF, JPEG, PNG or WebP file.'
  return null
}

export function buildObjectPath(userId: string, fileName: string, id: string = crypto.randomUUID()): string {
  return `${userId}/${id}-${sanitiseFileName(fileName)}`
}

export async function listMyDocuments(userId: string) {
  const { data, error } = await requireSupabase()
    .from('documents')
    .select(
      'id, title, category, original_filename, mime_type, size_bytes, verification_status, verification_note, verified_at, status, created_at, object_path, bucket_id',
    )
    .eq('owner_id', userId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}
export type MyDocument = Awaited<ReturnType<typeof listMyDocuments>>[number]

export async function uploadDocument(input: {
  userId: string
  organisationId: string
  file: File
  title: string
  category: DocumentCategory
}) {
  const sb = requireSupabase()
  const path = buildObjectPath(input.userId, input.file.name)
  const { error: uploadError } = await sb.storage.from(PARTICIPANT_BUCKET).upload(path, input.file, {
    upsert: false,
    contentType: input.file.type,
    cacheControl: 'private, max-age=0',
  })
  if (uploadError) throw uploadError

  const { data, error } = await sb
    .from('documents')
    .insert({
      organisation_id: input.organisationId,
      owner_id: input.userId,
      bucket_id: PARTICIPANT_BUCKET,
      object_path: path,
      category: input.category,
      title: input.title,
      original_filename: input.file.name.slice(0, 255),
      mime_type: input.file.type,
      size_bytes: input.file.size,
    })
    .select('id')
    .single()
  if (error) throw error
  return data.id
}

/** Short-lived signed URL for an authorised download (60 seconds). */
/** The documents with these ids that the caller is allowed to read (a reviewer sees what the database permits). */
export async function listDocumentsByIds(ids: string[]) {
  if (ids.length === 0) return []
  const { data, error } = await requireSupabase()
    .from('documents')
    .select('id, original_filename, verification_status, object_path, bucket_id')
    .in('id', ids)
  if (error) throw error
  return data
}

export async function getDownloadUrl(bucket: string, path: string): Promise<string> {
  const { data, error } = await requireSupabase()
    .storage.from(bucket)
    .createSignedUrl(path, 60, { download: true })
  if (error) throw error
  return data.signedUrl
}

export async function withdrawDocument(id: string) {
  const { error } = await requireSupabase().from('documents').update({ status: 'withdrawn' }).eq('id', id)
  if (error) throw error
}
