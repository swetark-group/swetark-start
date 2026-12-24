-- Rights review of 24 Dec 2026 (decided by the Project Authority, Know-your-roles questionnaire).
--   * Retire four roles nobody holds: Assessor, Auditor, Certification Officer, Commercial Administrator (status only; history kept).
--   * Finance Officer takes over Commercial Administrator's work and may approve credit notes and refunds.
--   * Learning Administrator may design and revoke certificates (certificates themselves are issued automatically).
--   * Faculty may see the participants enrolled in the courses they are allocated to.
-- Proposed design PD-01.12. No approved decision is changed.

insert into public.permissions (code, module_code, name, description, is_privileged) values
  ('certification.design.manage', 'M09', 'Manage certificate designs', 'Create, edit, retire and assign certificate designs.', false),
  ('certification.revoke',        'M09', 'Revoke certificates',        'Revoke an issued certificate with a reason.', false),
  ('faculty.participants.read',   'M06', 'View participants in own courses', 'See who is enrolled in the courses you are allocated to and their progress.', false);

with m(role_code, permission_code) as (values
  ('super_admin', 'certification.design.manage'), ('group_admin', 'certification.design.manage'), ('learning_admin', 'certification.design.manage'),
  ('super_admin', 'certification.revoke'),        ('group_admin', 'certification.revoke'),        ('learning_admin', 'certification.revoke'),
  ('learning_admin', 'certification.read'),
  ('super_admin', 'faculty.participants.read'), ('group_admin', 'faculty.participants.read'), ('faculty', 'faculty.participants.read'),
  ('finance_officer', 'commercial.workspace.access'), ('finance_officer', 'commercial.credit.approve')
)
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id from m join public.roles r on r.code = m.role_code join public.permissions p on p.code = m.permission_code
on conflict do nothing;

update public.roles
   set status = 'inactive',
       reconciliation_note = 'Retired on 24 Dec 2026 by the Project Authority in the rights review; history is kept.'
 where code in ('assessor', 'auditor', 'certification_officer', 'commercial_admin') and status = 'active';


-- Finance Officer may now approve credit notes and refunds. That right also happened to guard tax rates shared by every
-- organisation, which must stay with the Super Administrator, so it gets its own right.
insert into public.permissions (code, module_code, name, description, is_privileged) values
  ('commercial.shared_rates.manage', 'M13', 'Set tax rates for every organisation', 'Set or retire a tax rate shared by all organisations.', true);
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id from public.roles r, public.permissions p where r.code = 'super_admin' and p.code = 'commercial.shared_rates.manage';

create or replace function public.set_tax_rate(p_org uuid, p_name text, p_percent numeric)
returns uuid language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  if p_org is null then
    if not coalesce(private.has_permission('commercial.shared_rates.manage', null), false) then
      raise exception 'Only a Super Administrator can set a tax rate for every organisation' using errcode = '42501';
    end if;
  elsif not coalesce(private.has_permission('commercial.manage', p_org), false) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_name, ''))) = 0 or p_percent is null or p_percent < 0 or p_percent > 100 then
    raise exception 'Enter a name and a percentage from 0 to 100' using errcode = '22023';
  end if;
  update public.tax_rates set status = 'inactive'
   where organisation_id is not distinct from p_org and lower(name) = lower(btrim(p_name)) and status = 'active';
  insert into public.tax_rates (organisation_id, name, percent, created_by)
  values (p_org, btrim(p_name), round(p_percent, 2), auth.uid()) returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.retire_tax_rate(p_rate_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_org uuid;
begin
  select organisation_id into v_org from public.tax_rates where id = p_rate_id;
  if not found then raise exception 'Tax rate not found' using errcode = 'P0002'; end if;
  if v_org is null then
    if not coalesce(private.has_permission('commercial.shared_rates.manage', null), false) then
      raise exception 'Only a Super Administrator can retire a tax rate shared by every organisation' using errcode = '42501';
    end if;
  elsif not coalesce(private.has_permission('commercial.manage', v_org), false) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  update public.tax_rates set status = 'inactive' where id = p_rate_id;
end;
$$;


-- One place decides who may manage certificate designs: the new right, or the older all-in-one certification right.
create or replace function private.can_manage_certificate_designs()
returns boolean language sql stable security definer set search_path = '' as $$
  select coalesce(private.has_permission('certification.design.manage', null), false)
      or coalesce(private.has_permission('certification.manage', null), false);
$$;
revoke execute on function private.can_manage_certificate_designs() from public, anon;
grant execute on function private.can_manage_certificate_designs() to authenticated;

drop policy certificate_designs_select on public.certificate_designs;
create policy certificate_designs_select on public.certificate_designs for select to authenticated
  using (private.can_manage_certificate_designs());
drop policy stdp_certificate_designs_insert on storage.objects;
create policy stdp_certificate_designs_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'certificate-designs' and private.can_manage_certificate_designs());

