-- Phase 54 (proposed design PD-09.7): selectable certificate designs, one default, optionally one per course.
-- A design is a background picture plus the positions of the participant name, course name, date and certificate number.

create or replace function private.valid_certificate_layout(p jsonb)
returns boolean language plpgsql immutable set search_path = '' as $$
declare k text; f jsonb;
begin
  if p is null or jsonb_typeof(p) <> 'object' then return false; end if;
  foreach k in array array['name', 'course', 'date'] loop
    f := p -> k;
    if f is null or jsonb_typeof(f) <> 'object' then return false; end if;
    if jsonb_typeof(f -> 'x') <> 'number' or jsonb_typeof(f -> 'y') <> 'number' or jsonb_typeof(f -> 'size') <> 'number' then return false; end if;
    if (f ->> 'x')::numeric not between 0 and 100 or (f ->> 'y')::numeric not between 0 and 100 or (f ->> 'size')::numeric not between 0.3 and 12 then return false; end if;
    if coalesce(f ->> 'color', '#000000') !~ '^#[0-9a-fA-F]{6}$' then return false; end if;
  end loop;
  foreach k in array array['number', 'qr'] loop
    f := p -> k;
    if f is not null then
      if jsonb_typeof(f) <> 'object' or jsonb_typeof(f -> 'x') <> 'number' or jsonb_typeof(f -> 'y') <> 'number' or jsonb_typeof(f -> 'size') <> 'number' then return false; end if;
      if (f ->> 'x')::numeric not between 0 and 100 or (f ->> 'y')::numeric not between 0 and 100 or (f ->> 'size')::numeric not between 0.3 and 20 then return false; end if;
      if coalesce(f ->> 'color', '#000000') !~ '^#[0-9a-fA-F]{6}$' then return false; end if;
    end if;
  end loop;
  return true;
end;
$$;
revoke execute on function private.valid_certificate_layout(jsonb) from public, anon, authenticated;

create table public.certificate_designs (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (char_length(btrim(name)) between 2 and 120),
  description  text check (description is null or char_length(description) <= 500),
  image_path   text not null check (char_length(image_path) between 3 and 300),
  image_width  integer not null check (image_width between 200 and 12000),
  image_height integer not null check (image_height between 200 and 12000),
  layout       jsonb not null check (private.valid_certificate_layout(layout)),
  is_default   boolean not null default false,
  status       text not null default 'active' check (status in ('active', 'retired')),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  created_by   uuid references auth.users (id) on delete set null,
  updated_by   uuid references auth.users (id) on delete set null,
  check (not (is_default and status <> 'active'))
);
create unique index certificate_designs_one_default on public.certificate_designs (is_default) where is_default;
create index certificate_designs_created_by_idx on public.certificate_designs (created_by);
create index certificate_designs_updated_by_idx on public.certificate_designs (updated_by);
create trigger certificate_designs_metadata before insert or update on public.certificate_designs for each row execute function private.set_record_metadata();
create trigger certificate_designs_audit after insert or update or delete on public.certificate_designs for each row execute function private.audit_row_change();

alter table public.certificate_designs enable row level security;
revoke all on public.certificate_designs from anon, authenticated;
grant select on public.certificate_designs to authenticated;
create policy certificate_designs_select on public.certificate_designs for select to authenticated
  using (coalesce(private.has_permission('certification.manage', null), false));

alter table public.programmes add column certificate_design_id uuid references public.certificate_designs (id) on delete restrict;
create index programmes_certificate_design_idx on public.programmes (certificate_design_id);

-- The first design, supplied by the Project Authority. Its picture ships with the app (public/certificates/royal-prestige.webp).
insert into public.certificate_designs (name, description, image_path, image_width, image_height, layout, is_default)
values ('Royal Prestige', 'Navy and gold border with the Swetark ribbon; supplied by the Project Authority.',
        'builtin/royal-prestige.webp', 1795, 1269,
        '{"name":{"x":50,"y":49.3,"size":3.4,"color":"#0f1f45"},
          "course":{"x":50,"y":60.3,"size":2.6,"color":"#0f1f45"},
          "date":{"x":29,"y":79.8,"size":1.5,"color":"#0f1f45"},
          "number":{"x":29,"y":86.3,"size":0.8,"color":"#8a6d2f"}}'::jsonb, true);

-- Pictures for uploaded designs: png, jpeg or webp up to 5 MB. Anyone signed in may read (a certificate shows its design); managers upload.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('certificate-designs', 'certificate-designs', false, 5242880, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do nothing;
create policy stdp_certificate_designs_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'certificate-designs' and coalesce(private.has_permission('certification.manage', null), false));
create policy stdp_certificate_designs_select on storage.objects for select to authenticated
  using (bucket_id = 'certificate-designs');

create or replace function public.save_certificate_design(
  p_id uuid, p_name text, p_description text, p_image_path text, p_width integer, p_height integer, p_layout jsonb)
returns public.certificate_designs
language plpgsql security definer set search_path = '' as $$
declare v_row public.certificate_designs; v_old public.certificate_designs;
begin
  if auth.uid() is null or not private.current_account_active() then raise exception 'Authentication required' using errcode = '42501'; end if;
  if not coalesce(private.has_permission('certification.manage', null), false) then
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
  if auth.uid() is null or not coalesce(private.has_permission('certification.manage', null), false) then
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
  if auth.uid() is null or not coalesce(private.has_permission('certification.manage', null), false) then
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
  if auth.uid() is null or not coalesce(private.has_permission('certification.manage', null), false) then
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
          or coalesce(private.has_permission('certification.manage', null), false)) then
    raise exception 'Not available' using errcode = '42501';
  end if;
  select d.* into v_row from public.certificate_designs d
    left join public.programmes p on p.certificate_design_id = d.id and p.id = p_programme_id
   where d.status = 'active' and (p.id is not null or d.is_default)
   order by (p.id is not null) desc limit 1;
  return v_row;
end;
$$;

do $$
declare f text;
begin
  foreach f in array array['public.save_certificate_design(uuid, text, text, text, integer, integer, jsonb)',
    'public.set_default_certificate_design(uuid)', 'public.retire_certificate_design(uuid)',
    'public.set_programme_certificate_design(uuid, uuid)', 'public.certificate_design_for_programme(uuid)'] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
