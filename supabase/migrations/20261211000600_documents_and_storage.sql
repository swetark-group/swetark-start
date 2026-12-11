-- =============================================================================
-- STDP Migration 0006 — Document metadata and private file storage
-- Phase 01 · Modules 02/03 (document submission) and 16 (information protection)
--
-- Files live in PRIVATE Supabase Storage buckets; metadata, ownership and
-- verification state live in public.documents. Object path convention:
--   participant-documents/<owner user id>/<uuid>-<sanitised file name>
--   profile-photos/<user id>/<file name>
--   organisation-documents/<organisation id>/<uuid>-<sanitised file name>
-- Deletion is controlled: documents are withdrawn (status), never hard-deleted
-- through the API. Malware scanning / quarantine is a pre-production
-- requirement (docs/security/STORAGE_ARCHITECTURE.md).
-- =============================================================================

create table public.documents (
  id                      uuid primary key default gen_random_uuid(),
  organisation_id         uuid not null references public.organisations (id) on delete restrict,
  owner_id                uuid not null references public.profiles (id) on delete restrict,
  bucket_id               text not null check (bucket_id in ('participant-documents', 'organisation-documents')),
  object_path             text not null check (char_length(object_path) between 3 and 500),
  category                public.document_category not null default 'other',
  title                   text not null check (char_length(btrim(title)) between 1 and 200),
  original_filename       text not null check (char_length(original_filename) between 1 and 255),
  mime_type               text not null check (char_length(mime_type) <= 120),
  size_bytes              bigint not null check (size_bytes > 0),
  verification_status     public.verification_status not null default 'submitted',
  verification_note       text check (verification_note is null or char_length(verification_note) <= 2000),
  verified_by             uuid references auth.users (id) on delete set null,
  verified_at             timestamptz,
  version                 integer not null default 1 check (version >= 1),
  supersedes_document_id  uuid references public.documents (id) on delete restrict,
  status                  public.document_status not null default 'active',
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),
  created_by              uuid references auth.users (id) on delete set null,
  updated_by              uuid references auth.users (id) on delete set null,
  constraint documents_object_unique unique (bucket_id, object_path)
);
comment on table public.documents is
  'Metadata, ownership and verification state for files held in private storage buckets.';
create index documents_owner_idx on public.documents (owner_id, created_at desc);
create index documents_org_idx on public.documents (organisation_id, verification_status);

create trigger documents_metadata before insert or update on public.documents
  for each row execute function private.set_record_metadata();
create trigger documents_audit after insert or update or delete on public.documents
  for each row execute function private.audit_row_change();

-- Owner vs verifier rules (verification provenance — Handover 01 §6.2 / §6.7).
create or replace function private.enforce_document_rules()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_is_owner boolean;
  v_is_verifier boolean;
begin
  if not private.is_api_request() then
    return new;
  end if;

  if tg_op = 'INSERT' then
    if new.owner_id is distinct from auth.uid() then
      raise exception 'Documents can only be registered by their owner' using errcode = '42501';
    end if;
    new.verification_status := 'submitted';
    new.verification_note := null;
    new.verified_by := null;
    new.verified_at := null;
    new.status := 'active';
    return new;
  end if;

  v_is_owner := old.owner_id = auth.uid();
  v_is_verifier := not v_is_owner and private.has_permission('documents.verify', old.organisation_id);

  if new.verification_status is distinct from old.verification_status
     or new.verification_note is distinct from old.verification_note then
    if not v_is_verifier then
      raise exception 'Only an authorised verifier (not the owner) can record verification decisions'
        using errcode = '42501';
    end if;
    new.verified_by := auth.uid();
    new.verified_at := now();
  end if;

  if (new.title is distinct from old.title or new.category is distinct from old.category
      or new.status is distinct from old.status) and not v_is_owner then
    raise exception 'Only the owner can edit document details or withdraw it' using errcode = '42501';
  end if;

  if new.status is distinct from old.status and new.status <> 'withdrawn' then
    raise exception 'Owners may only withdraw a document' using errcode = '42501';
  end if;

  return new;
end;
$$;

create trigger documents_enforce before insert or update on public.documents
  for each row execute function private.enforce_document_rules();

revoke all on public.documents from anon, authenticated;
grant select on public.documents to authenticated;
grant insert (organisation_id, owner_id, bucket_id, object_path, category, title,
              original_filename, mime_type, size_bytes, version, supersedes_document_id)
  on public.documents to authenticated;
