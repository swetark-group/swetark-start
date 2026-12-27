-- The employment-availability card was removed from My passport (Project Authority, 26 Dec 2026), so nobody can state
-- or reconfirm availability any more. Following the Project Authority's approval (27 Dec 2026):
--   1. employers see consented candidates who have no availability record (consent is still required);
--   2. the reminder asking people to reconfirm their availability is no longer produced;
--   3. the management overview no longer counts people who have not reconfirmed.
-- No data is removed: availability records, their history and past reminders are kept.

create or replace function public.talent_candidates(p_opportunity_id uuid)
returns table (
  participant_id uuid, full_name text, availability text, availability_stale boolean,
  skills_required integer, skills_met integer, skills_verified integer, match_percent integer
)
language plpgsql stable security definer set search_path = '' as $$
declare v_o public.opportunities;
begin
  select * into v_o from public.opportunities where id = p_opportunity_id;
  if v_o.id is null or not private.has_permission('talent.search', v_o.organisation_id) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  return query
  with req as (
    select s.skill_id, s.required_level from public.opportunity_skills s
    where s.opportunity_id = p_opportunity_id and s.status = 'active'
  ), cand as (
    select c.participant_id as pid from public.talent_consents c
    where c.employer_org_id = v_o.organisation_id and c.status = 'active'
  ), lvl as (
    select cand.pid, r.skill_id, r.required_level,
      coalesce((select max(s.claimed_level) from public.passport_skills_classified s
                 where s.owner_id = cand.pid and s.skill_id = r.skill_id and s.status = 'current'), 0) as claimed,
      coalesce((select k.level from private.valid_certified_skills(cand.pid) k where k.skill_id = r.skill_id), 0) as certified,
      exists (select 1 from public.passport_skills_classified s
               where s.owner_id = cand.pid and s.skill_id = r.skill_id and s.status = 'current'
                 and s.provenance in ('externally_verified', 'swetark_certified')) as ext_verified
    from cand cross join req r
  ), agg as (
    select l.pid,
      count(*)::integer as n_req,
      (count(*) filter (where greatest(l.claimed, l.certified) >= l.required_level))::integer as n_met,
      (count(*) filter (where l.certified >= l.required_level or (l.ext_verified and l.claimed >= l.required_level)))::integer as n_ver
    from lvl l group by l.pid
  )
  select p.id, p.full_name::text, a.status::text, coalesce(a.is_stale, false),
         (select count(*)::integer from req),
         coalesce(g.n_met, 0), coalesce(g.n_ver, 0),
         case when (select count(*) from req) = 0 then 0 else round(100.0 * coalesce(g.n_met, 0) / (select count(*) from req))::integer end
  from cand
  join public.profiles p on p.id = cand.pid and p.account_status = 'active'
  left join public.participant_availability_status a on a.owner_id = p.id
  left join agg g on g.pid = cand.pid
  -- Someone who once said they are unavailable stays hidden; having no record is not a "no".
  where a.status is distinct from 'unavailable'
  order by 8 desc, 7 desc, p.full_name;
end;
$$;

create or replace function private.reminder_candidates()
returns table (kind text, subject_id uuid, user_id uuid, title text, link text)
language sql stable security definer set search_path = '' as $$
  with c as (
    select 'invoice_overdue'::text as kind, i.id as subject_id, i.participant_id as user_id,
           'Invoice ' || i.invoice_number || ' is overdue' as title, '/participant/invoices'::text as link
    from public.invoices i
    where i.participant_id is not null and i.status in ('issued', 'part_paid') and i.due_on < current_date
    union all
    select 'certificate_expiring', c.id, c.participant_id, 'Your certificate ' || c.certificate_number || ' expires on ' || c.valid_until::text, '/participant/certification'
    from public.certificates c
    where c.status = 'issued' and c.valid_until is not null and c.valid_until between current_date and current_date + 30
    union all
    select 'enrolment_pending', e.id, m.user_id, 'An enrolment request has been waiting more than 3 days', '/admin/enrolments'
    from public.enrolments e
    join lateral (select distinct om.user_id
                  from public.organisation_memberships om
                  join public.membership_roles mr on mr.membership_id = om.id and mr.status = 'active'
                  join public.role_permissions rp on rp.role_id = mr.role_id
                  join public.permissions p on p.id = rp.permission_id and p.code = 'learning.enrolments.manage'
                  where om.status = 'active' and om.organisation_id = e.organisation_id) m on true
    where e.status = 'requested' and e.requested_at < now() - interval '3 days'
    union all
    select 'learning_stalled', e.id, e.participant_id, 'No learning progress has been recorded for 14 days', '/participant/learning'
    from public.enrolments e
    where e.status = 'active' and private.last_progress_activity(e.id) < now() - interval '14 days'
  )
  select c.* from c
  where not exists (select 1 from public.reminder_log l where l.kind = c.kind and l.subject_id = c.subject_id and l.user_id = c.user_id and l.sent_at > now() - interval '7 days');
