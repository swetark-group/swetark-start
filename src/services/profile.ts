import { requireSupabase } from '@/lib/supabase'
import type { ProfileValues } from '@/features/auth/schemas'

export async function updateMyProfile(userId: string, values: ProfileValues) {
  const { data, error } = await requireSupabase()
    .from('profiles')
    .update({ full_name: values.full_name, phone: values.phone })
    .eq('id', userId)
    .select('id')
  if (error) throw error
  if (!data || data.length === 0) throw new Error('Your profile could not be updated.')
}

export async function getMyProfileName(userId: string): Promise<string> {
  const { data, error } = await requireSupabase()
    .from('profiles')
    .select('full_name')
    .eq('id', userId)
    .maybeSingle()
  if (error) throw error
  return data?.full_name ?? 'Participant'
}

export interface MyProfileDetails {
  full_name: string
  phone: string | null
  email: string | null
  country_code: string | null
  city: string | null
  avatar_path: string | null
}

/** The signed-in person's own details (a person can always read their own row). */
export async function getMyProfileDetails(userId: string): Promise<MyProfileDetails> {
  const { data, error } = await requireSupabase()
    .from('profiles')
    .select('full_name, phone, email, country_code, city, avatar_path')
    .eq('id', userId)
    .single()
  if (error) throw error
  return data
}

/** Mandatory fields still to give: photo, full_name, country, city, mobile, email. Empty means complete. */
export async function myProfileMissing(): Promise<string[]> {
  const { data, error } = await requireSupabase().rpc('my_profile_missing')
  if (error) throw error
  return data ?? []
}

export const PHOTO_MAX_BYTES = 2 * 1024 * 1024
export const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp']

/** Uploads a photo into the person's own folder and returns the stored file name (the folder is their id). */
export async function uploadProfilePhoto(userId: string, file: File): Promise<string> {
  if (!PHOTO_TYPES.includes(file.type)) throw new Error('Choose a JPG, PNG or WebP photo.')
  if (file.size > PHOTO_MAX_BYTES) throw new Error('The photo must be 2 MB or smaller.')
  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'
  const path = `${userId}/${Date.now()}.${ext}`
  const { error } = await requireSupabase()
    .storage.from('profile-photos')
    .upload(path, file, { contentType: file.type })
  if (error) throw error
  return path
}

export async function profilePhotoUrl(path: string | null): Promise<string | null> {
  if (!path) return null
  const { data, error } = await requireSupabase().storage.from('profile-photos').createSignedUrl(path, 3600)
  if (error) return null
  return data.signedUrl
}

export interface CompleteProfileInput {
  full_name: string
  phone: string
  country: string
  city: string
  avatar_path: string | null
}

export async function completeMyProfile(i: CompleteProfileInput): Promise<string[]> {
  const { data, error } = await requireSupabase().rpc('complete_my_profile', {
    p_full_name: i.full_name,
    p_phone: i.phone,
    p_country: i.country,
    p_city: i.city,
    p_avatar_path: i.avatar_path as string,
  })
  if (error) throw error
  return data ?? []
}
