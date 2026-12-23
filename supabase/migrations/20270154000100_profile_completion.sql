-- Phase 83 — proposed design PD-02.9 (complete profile before enrolling; replaces profile approval PD-13.9).
-- Requested by the Project Authority on 23 Dec 2026:
--   * Mandatory profile: photo, full name, country, city, mobile number and e-mail. Education is optional (several allowed,
--     kept in the Skill Passport as education entries).
--   * Everyone who can enrol sees a pop-up first and cannot enrol, nor start a UPI payment, until the profile is complete.
--     The check is made by the database; the pop-up is only the way to fill it in.
--   * Administrator approval of profiles is removed: the page, the menu item and the "waiting for approval" notifications go.
--     Nothing is dropped. The old approval columns and the review functions stay in place for history, but nobody can call
--     the review functions any more.

alter table public.profiles
  add column city text check (city is null or char_length(btrim(city)) between 2 and 100);

-- Which mandatory fields a person still has to give (empty array = complete). Photo is the stored file name.
create or replace function private.profile_missing(p_user uuid)
returns text[] language sql stable security definer set search_path = '' as $$
  select coalesce(array_remove(array[
    case when p.avatar_path is null or btrim(p.avatar_path) = '' then 'photo' end,
    case when p.full_name is null or char_length(btrim(p.full_name)) < 2 then 'full_name' end,
    case when p.country_code is null then 'country' end,
    case when p.city is null or char_length(btrim(p.city)) < 2 then 'city' end,
    case when p.phone is null or btrim(p.phone) = '' then 'mobile' end,
    case when p.email is null or btrim(p.email) = '' then 'email' end
  ], null), array['photo', 'full_name', 'country', 'city', 'mobile', 'email'])
  from (select 1) x left join public.profiles p on p.id = p_user;
$$;
revoke execute on function private.profile_missing(uuid) from public, anon;
grant execute on function private.profile_missing(uuid) to authenticated, service_role;

create or replace function public.my_profile_missing()
returns text[] language sql stable security definer set search_path = '' as $$
  select case when auth.uid() is null then array['photo', 'full_name', 'country', 'city', 'mobile', 'email'] else private.profile_missing(auth.uid()) end;
$$;
revoke execute on function public.my_profile_missing() from public, anon;
grant execute on function public.my_profile_missing() to authenticated;

-- Saves the mandatory details in one call. The photo must be a file the person uploaded into their own folder.
create or replace function public.complete_my_profile(
  p_full_name text, p_phone text, p_country text, p_city text, p_avatar_path text
) returns text[] language plpgsql security definer set search_path = '' as $$
declare v_country text := upper(btrim(coalesce(p_country, '')));
begin
  if auth.uid() is null or not private.current_account_active() then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_full_name, ''))) < 2 then raise exception 'Enter your full name' using errcode = '22023'; end if;
  if btrim(coalesce(p_phone, '')) !~ '^\+?[0-9 ()-]{6,24}$' then raise exception 'Enter a valid mobile number, with the country code' using errcode = '22023'; end if;
  if v_country !~ '^[A-Z]{2}$' then raise exception 'Choose your country' using errcode = '22023'; end if;
  if char_length(btrim(coalesce(p_city, ''))) < 2 then raise exception 'Enter your city' using errcode = '22023'; end if;
  if p_avatar_path is not null and (p_avatar_path not like auth.uid()::text || '/%' or char_length(p_avatar_path) > 500) then
    raise exception 'The photo must be one you uploaded' using errcode = '42501';
  end if;
  update public.profiles
     set full_name = btrim(p_full_name), phone = btrim(p_phone), country_code = v_country, city = btrim(p_city),
         avatar_path = coalesce(p_avatar_path, avatar_path)
   where id = auth.uid();
  return private.profile_missing(auth.uid());
end;
$$;
revoke execute on function public.complete_my_profile(text, text, text, text, text) from public, anon;
grant execute on function public.complete_my_profile(text, text, text, text, text) to authenticated;

-- Profile photos use the existing private bucket profile-photos, one folder per person (Phase 1 policies).