$$;

create or replace function public.management_overview()
returns table (section text, metric text, value numeric, unit text)
language plpgsql stable security definer set search_path = '' as $$
declare v_orgs uuid[]; v_fin uuid[];
begin
  select coalesce(array_agg(o.id), '{}') into v_orgs from public.organisations o where private.has_permission('management.read', o.id);
  if cardinality(v_orgs) = 0 then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  select coalesce(array_agg(x), '{}') into v_fin from unnest(v_orgs) x where private.has_permission('commercial.read', x);

  return query
  select 'People'::text, 'Active members', count(*)::numeric, 'people' from public.organisation_memberships m where m.status = 'active' and m.organisation_id = any(v_orgs)
  union all select 'People', 'Active faculty', count(*)::numeric, 'people' from public.faculty_profiles f where f.status = 'active' and f.organisation_id = any(v_orgs)
  union all select 'Learning', 'Enrolment requests waiting', count(*)::numeric, 'enrolments' from public.enrolments e where e.status = 'requested' and e.organisation_id = any(v_orgs)
  union all select 'Learning', 'Active enrolments', count(*)::numeric, 'enrolments' from public.enrolments e where e.status = 'active' and e.organisation_id = any(v_orgs)
  union all select 'Learning', 'Completed enrolments', count(*)::numeric, 'enrolments' from public.enrolments e where e.status = 'completed' and e.organisation_id = any(v_orgs)
  union all select 'Assessment', 'Current results recorded', count(*)::numeric, 'results' from public.assessment_results r where r.is_current and r.organisation_id = any(v_orgs)
  union all select 'Assessment', 'Current results passed', count(*)::numeric, 'results' from public.assessment_results r where r.is_current and r.outcome = 'pass' and r.organisation_id = any(v_orgs)
  union all select 'Certification', 'Valid certificates', count(*)::numeric, 'certificates' from public.certificates c
     where c.status = 'issued' and (c.valid_until is null or c.valid_until >= current_date) and c.organisation_id = any(v_orgs)
  union all select 'Certification', 'Revoked certificates', count(*)::numeric, 'certificates' from public.certificates c where c.status = 'revoked' and c.organisation_id = any(v_orgs)
  union all select 'Passport', 'Skills claimed (current)', count(*)::numeric, 'skills' from public.passport_skills s where s.status = 'current' and s.organisation_id = any(v_orgs)
  union all select 'Passport', 'Skills externally verified or certified', count(*)::numeric, 'skills' from public.passport_skills_classified s
     where s.status = 'current' and s.provenance <> 'self_declared' and s.organisation_id = any(v_orgs)
  union all select 'Employment', 'Open opportunities', count(*)::numeric, 'opportunities' from public.opportunities o where o.status = 'open' and o.organisation_id = any(v_orgs)
  union all select 'Employment', 'Applications', count(*)::numeric, 'applications' from public.applications a where a.organisation_id = any(v_orgs)
  union all select 'Employment', 'Placements', count(*)::numeric, 'applications' from public.applications a where a.status = 'placed' and a.organisation_id = any(v_orgs)
  union all select 'Finance (' || i.currency || ')', 'Outstanding', coalesce(sum(private.invoice_outstanding(i.id)), 0), i.currency
     from public.invoices i where i.status in ('issued', 'part_paid') and i.organisation_id = any(v_fin) group by i.currency
  union all select 'Finance (' || i.currency || ')', 'Overdue invoices', count(*)::numeric, 'invoices'
     from public.invoices i where i.status in ('issued', 'part_paid') and i.due_on < current_date and i.organisation_id = any(v_fin) group by i.currency;
end;
$$;
