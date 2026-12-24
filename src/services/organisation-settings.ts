import { requireSupabase } from '@/lib/supabase'
import type { OrganisationSettingsValues } from '@/features/organisations/settings-schema'

export interface OrganisationDetails {
  id: string
  org_code: string
  name: string
  legal_name: string | null
  country_code: string | null
  contact_email: string | null
  contact_phone: string | null
  website: string | null
  address: string | null
  status: string
}

export async function listOrganisationDetails(): Promise<OrganisationDetails[]> {
  const { data, error } = await requireSupabase()
    .from('organisations')
    .select(
      'id, org_code, name, legal_name, country_code, contact_email, contact_phone, website, address, status',
    )
    .order('name')
  if (error) throw error
  return data
}

/** Saves one organisation's details. The database checks the permission for that organisation. */
export async function updateOrganisationDetails(organisationId: string, v: OrganisationSettingsValues) {
  const { error } = await requireSupabase().rpc('update_organisation_details', {
    p_organisation_id: organisationId,
    p_name: v.name,
    p_legal_name: v.legalName,
    p_country_code: v.countryCode,
    p_contact_email: v.contactEmail,
    p_contact_phone: v.contactPhone,
    p_website: v.website,
    p_address: v.address,
  })
  if (error) throw error
}