-- The enrolment and UPI order functions now ask for a complete profile instead of an approved one.
create or replace function public.request_enrolment(p_programme_id uuid)
returns public.enrolments
language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid; v_prog public.programmes; v_row public.enrolments; v_taken integer;
begin
  if auth.uid() is null or not private.current_account_active() then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  v_org := private.passport_organisation(auth.uid());
  if v_org is null or not coalesce(private.has_permission('learning.enrol', v_org), false) then
    raise exception 'You cannot enrol in programmes' using errcode = '42501';
  end if;
  if cardinality(private.profile_missing(auth.uid())) > 0 then
    raise exception 'Complete your profile before you enrol' using errcode = '42501';
  end if;
  -- Lock the programme so two people cannot take the last place at the same moment.
  select * into v_prog from public.programmes where id = p_programme_id for update;
  if v_prog.id is null or v_prog.status <> 'published' then
    raise exception 'This programme is not open for enrolment' using errcode = '23514';
  end if;
  if exists (select 1 from public.enrolments
              where programme_id = p_programme_id and participant_id = auth.uid() and status in ('requested', 'active')) then
    raise exception 'You are already enrolled in this programme' using errcode = '23505';
  end if;
  if v_prog.capacity is not null then
    select count(*) into v_taken from public.enrolments where programme_id = p_programme_id and status = 'active';
    if v_taken >= v_prog.capacity then
      raise exception 'The programme is full' using errcode = '23514';
    end if;
  end if;
  insert into public.enrolments (programme_id, participant_id, organisation_id)
  values (p_programme_id, auth.uid(), v_org) returning * into v_row;
  -- Active at once. The status change is what drafts the invoice.
  update public.enrolments
     set status = 'active', decided_at = now(), decision_reason = 'Enrolled automatically (no approval step)'
   where id = v_row.id returning * into v_row;
  return v_row;
end;
$$;

