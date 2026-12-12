-- =============================================================================
-- STDP Migration 0021 — Management intelligence (M15), Phase 12
-- PROPOSED DESIGN PD-15.x (Project Authority instruction of 12 Dec 2026).
--   PD-15.1 the overview is COUNTS OF RECORDED DATA for the organisations the caller may see - no samples,
--           no estimates, no trends invented; an empty system shows zeros
--   PD-15.2 money figures appear only for callers who can also read commercial data, per currency, unconverted
--   NOT built: KPI master, scorecards, targets, historical trend analytics, exports.
-- =============================================================================
insert into public.permissions (code, module_code, name, description, is_privileged) values
  ('management.read', 'M15', 'View management overview', 'View counts of recorded data for the organisations you manage.', false);
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id from (values
  ('super_admin','management.read'), ('group_admin','management.read'), ('management_executive','management.read'), ('organisation_admin','management.read')
) as m(role_code, permission_code)
join public.roles r on r.code = m.role_code join public.permissions p on p.code = m.permission_code;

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
  union all select 'Passport', 'Availability not recently reconfirmed', count(*)::numeric, 'people' from public.participant_availability_status a
     where a.is_stale and a.status <> 'unavailable' and a.organisation_id = any(v_orgs)
  union all select 'Employment', 'Open opportunities', count(*)::numeric, 'opportunities' from public.opportunities o where o.status = 'open' and o.organisation_id = any(v_orgs)
  union all select 'Employment', 'Applications', count(*)::numeric, 'applications' from public.applications a where a.organisation_id = any(v_orgs)
  union all select 'Employment', 'Placements', count(*)::numeric, 'applications' from public.applications a where a.status = 'placed' and a.organisation_id = any(v_orgs)
  union all select 'Finance (' || i.currency || ')', 'Outstanding', coalesce(sum(i.total_amount - coalesce((select sum(p.amount) from public.payments p where p.invoice_id = i.id and p.reversed_at is null), 0)), 0), i.currency
     from public.invoices i where i.status in ('issued', 'part_paid') and i.organisation_id = any(v_fin) group by i.currency
  union all select 'Finance (' || i.currency || ')', 'Overdue invoices', count(*)::numeric, 'invoices'
     from public.invoices i where i.status in ('issued', 'part_paid') and i.due_on < current_date and i.organisation_id = any(v_fin) group by i.currency;
end;
$$;
revoke execute on function public.management_overview() from public, anon;
grant execute on function public.management_overview() to authenticated;