create or replace function public.save_certificate_design(
  p_id uuid, p_name text, p_description text, p_image_path text, p_width integer, p_height integer, p_layout jsonb)
returns public.certificate_designs
language plpgsql security definer set search_path = '' as $$
declare v_row public.certificate_designs; v_old public.certificate_designs;
begin
  if auth.uid() is null or not private.current_account_active() then raise exception 'Authentication required' using errcode = '42501'; end if;
  if not private.can_manage_certificate_designs() then
    raise exception 'Not authorised to manage certificate designs' using errcode = '42501';
  end if;
  if not private.valid_certificate_layout(p_layout) then raise exception 'The layout is not valid' using errcode = '22023'; end if;
  if p_id is not null then select * into v_old from public.certificate_designs where id = p_id for update; end if;
  if p_image_path like 'builtin/%' then
    if v_old.id is null or v_old.image_path <> p_image_path then raise exception 'That picture is not available' using errcode = '22023'; end if;
  elsif not exists (select 1 from storage.objects o where o.bucket_id = 'certificate-designs' and o.name = p_image_path) then
    raise exception 'Upload the design picture first' using errcode = '23514';
  end if;
  if p_id is null then
    insert into public.certificate_designs (name, description, image_path, image_width, image_height, layout)
    values (btrim(p_name), nullif(btrim(coalesce(p_description, '')), ''), p_image_path, p_width, p_height, p_layout)
    returning * into v_row;
  else
    if v_old.id is null then raise exception 'Design not found' using errcode = 'P0002'; end if;
    update public.certificate_designs
       set name = btrim(p_name), description = nullif(btrim(coalesce(p_description, '')), ''),
           image_path = p_image_path, image_width = p_width, image_height = p_height, layout = p_layout
     where id = p_id returning * into v_row;
  end if;
  return v_row;
end;
$$;