create or replace function public.upi_trial_create_order(p_programme uuid, p_state_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_org uuid; v_prog public.programmes; v_price public.upi_trial_prices; v_p public.profiles; v_set public.upi_trial_settings; v_row public.upi_trial_orders;
  v_reason text;
begin
  if auth.uid() is null or not private.current_account_active() then raise exception 'Authentication required' using errcode = '42501'; end if;
  if not public.upi_trial_enabled() then raise exception 'UPI payment is not switched on' using errcode = '55000'; end if;
  if not private.upi_trial_state_ok(p_state_code) then raise exception 'Choose your state' using errcode = '22023'; end if;
  v_org := private.passport_organisation(auth.uid());
  if v_org is null or not coalesce(private.has_permission('learning.enrol', v_org), false) then
    raise exception 'You cannot enrol in programmes' using errcode = '42501';
  end if;
  select * into v_p from public.profiles where id = auth.uid();
  if cardinality(private.profile_missing(auth.uid())) > 0 then
    raise exception 'Complete your profile before you enrol' using errcode = '42501';
  end if;
  select * into v_set from public.upi_trial_settings;
  if v_set.qr_path is null and (v_set.upi_id is null or v_set.business_name is null) then
    raise exception 'UPI payment is not set up yet' using errcode = '55000';
  end if;
  select * into v_prog from public.programmes where id = p_programme;
  select * into v_price from public.upi_trial_prices where programme_id = p_programme and active;
  if v_prog.id is null or v_prog.status <> 'published' or v_price.programme_id is null then
    raise exception 'This programme cannot be bought online' using errcode = '23514';
  end if;
  v_reason := private.course_free_reason(auth.uid(), p_programme);
  if v_reason = 'student' then
    raise exception 'This course is free for approved students. Use the Enrol button; there is nothing to pay' using errcode = '23514';
  elsif v_reason = 'partner' then
    raise exception 'This course is free for you through your university or partner. Use the Enrol button; there is nothing to pay' using errcode = '23514';
  end if;
  if exists (select 1 from public.enrolments where programme_id = p_programme and participant_id = auth.uid() and status in ('requested', 'active')) then
    raise exception 'You are already enrolled in this programme' using errcode = '23505';
  end if;
  perform private.upi_trial_expire_stale(auth.uid());
  select * into v_row from public.upi_trial_orders
   where student_id = auth.uid() and programme_id = p_programme and status in ('awaiting_payment', 'pending_review');
  if v_row.id is null then
    begin
      insert into public.upi_trial_orders (student_id, student_name, student_email, state_code, programme_id, programme_name, amount_paise, tax_percent)
      values (auth.uid(), v_p.full_name, v_p.email, p_state_code, p_programme, v_prog.name, v_price.price_paise, v_price.tax_percent) returning * into v_row;
    exception when unique_violation then
      select * into v_row from public.upi_trial_orders
       where student_id = auth.uid() and programme_id = p_programme and status in ('awaiting_payment', 'pending_review');
    end;
  end if;
  return private.upi_trial_order_json(v_row, true);
end;
$$;

-- Administrator approval of profiles is retired: nobody can call the review functions, and no more "waiting" notices.
revoke execute on function public.review_profile(uuid, boolean, text) from authenticated;
revoke execute on function public.list_profile_approvals(text) from authenticated;
drop trigger if exists membership_roles_notify_pending_profile on public.membership_roles;

-- The student data download shows the new profile fields (city, photo, education, complete) instead of region and approval.
create or replace function public.export_student_data(p_organisation_id uuid, p_format text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_orgs uuid[];
  v_students jsonb;
  v_enrolments jsonb;
  v_results jsonb;
  v_certificates jsonb;
begin
  if auth.uid() is null or not coalesce(private.current_account_active(), false) or not coalesce(private.mfa_satisfied(), false) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  if p_format not in ('xlsx', 'csv') then raise exception 'Unknown format' using errcode = '22023'; end if;

  select coalesce(array_agg(o.id), '{}') into v_orgs
    from public.organisations o
   where (p_organisation_id is null or o.id = p_organisation_id)
     and coalesce(private.has_permission('students.export', o.id), false);
  if cardinality(v_orgs) = 0 then raise exception 'Not authorised' using errcode = '42501'; end if;

  drop table if exists pg_temp.exp_people;
  create temporary table pg_temp.exp_people on commit drop as
    select m.user_id, m.organisation_id,
           bool_or(r.code = 'student' and (mr.effective_to is null or mr.effective_to > now())) as is_student,
           max(case when r.code = 'student' then mr.effective_from end) as student_from,
           max(case when r.code = 'student' then mr.effective_to end) as student_to
      from public.organisation_memberships m
      join public.membership_roles mr on mr.membership_id = m.id and mr.status = 'active'
      join public.roles r on r.id = mr.role_id and r.code in ('participant', 'student')
     where m.status = 'active' and m.organisation_id = any (v_orgs)
     group by m.user_id, m.organisation_id;

  select coalesce(jsonb_agg(row_to_json(x)::jsonb order by x.organisation, x.full_name), '[]'::jsonb) into v_students from (
    select p.stdp_id as start_id, p.full_name, p.email, p.phone, p.country_code as country, p.city,
           o.name as organisation, p.account_status::text as account_status,
           case when cardinality(private.profile_missing(p.id)) = 0 then 'Yes' else 'No' end as profile_complete,
           case when p.avatar_path is not null then 'Yes' else 'No' end as photo,
           (select string_agg(pe.title || ' - ' || coalesce(pe.issuer_name, 'institute not given') || coalesce(' (' || extract(year from pe.start_date)::text || coalesce('-' || extract(year from pe.end_date)::text, '') || ')', ''), '; ' order by pe.start_date nulls last)
              from public.passport_entries pe where pe.owner_id = p.id and pe.kind = 'education' and pe.status = 'current') as education,
           p.created_at::date as registered_on,
           case when e.is_student then 'Yes' else 'No' end as student,
           e.student_from::date as student_from, e.student_to::date as student_to,
           sr.institution, sr.course,
           (select count(*) from public.enrolments en where en.participant_id = e.user_id and en.organisation_id = e.organisation_id and en.status in ('active', 'completed')) as enrolments,
           (select count(*) from public.enrolments en where en.participant_id = e.user_id and en.organisation_id = e.organisation_id and en.status = 'completed') as completed,
           (select round(avg(pr.percent), 0) from public.enrolments en, lateral private.progress_row(en.id) pr
             where en.participant_id = e.user_id and en.organisation_id = e.organisation_id and en.status in ('active', 'completed')) as average_progress_percent,
           (select count(*) from public.session_bookings b where b.participant_id = e.user_id and b.organisation_id = e.organisation_id and b.attendance = 'present') as sessions_attended,
           (select count(*) from public.assessment_results ar where ar.participant_id = e.user_id and ar.organisation_id = e.organisation_id and ar.is_current) as results_recorded,
           (select count(*) from public.assessment_results ar where ar.participant_id = e.user_id and ar.organisation_id = e.organisation_id and ar.is_current and ar.outcome = 'pass') as results_passed,
           (select count(*) from public.certificates c where c.participant_id = e.user_id and c.organisation_id = e.organisation_id and c.status = 'issued') as certificates,
           (select string_agg(c.certificate_number, '; ' order by c.issued_at) from public.certificates c where c.participant_id = e.user_id and c.organisation_id = e.organisation_id and c.status = 'issued') as certificate_numbers
      from pg_temp.exp_people e
      join public.profiles p on p.id = e.user_id
      join public.organisations o on o.id = e.organisation_id
      left join lateral (
        select s.institution, s.course from public.student_requests s
         where s.user_id = e.user_id and s.status = 'approved' order by s.decided_at desc nulls last limit 1
      ) sr on true
  ) x;

  select coalesce(jsonb_agg(row_to_json(x)::jsonb order by x.organisation, x.full_name, x.requested_on), '[]'::jsonb) into v_enrolments from (
    select p.stdp_id as start_id, p.full_name, o.name as organisation, pg.code as programme_code, pg.name as programme,
           en.status::text as status, en.requested_at::date as requested_on, en.decided_at::date as decided_on,
           en.completed_at::date as completed_on, pr.percent as progress_percent
      from public.enrolments en
      join pg_temp.exp_people e on e.user_id = en.participant_id and e.organisation_id = en.organisation_id
      join public.profiles p on p.id = en.participant_id
      join public.organisations o on o.id = en.organisation_id
      join public.programmes pg on pg.id = en.programme_id
      left join lateral private.progress_row(en.id) pr on true
  ) x;

  select coalesce(jsonb_agg(row_to_json(x)::jsonb order by x.organisation, x.full_name, x.recorded_on), '[]'::jsonb) into v_results from (
    select p.stdp_id as start_id, p.full_name, o.name as organisation, pg.code as programme_code, pg.name as programme,
           a.title as assessment, ar.score, a.max_score, a.pass_mark, ar.outcome::text as outcome, ar.recorded_at::date as recorded_on
      from public.assessment_results ar
      join pg_temp.exp_people e on e.user_id = ar.participant_id and e.organisation_id = ar.organisation_id
      join public.profiles p on p.id = ar.participant_id
      join public.organisations o on o.id = ar.organisation_id
      join public.assessments a on a.id = ar.assessment_id
      join public.programmes pg on pg.id = a.programme_id
     where ar.is_current
  ) x;

  select coalesce(jsonb_agg(row_to_json(x)::jsonb order by x.organisation, x.full_name, x.issued_on), '[]'::jsonb) into v_certificates from (
    select p.stdp_id as start_id, p.full_name, o.name as organisation, pg.code as programme_code, pg.name as programme,
           c.certificate_number, c.status::text as status, c.issued_at::date as issued_on, c.valid_until::date as valid_until,
           c.revoked_at::date as revoked_on
      from public.certificates c
      join pg_temp.exp_people e on e.user_id = c.participant_id and e.organisation_id = c.organisation_id
      join public.profiles p on p.id = c.participant_id
      join public.organisations o on o.id = c.organisation_id
      join public.programmes pg on pg.id = c.programme_id
  ) x;

  insert into public.data_export_log (actor_id, organisation_id, kind, format, row_count)
  values (auth.uid(), p_organisation_id, 'students', p_format, jsonb_array_length(v_students));

  return jsonb_build_object('students', v_students, 'enrolments', v_enrolments, 'results', v_results, 'certificates', v_certificates);
end;
$$;
