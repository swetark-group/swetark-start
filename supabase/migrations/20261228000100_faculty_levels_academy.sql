-- M06 faculty levels and the Faculty Academy — proposed design PD-06.2 (the Project Authority chose "use my proposal").
-- Trainer and Master Trainer levels need a valid certificate in a programme flagged as a Faculty Academy
-- (Train-the-Trainer) programme. Level changes are recorded with who, when and why. No self-promotion.
alter table public.programmes add column is_faculty_academy boolean not null default false;

create table public.faculty_tier_history (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.faculty_profiles (user_id) on delete restrict,
  from_tier   public.faculty_tier,
  to_tier     public.faculty_tier not null,
  reason      text,
  changed_by  uuid references auth.users (id) on delete set null,
  changed_at  timestamptz not null default now()
);
create index faculty_tier_history_user_idx on public.faculty_tier_history (user_id);
create index faculty_tier_history_changed_by_idx on public.faculty_tier_history (changed_by);
alter table public.faculty_tier_history enable row level security;
revoke all on public.faculty_tier_history from anon, authenticated;
grant select on public.faculty_tier_history to authenticated;
create policy faculty_tier_history_select on public.faculty_tier_history for select to authenticated
  using (user_id = (select auth.uid()) or private.has_permission('faculty.manage', null));

create or replace function private.has_academy_certificate(p_user uuid)
returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.certificates c join public.programmes p on p.id = c.programme_id
    where c.participant_id = p_user and p.is_faculty_academy and c.status = 'issued'
      and (c.valid_until is null or c.valid_until >= current_date));
$$;
revoke execute on function private.has_academy_certificate(uuid) from public, anon;

-- Guard: an active Trainer or Master Trainer must hold a valid Academy certificate.
create or replace function private.faculty_tier_guard() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status = 'active' and new.tier in ('trainer', 'master_trainer')
     and (tg_op = 'INSERT' or new.tier is distinct from old.tier or old.status is distinct from 'active')
     and not private.has_academy_certificate(new.user_id) then
    raise exception 'A valid Faculty Academy (Train-the-Trainer) certificate is required for this level' using errcode = '23514';
  end if;
  return new;
end;
$$;
create trigger faculty_profiles_tier_guard before insert or update on public.faculty_profiles
  for each row execute function private.faculty_tier_guard();

create or replace function private.faculty_tier_record() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.tier is distinct from old.tier or (new.status = 'active' and old.status is distinct from 'active') then
    insert into public.faculty_tier_history (user_id, from_tier, to_tier, reason, changed_by)
    values (new.user_id, case when tg_op = 'UPDATE' then old.tier end, new.tier, new.decision_reason, auth.uid());
  end if;
  return new;
end;
$$;
create trigger faculty_profiles_tier_record after insert or update on public.faculty_profiles
  for each row execute function private.faculty_tier_record();

create or replace function public.set_faculty_academy(p_programme_id uuid, p_flag boolean)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_permission('faculty.manage', null) then
    raise exception 'Not authorised to manage faculty' using errcode = '42501';
  end if;
  update public.programmes set is_faculty_academy = coalesce(p_flag, false) where id = p_programme_id;
  if not found then raise exception 'Programme not found' using errcode = 'P0002'; end if;
end;
$$;

create or replace function public.set_faculty_tier(p_user_id uuid, p_tier public.faculty_tier, p_reason text)
returns public.faculty_profiles
language plpgsql security definer set search_path = '' as $$
declare v_row public.faculty_profiles;
begin
  if not private.has_permission('faculty.manage', null) then
    raise exception 'Not authorised to manage faculty' using errcode = '42501';
  end if;
  if p_user_id = auth.uid() then
    raise exception 'You cannot change your own faculty level' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'A reason of at least 5 characters is required' using errcode = '22023';
  end if;
  select * into v_row from public.faculty_profiles where user_id = p_user_id for update;
  if v_row.user_id is null then raise exception 'Faculty profile not found' using errcode = 'P0002'; end if;
  if v_row.status <> 'active' then
    raise exception 'Only active faculty can change level' using errcode = '23514';
  end if;
  if v_row.tier = p_tier then
    raise exception 'Already at that level' using errcode = '23514';
  end if;
  update public.faculty_profiles set tier = p_tier, decision_reason = btrim(p_reason), decided_by = auth.uid(), decided_at = now()
   where user_id = p_user_id returning * into v_row;
  perform private.notify(p_user_id, 'faculty.level', 'Your faculty level is now ' || p_tier::text, btrim(p_reason), '/participant/faculty');
  return v_row;
end;
$$;

revoke execute on function public.set_faculty_academy(uuid, boolean), public.set_faculty_tier(uuid, public.faculty_tier, text) from public, anon;
grant execute on function public.set_faculty_academy(uuid, boolean), public.set_faculty_tier(uuid, public.faculty_tier, text) to authenticated;