grant update (title, category, status, verification_status, verification_note)
  on public.documents to authenticated;

alter table public.documents enable row level security;

create policy documents_select on public.documents
  for select to authenticated
  using (
    (owner_id = (select auth.uid()) and private.current_account_active())
    or private.has_permission('documents.read', organisation_id)
  );

create policy documents_insert on public.documents
  for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and bucket_id = 'participant-documents'
    and split_part(object_path, '/', 1) = (select auth.uid())::text
    and private.has_permission('documents.self.manage', organisation_id)
    and exists (
      select 1 from storage.objects so
      where so.bucket_id = documents.bucket_id and so.name = documents.object_path
    )
  );

create policy documents_update on public.documents
  for update to authenticated
  using (
    (owner_id = (select auth.uid()) and private.current_account_active())
    or (owner_id <> (select auth.uid()) and private.has_permission('documents.verify', organisation_id))
  )
  with check (
    (owner_id = (select auth.uid()) and private.current_account_active())
    or (owner_id <> (select auth.uid()) and private.has_permission('documents.verify', organisation_id))
  );

-- -----------------------------------------------------------------------------
-- Storage buckets (all PRIVATE)
-- -----------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('participant-documents', 'participant-documents', false, 10485760,
     array['application/pdf', 'image/jpeg', 'image/png', 'image/webp']),
  ('profile-photos', 'profile-photos', false, 2097152,
     array['image/jpeg', 'image/png', 'image/webp']),
  ('organisation-documents', 'organisation-documents', false, 26214400,
     array['application/pdf', 'image/jpeg', 'image/png', 'image/webp',
           'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
           'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Reviewer access to a participant file is derived from its document record.
-- SECURITY DEFINER avoids recursive RLS between storage.objects and documents.
create or replace function private.can_review_participant_object(p_object_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.documents d
    where d.bucket_id = 'participant-documents'
      and d.object_path = p_object_path
      and private.has_permission('documents.read', d.organisation_id)
  );
$$;
revoke execute on function private.can_review_participant_object(text) from public, anon;
grant execute on function private.can_review_participant_object(text) to authenticated, service_role;

-- -----------------------------------------------------------------------------
-- Storage object policies
-- -----------------------------------------------------------------------------
-- participant-documents: owner uploads into own folder; owner or authorised
-- reviewers (documents.read in the document's organisation) can read.
-- No update/delete policy: no overwrites, no deletion through the API.
create policy stdp_participant_documents_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'participant-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and private.current_account_active()
  );

create policy stdp_participant_documents_select on storage.objects
  for select to authenticated
  using (
    bucket_id = 'participant-documents'
    and (
      ((storage.foldername(name))[1] = (select auth.uid())::text and private.current_account_active())
      or private.can_review_participant_object(objects.name)
    )
  );

-- profile-photos: each person manages only their own folder.
create policy stdp_profile_photos_select on storage.objects
  for select to authenticated
  using (bucket_id = 'profile-photos'
         and (storage.foldername(name))[1] = (select auth.uid())::text
         and private.current_account_active());

create policy stdp_profile_photos_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'profile-photos'
              and (storage.foldername(name))[1] = (select auth.uid())::text
              and private.current_account_active());

create policy stdp_profile_photos_update on storage.objects
  for update to authenticated
  using (bucket_id = 'profile-photos'
         and (storage.foldername(name))[1] = (select auth.uid())::text
         and private.current_account_active())
  with check (bucket_id = 'profile-photos'
              and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy stdp_profile_photos_delete on storage.objects
  for delete to authenticated
  using (bucket_id = 'profile-photos'
         and (storage.foldername(name))[1] = (select auth.uid())::text
         and private.current_account_active());

-- organisation-documents: organisation-scoped read/manage permissions.
create policy stdp_organisation_documents_select on storage.objects
  for select to authenticated
  using (bucket_id = 'organisation-documents'
         and private.try_uuid((storage.foldername(name))[1]) is not null
         and private.has_permission('documents.read', private.try_uuid((storage.foldername(name))[1])));

create policy stdp_organisation_documents_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'organisation-documents'
              and private.try_uuid((storage.foldername(name))[1]) is not null
              and private.has_permission('documents.manage', private.try_uuid((storage.foldername(name))[1])));