create or replace function public.set_default_certificate_design(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.can_manage_certificate_designs() then
    raise exception 'Not authorised to manage certificate designs' using errcode = '42501';
  end if;
  if not exists (select 1 from public.certificate_designs where id = p_id and status = 'active') then
    raise exception 'Choose an active design' using errcode = '23514';
  end if;
  update public.certificate_designs set is_default = false where is_default and id <> p_id;
  update public.certificate_designs set is_default = true where id = p_id;
end;
$$;

create or replace function public.retire_certificate_design(p_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.can_manage_certificate_designs() then
    raise exception 'Not authorised to manage certificate designs' using errcode = '42501';
  end if;
  if exists (select 1 from public.certificate_designs where id = p_id and is_default) then
    raise exception 'Choose another default design first' using errcode = '23514';
  end if;
  if exists (select 1 from public.programmes where certificate_design_id = p_id) then
    raise exception 'A course still uses this design; change that course first' using errcode = '23514';
  end if;
  update public.certificate_designs set status = 'retired' where id = p_id;
end;
$$;

-- p_design null = the course uses the default design.
create or replace function public.set_programme_certificate_design(p_programme_id uuid, p_design_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.can_manage_certificate_designs() then
    raise exception 'Not authorised to manage certificate designs' using errcode = '42501';
  end if;
  if p_design_id is not null and not exists (select 1 from public.certificate_designs where id = p_design_id and status = 'active') then
    raise exception 'Choose an active design' using errcode = '23514';
  end if;
  update public.programmes set certificate_design_id = p_design_id where id = p_programme_id;
  if not found then raise exception 'Course not found' using errcode = 'P0002'; end if;
end;
$$;

-- The design a certificate is drawn with: the course's own design, else the default. Readable by the certificate's holder and by managers.
create or replace function public.certificate_design_for_programme(p_programme_id uuid)
returns public.certificate_designs
language plpgsql stable security definer set search_path = '' as $$
declare v_row public.certificate_designs;
begin
  if auth.uid() is null or not private.current_account_active() then raise exception 'Authentication required' using errcode = '42501'; end if;
  if not (exists (select 1 from public.certificates c where c.programme_id = p_programme_id and c.participant_id = auth.uid())
          or private.can_manage_certificate_designs()) then
    raise exception 'Not available' using errcode = '42501';
  end if;
  select d.* into v_row from public.certificate_designs d
    left join public.programmes p on p.certificate_design_id = d.id and p.id = p_programme_id
   where d.status = 'active' and (p.id is not null or d.is_default)
   order by (p.id is not null) desc limit 1;
  return v_row;
end;
$$;


create or replace function public.revoke_certificate(p_certificate_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_c public.certificates;
begin
  select * into v_c from public.certificates where id = p_certificate_id for update;
  if v_c.id is null then raise exception 'Certificate not found' using errcode = 'P0002'; end if;
  if not (private.has_permission('certification.revoke', v_c.organisation_id)
          or private.has_permission('certification.manage', v_c.organisation_id)) then
    raise exception 'Not authorised to revoke certificates' using errcode = '42501';
  end if;
  if v_c.status <> 'issued' then raise exception 'Only an issued certificate can be revoked' using errcode = '23514'; end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'A reason of at least 5 characters is required' using errcode = '22023';
  end if;
  update public.certificates set status = 'revoked', revoked_by = auth.uid(), revoked_at = now(), revoke_reason = btrim(p_reason) where id = p_certificate_id;
  perform private.notify(v_c.participant_id, 'certificate.revoked', 'A certificate was revoked', btrim(p_reason), '/participant/certification');
end;
$$;


-- ---------------------------------------------------------------- faculty: participants in my courses
create or replace function public.faculty_my_courses()
returns table (course_id uuid, course_title text, programme_name text, allocation_role text, enrolled_count bigint)
language sql stable security definer set search_path = '' as $$
  select c.id, c.title::text, p.name::text, a.role,
         (select count(*) from public.enrolments e where e.programme_id = c.programme_id and e.status in ('active', 'completed'))
    from public.faculty_allocations a
    join public.courses c on c.id = a.course_id
    join public.programmes p on p.id = c.programme_id
   where auth.uid() is not null and private.current_account_active()
     and coalesce(private.has_permission('faculty.participants.read', null), false)
     and a.faculty_id = auth.uid() and a.status = 'active'
   order by p.name, c.sequence;
$$;

-- Only people allocated to the course (or administrators who manage faculty) see its participants; no contact details are returned.
create or replace function public.faculty_course_participants(p_course_id uuid)
returns table (enrolment_id uuid, participant_name text, stdp_id text, enrolment_status text, course_status text, last_recorded timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.current_account_active() then raise exception 'Authentication required' using errcode = '42501'; end if;
  if not coalesce(private.has_permission('faculty.participants.read', null), false) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  if not (coalesce(private.has_permission('faculty.manage', null), false)
          or exists (select 1 from public.faculty_allocations a where a.course_id = p_course_id and a.faculty_id = auth.uid() and a.status = 'active')) then
    raise exception 'You are not allocated to this course' using errcode = '42501';
  end if;
  return query
    select e.id, pr.full_name::text, pr.stdp_id::text, e.status::text, coalesce(cp.status::text, 'not_started'), cp.recorded_at
      from public.courses c
      join public.enrolments e on e.programme_id = c.programme_id and e.status in ('active', 'completed')
      join public.profiles pr on pr.id = e.participant_id
      left join public.course_progress cp on cp.enrolment_id = e.id and cp.course_id = c.id
     where c.id = p_course_id
     order by pr.full_name;
end;
$$;

do $$
declare f text;
begin
  foreach f in array array['public.faculty_my_courses()', 'public.faculty_course_participants(uuid)'] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
