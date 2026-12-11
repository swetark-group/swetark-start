import { z } from 'zod'

export const accessRoleSchema = z.object({
  code: z.string(),
  name: z.string(),
  scope: z.enum(['platform', 'organisation']),
  default_workspace: z.string(),
  is_privileged: z.boolean(),
})

export const accessMembershipSchema = z.object({
  membership_id: z.string(),
  status: z.string(),
  is_root: z.boolean(),
  organisation: z.object({
    id: z.string(),
    org_code: z.string(),
    name: z.string(),
    organisation_type: z.string(),
    is_root: z.boolean(),
  }),
  roles: z.array(accessRoleSchema),
  permissions: z.array(z.string()),
})

export const accessProfileSchema = z.object({
  id: z.string(),
  stdp_id: z.string(),
  full_name: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  avatar_path: z.string().nullable(),
  account_status: z.enum(['pending', 'active', 'suspended', 'deactivated']),
  created_at: z.string(),
})

export const accessContextSchema = z.object({
  profile: accessProfileSchema.nullable(),
  account_active: z.boolean(),
  platform_permissions: z.array(z.string()),
  memberships: z.array(accessMembershipSchema),
})

export type AccessRole = z.infer<typeof accessRoleSchema>
export type AccessMembership = z.infer<typeof accessMembershipSchema>
export type AccessProfile = z.infer<typeof accessProfileSchema>
export type AccessContext = z.infer<typeof accessContextSchema>
