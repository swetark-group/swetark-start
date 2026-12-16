import { requireSupabase } from '@/lib/supabase'

export const DESIGN_BUCKET = 'certificate-designs'
export const MAX_DESIGN_BYTES = 5 * 1024 * 1024
const DESIGN_TYPES = ['image/png', 'image/jpeg', 'image/webp']

/** Position (percent of the picture), size (percent of the picture width) and colour of one item. */
export interface FieldLayout {
  x: number
  y: number
  size: number
  color?: string
}
export interface DesignLayout {
  name: FieldLayout
  course: FieldLayout
  date: FieldLayout
  number?: FieldLayout
  qr?: FieldLayout
}
export type FieldKey = keyof DesignLayout

export const FIELD_LABELS: Record<FieldKey, string> = {
  name: 'Participant name',
  course: 'Course name',
  date: 'Date',
  number: 'Certificate number',
  qr: 'QR code',
}

export const DEFAULT_LAYOUT: DesignLayout = {
  name: { x: 50, y: 49, size: 3.4, color: '#0f1f45' },
  course: { x: 50, y: 60, size: 2.6, color: '#0f1f45' },
  date: { x: 29, y: 80, size: 1.5, color: '#0f1f45' },
  number: { x: 29, y: 86, size: 0.8, color: '#8a6d2f' },
}

export interface CertificateDesign {
  id: string
  name: string
  description: string | null
  image_path: string
  image_width: number
  image_height: number
  layout: DesignLayout
  is_default: boolean
  status: string
}

function asDesign(row: {
  id: string
  name: string
  description: string | null
  image_path: string
  image_width: number
  image_height: number
  layout: unknown
  is_default: boolean
  status: string
}): CertificateDesign {
  return { ...row, layout: row.layout as DesignLayout }
}

export function checkDesignImage(file: File): string | null {
  if (!DESIGN_TYPES.includes(file.type)) return 'Upload the design as a PNG, JPG or WEBP picture.'
  if (file.size === 0) return 'The file is empty.'
  if (file.size > MAX_DESIGN_BYTES) return 'The picture is larger than 5 MB.'
  return null
}

/** Pictures that ship with the app are stored as `builtin/<file>`; others are in the private storage bucket. */
export const isBuiltinPicture = (path: string) => path.startsWith('builtin/')
export const builtinPictureUrl = (path: string) =>
  `${import.meta.env.BASE_URL}certificates/${path.slice('builtin/'.length)}`

export async function designImageUrl(path: string): Promise<string> {
  if (isBuiltinPicture(path)) return builtinPictureUrl(path)
  const { data, error } = await requireSupabase().storage.from(DESIGN_BUCKET).createSignedUrl(path, 3600)
  if (error) throw error
  return data.signedUrl
}

export async function listDesigns(): Promise<CertificateDesign[]> {
  const { data, error } = await requireSupabase()
    .from('certificate_designs')
    .select('id, name, description, image_path, image_width, image_height, layout, is_default, status')
    .order('created_at')
  if (error) throw error
  return (data ?? []).map(asDesign)
}

export async function designForProgramme(programmeId: string): Promise<CertificateDesign | null> {
  const { data, error } = await requireSupabase().rpc('certificate_design_for_programme', {
    p_programme_id: programmeId,
  })
  if (error) throw error
  return data && (data as { id?: string | null }).id ? asDesign(data as Parameters<typeof asDesign>[0]) : null
}

export function readPictureSize(file: File): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve({ width: img.naturalWidth, height: img.naturalHeight })
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('That picture could not be read.'))
    }
    img.src = url
  })
}

export function buildDesignPath(userId: string, fileName: string, now = Date.now()) {
  const safe =
    fileName
      .normalize('NFKD')
      .replace(/[^A-Za-z0-9._-]+/g, '-')
      .replace(/^[.-]+/, '')
      .slice(-80) || 'design'
  return `${userId}/${now}-${safe}`
}

export async function uploadDesignPicture(file: File) {
  const problem = checkDesignImage(file)
  if (problem) throw new Error(problem)
  const size = await readPictureSize(file)
  const sb = requireSupabase()
  const { data: auth } = await sb.auth.getUser()
  if (!auth.user) throw new Error('Sign in first.')
  const path = buildDesignPath(auth.user.id, file.name)
  const { error } = await sb.storage
    .from(DESIGN_BUCKET)
    .upload(path, file, { upsert: false, contentType: file.type, cacheControl: 'private, max-age=0' })
  if (error) throw error
  return { path, ...size }
}

export async function saveDesign(i: {
  id: string | null
  name: string
  description: string
  imagePath: string
  width: number
  height: number
  layout: DesignLayout
}) {
  const { error } = await requireSupabase().rpc('save_certificate_design', {
    p_id: i.id as string,
    p_name: i.name,
    p_description: i.description,
    p_image_path: i.imagePath,
    p_width: i.width,
    p_height: i.height,
    p_layout: i.layout as never,
  })
  if (error) throw error
}

export async function setDefaultDesign(id: string) {
  const { error } = await requireSupabase().rpc('set_default_certificate_design', { p_id: id })
  if (error) throw error
}

export async function retireDesign(id: string) {
  const { error } = await requireSupabase().rpc('retire_certificate_design', { p_id: id })
  if (error) throw error
}

export async function setProgrammeDesign(programmeId: string, designId: string | null) {
  const { error } = await requireSupabase().rpc('set_programme_certificate_design', {
    p_programme_id: programmeId,
    p_design_id: designId as string,
  })
  if (error) throw error
}

export async function listProgrammeDesigns() {
  const { data, error } = await requireSupabase()
    .from('programmes')
    .select('id, code, name, certificate_design_id')
    .order('code')
  if (error) throw error
  return data ?? []
}
