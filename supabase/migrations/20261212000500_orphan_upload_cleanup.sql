-- =============================================================================
-- STDP Migration 0011 — Orphan-upload clean-up (administrator-run)
-- Phase 02 · Module 02/16
--
-- A file is an ORPHAN when it sits in a document bucket for longer than the
-- minimum age without a matching public.documents row (e.g. the metadata insert
-- failed after the upload). Nothing is deleted automatically: an administrator
-- with admin.storage.cleanup lists orphans, gives a reason, and the application
-- then removes the files through the Storage API. Every request is logged
-- (append-only) and the Storage policy itself only permits deleting orphans.
-- =============================================================================
insert into public.permissions (code, module_code, name, description, is_privileged) values
  ('admin.storage.cleanup', 'M16', 'Clean up orphan uploads',
   'List and remove uploaded files that have no document record.', true);

insert into public.role_permissions (role_id, permission_id)
select r.id, p.id from public.roles r cross join public.permissions p
where r.code in ('super_admin', 'group_admin') and p.code = 'admin.storage.cleanup';

create table public.storage_cleanup_log (
  id           bigint generated always as identity primary key,
  bucket_id    text not null,
  object_path  text not null,
  reason       text not null,
  requested_by uuid not null references auth.users (id) on delete restrict,
  requested_at timestamptz not null default now()
);
create index storage_cleanup_log_requested_by_idx on public.storage_cleanup_log (requested_by);
create index storage_cleanup_log_object_idx on public.storage_cleanup_log (bucket_id, object_path);

create trigger storage_cleanup_log_no_change before update or delete on public.storage_cleanup_log
  for each row execute function private.master_data_history_immutable();

revoke all on public.storage_cleanup_log from anon, authenticated;
grant select on public.storage_cleanup_log to authenticated;
alter table public.storage_cleanup_log enable row level security;
create policy storage_cleanup_log_select on public.storage_cleanup_log
  for select to authenticated using (private.has_platform_permission('admin.storage.cleanup'));

-- True when the object exists, is old enough and has no document record.
create or replace function private.is_orphan_upload(p_bucket text, p_name text, p_created timestamptz, p_min_age interval)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_bucket in ('participant-documents', 'organisation-documents')
    and p_created < now() - p_min_age
    and not exists (
      select 1 from public.documents d where d.bucket_id = p_bucket and d.object_path = p_name
    );
$$;
revoke execute on function private.is_orphan_upload(text, text, timestamptz, interval) from public, anon;
grant execute on function private.is_orphan_upload(text, text, timestamptz, interval) to authenticated, service_role;

create or replace function public.list_orphan_uploads(p_min_age_hours integer default 24)
returns table (bucket_id text, object_path text, size_bytes bigint, created_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.has_platform_permission('admin.storage.cleanup') then
    raise exception 'Not authorised to list orphan uploads' using errcode = '42501';
  end if;
  return query
    select o.bucket_id::text, o.name::text,
           coalesce((o.metadata ->> 'size')::bigint, 0), o.created_at
    from storage.objects o
    where private.is_orphan_upload(o.bucket_id::text, o.name::text, o.created_at,
                                   make_interval(hours => greatest(p_min_age_hours, 1)))
    order by o.created_at
    limit 500;
end;
$$;
revoke execute on function public.list_orphan_uploads(integer) from public, anon;
grant execute on function public.list_orphan_uploads(integer) to authenticated;

-- Validates and logs a clean-up request; returns the paths the client may now remove.
create or replace function public.prepare_orphan_cleanup(p_bucket text, p_paths text[], p_reason text)
returns text[]
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ok text[];
begin
  if not private.has_platform_permission('admin.storage.cleanup') then
    raise exception 'Not authorised to clean up uploads' using errcode = '42501';
  end if;
  if p_reason is null or char_length(btrim(p_reason)) < 5 then
    raise exception 'A reason of at least 5 characters is required' using errcode = '22023';
  end if;
  if p_paths is null or cardinality(p_paths) = 0 or cardinality(p_paths) > 100 then
    raise exception 'Choose between 1 and 100 files' using errcode = '22023';
  end if;

  select coalesce(array_agg(o.name::text), '{}') into v_ok
  from storage.objects o
  where o.bucket_id = p_bucket and o.name = any (p_paths)
    and private.is_orphan_upload(o.bucket_id::text, o.name::text, o.created_at, interval '1 hour');

  if cardinality(v_ok) <> cardinality(p_paths) then
    raise exception 'Some files are not orphans (a document record exists, or they are too recent)'
      using errcode = '23514';
  end if;

  insert into public.storage_cleanup_log (bucket_id, object_path, reason, requested_by)
  select p_bucket, unnest(v_ok), btrim(p_reason), auth.uid();
  return v_ok;
end;
$$;
revoke execute on function public.prepare_orphan_cleanup(text, text[], text) from public, anon;
grant execute on function public.prepare_orphan_cleanup(text, text[], text) to authenticated;

-- Storage policies: the clean-up administrator may see and delete ORPHANS only.
create policy stdp_orphan_cleanup_select on storage.objects
  for select to authenticated
  using (
    bucket_id in ('participant-documents', 'organisation-documents')
    and private.has_platform_permission('admin.storage.cleanup')
    and private.is_orphan_upload(bucket_id::text, name::text, created_at, interval '1 hour')
  );
create policy stdp_orphan_cleanup_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id in ('participant-documents', 'organisation-documents')
    and private.has_platform_permission('admin.storage.cleanup')
    and private.is_orphan_upload(bucket_id::text, name::text, created_at, interval '1 hour')
    and exists (
      select 1 from public.storage_cleanup_log l
      where l.bucket_id = storage.objects.bucket_id and l.object_path = storage.objects.name
        and l.requested_by = (select auth.uid()) and l.requested_at > now() - interval '1 hour'
    )
  );
