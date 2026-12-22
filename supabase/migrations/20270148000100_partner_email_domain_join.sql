-- Partner students who join through their university e-mail domain (proposed design PD-07.6, the Project Authority's request in chat
-- of 22 Dec 2026: "if someone is joining through the domain then university students will get free courses"; NOT an approved numbered decision).
--   * An administrator who manages partnerships lists the e-mail domains of a partnership (for example gujaratuniversity.ac.in).
--   * A signed-in person whose VERIFIED e-mail address ends in one of those domains becomes an approved partner student of that partnership
--     at once, with no administrator approval, and gets the partnership's courses free (the same rule as before: private.course_free_reason).
--   * Safeguards: the e-mail must be confirmed; the partnership must be active and inside its term; public mail services (gmail.com and
--     similar) cannot be used as a domain; a person an administrator has declined or ended is never joined again automatically;
--     the end date follows the partnership end date (migration 20270147); every automatic join is audited and marked joined_via = 'domain'.
--   * Joining with a code still needs an administrator's approval, exactly as before.

alter table public.partnerships
  add column student_email_domains text[] not null default '{}'
  check (cardinality(student_email_domains) <= 20);

alter table public.partnership_students
  add column joined_via text not null default 'code' check (joined_via in ('code', 'domain'));

-- ---- an administrator sets the domains of a partnership
create or replace function public.set_partnership_domains(p_partnership uuid, p_domains text[])
returns text[] language plpgsql security definer set search_path = '' as $$
declare
  v_clean text[] := '{}';
  v_raw text;
  v_d text;
  v_blocked constant text[] := array[
    'gmail.com', 'googlemail.com', 'yahoo.com', 'yahoo.in', 'yahoo.co.in', 'ymail.com', 'outlook.com', 'hotmail.com', 'live.com', 'msn.com',
    'icloud.com', 'me.com', 'aol.com', 'proton.me', 'protonmail.com', 'rediffmail.com', 'zoho.com', 'gmx.com', 'mail.com'];
begin
  if not coalesce(private.has_permission('partnerships.manage', null), false) then
    raise exception 'Not authorised to manage partnerships' using errcode = '42501';
  end if;
  foreach v_raw in array coalesce(p_domains, '{}') loop
    v_d := lower(btrim(v_raw));
    v_d := regexp_replace(v_d, '^@+', '');
    if v_d = '' then continue; end if;
    if v_d !~ '^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$' or char_length(v_d) > 100 then
      raise exception '% is not a valid e-mail domain. Write it like university.ac.in, without @', left(v_raw, 60) using errcode = '22023';
    end if;
    if v_d = any (v_blocked) then
      raise exception '% is a public mail service. Only the university''s own domain can be used', v_d using errcode = '22023';
    end if;
    if not (v_d = any (v_clean)) then v_clean := v_clean || v_d; end if;
  end loop;
  if cardinality(v_clean) > 20 then
    raise exception 'At most 20 domains per partnership' using errcode = '22023';
  end if;
  update public.partnerships set student_email_domains = v_clean where id = p_partnership;
  if not found then raise exception 'Partnership not found' using errcode = 'P0002'; end if;
  return v_clean;
end;
$$;

-- ---- the signed-in person claims partner membership through the verified e-mail domain. Returns how many partners were newly joined.
create or replace function public.claim_partner_domain()
returns integer language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_confirmed timestamptz;
  v_domain text;
  v_org uuid;
  v_p public.partnerships;
  v_id uuid;
  v_n integer := 0;
  v_partner text;
begin
  if v_uid is null or not private.current_account_active() then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  select lower(btrim(u.email)), u.email_confirmed_at into v_email, v_confirmed from auth.users u where u.id = v_uid;
  if v_email is null or v_confirmed is null then return 0; end if;
  v_domain := substring(v_email from '@([^@]+)$');
  if v_domain is null or v_domain = '' then return 0; end if;
  v_org := private.passport_organisation(v_uid);
  if v_org is null then return 0; end if;

  for v_p in
    select * from public.partnerships
     where status = 'active'
       and (starts_on is null or starts_on <= current_date)
       and (ends_on is null or ends_on >= current_date)
       and v_domain = any (student_email_domains)
     order by created_at
  loop
    -- already approved, or an administrator declined or ended this person: nothing to do
    if exists (select 1 from public.partnership_students
                where partnership_id = v_p.id and user_id = v_uid and status in ('approved', 'rejected', 'ended')) then
      continue;
    end if;
    v_id := null;
    update public.partnership_students
       set status = 'approved', valid_until = v_p.ends_on, joined_via = 'domain', decided_at = now(),
           decision_note = 'Approved automatically: the verified e-mail domain belongs to this partner'
     where partnership_id = v_p.id and user_id = v_uid and status = 'pending'
     returning id into v_id;
    if v_id is null then
      begin
        insert into public.partnership_students
          (partnership_id, user_id, organisation_id, status, valid_until, joined_via, decided_at, decision_note, created_by)
        values (v_p.id, v_uid, v_org, 'approved', v_p.ends_on, 'domain', now(),
                'Approved automatically: the verified e-mail domain belongs to this partner', v_uid)
        returning id into v_id;
      exception when unique_violation then
        continue;
      end;
    end if;
    v_n := v_n + 1;
    select o.name into v_partner from public.organisations o where o.id = v_p.organisation_id;
    perform private.notify(v_uid, 'partner_student.approved', 'You are a partner student: ' || coalesce(v_partner, 'partner'),
      'Your university e-mail was recognised. The courses of this partnership are now free for you.', '/participant/learning');
  end loop;
  return v_n;
end;
$$;

-- ---- the list shows how each student joined (the function result changes, so it is replaced)
drop function public.partnership_students_list(uuid);
create function public.partnership_students_list(p_partnership uuid)
returns table (id uuid, student_name text, student_email text, status text, valid_until date, decision_note text, created_at timestamptz,
               joined_via text)
language sql stable security definer set search_path = '' as $$
  select s.id, pr.full_name::text,
         case when coalesce(private.has_permission('learning.enrolments.manage', s.organisation_id), false) then pr.email::text end,
         s.status, s.valid_until,
         case when coalesce(private.has_permission('learning.enrolments.manage', s.organisation_id), false) then s.decision_note end,
         s.created_at, s.joined_via
    from public.partnership_students s
    join public.partnerships p on p.id = s.partnership_id
    join public.profiles pr on pr.id = s.user_id
   where s.partnership_id = p_partnership
     and (coalesce(private.has_permission('learning.enrolments.manage', s.organisation_id), false)
          or coalesce(private.has_permission('partner.workspace.access', p.organisation_id), false))
   order by s.created_at desc;
$$;

-- ---- grants (a new signature or function needs its own)
do $$
declare f text;
begin
  foreach f in array array['public.set_partnership_domains(uuid, text[])', 'public.claim_partner_domain()',
    'public.partnership_students_list(uuid)'] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
