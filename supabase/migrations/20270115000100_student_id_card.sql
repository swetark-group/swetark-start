-- Phase 51: a student request carries the course and an uploaded ID card (PD-13.8, continued; proposed design).
--   * The ID card goes to a PRIVATE bucket, under the uploader's own folder. Only the uploader and administrators who
--     can review student requests can read it. Files are never overwritten or deleted by people (no update/delete policy).
--   * The request now needs: institution, course and the ID card. The sign-up trigger from Phase 50 is removed: a sign-up
--     cannot attach a file before the e-mail is confirmed, so the request is made from the Student status page.

drop trigger if exists on_auth_user_created_student on auth.users;
drop function if exists private.handle_student_signup();
drop function if exists private.create_student_request(uuid, text, text);
drop function if exists public.request_student_status(text, text);

alter table public.student_requests
  add column course        text check (course is null or char_length(btrim(course)) between 2 and 200),
  add column id_card_path  text,
  add column id_card_name  text check (id_card_name is null or char_length(btrim(id_card_name)) between 1 and 200),
  add column id_card_size  integer check (id_card_size is null or id_card_size between 1 and 5242880);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('student-ids', 'student-ids', false, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do nothing;

create or replace function private.can_read_student_id(p_object_name text)
returns boolean
language sql stable security definer set search_path = '' as $$
  select (storage.foldername(p_object_name))[1] = (select auth.uid())::text
      or exists (
        select 1 from public.student_requests r
        where r.id_card_path = p_object_name
          and coalesce(private.has_permission('admin.roles.assign', r.organisation_id), false)
      );
$$;
revoke all on function private.can_read_student_id(text) from public, anon;
grant execute on function private.can_read_student_id(text) to authenticated;

create policy stdp_student_ids_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'student-ids' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy stdp_student_ids_select on storage.objects
  for select to authenticated
  using (bucket_id = 'student-ids' and private.can_read_student_id(name));

create or replace function public.request_student_status(
  p_institution text, p_course text, p_id_path text, p_id_name text, p_id_size integer
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_uid uuid := auth.uid(); v_org uuid; v_id uuid;
begin
  if v_uid is null then raise exception 'Authentication required' using errcode = '42501'; end if;
  if char_length(btrim(coalesce(p_institution, ''))) < 2 then
    raise exception 'Enter the name of your school, college or university' using errcode = '22023';
  end if;
  if char_length(btrim(coalesce(p_course, ''))) < 2 then
    raise exception 'Enter your course' using errcode = '22023';
  end if;
  if private.is_student(v_uid) then raise exception 'You already have student status' using errcode = '23505'; end if;
  if exists (select 1 from public.student_requests where user_id = v_uid and status = 'pending') then
    raise exception 'Your student request is already waiting for review' using errcode = '23505';
  end if;
  if p_id_path is null or left(p_id_path, char_length(v_uid::text) + 1) <> v_uid::text || '/' then
    raise exception 'The ID card is not stored under your account' using errcode = '23514';
  end if;
  if char_length(btrim(coalesce(p_id_name, ''))) not between 1 and 200 then
    raise exception 'A file name is required' using errcode = '22023';
  end if;
  if p_id_size is null or p_id_size not between 1 and 5242880 then
    raise exception 'The ID card must be between 1 byte and 5 MB' using errcode = '22023';
  end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'student-ids' and o.name = p_id_path) then
    raise exception 'The ID card has not been uploaded' using errcode = 'P0002';
  end if;
  select organisation_id into v_org from public.organisation_memberships
   where user_id = v_uid and status = 'active' order by created_at limit 1;
  if v_org is null then raise exception 'Join an organisation first' using errcode = '23514'; end if;
  insert into public.student_requests (user_id, organisation_id, institution, course, id_card_path, id_card_name, id_card_size, created_by)
  values (v_uid, v_org, left(btrim(p_institution), 200), left(btrim(p_course), 200), p_id_path, btrim(p_id_name), p_id_size, v_uid)
  returning id into v_id;
  perform private.notify_org_managers(v_org, 'admin.roles.assign', 'student.requested',
    'Student request: ' || left(btrim(p_institution), 100), '/admin/student-requests');
  return v_id;
end;
$$;
revoke execute on function public.request_student_status(text, text, text, text, integer) from public, anon;
grant execute on function public.request_student_status(text, text, text, text, integer) to authenticated;
