-- Phase 34 — proposed design PD-07.4 (NOT an approved numbered decision)
--   M07 partner report: per programme, how many of the partner's OWN nominees are nominated, accepted, declined or withdrawn,
--   how many are enrolled, have completed, and hold an issued certificate. Counts only, for the partner's own nominations;
--   it adds nothing the partner could not already see person by person (PD-07.3).
create or replace function public.partner_report()
returns table (programme_id uuid, programme_name text, nominated integer, accepted integer, declined integer, withdrawn integer,
               enrolled integer, completed integer, certified integer)
language sql stable security definer set search_path = '' as $$
  with mine as (
    select n.*, (select e.status::text from public.enrolments e where e.participant_id = n.participant_id and e.programme_id = n.programme_id
                   order by e.created_at desc limit 1) as enrol_status,
           exists (select 1 from public.certificates c where c.participant_id = n.participant_id and c.programme_id = n.programme_id and c.status = 'issued') as certified
      from public.partner_nominations n
      join public.partnerships p on p.id = n.partnership_id
     where private.has_permission('partner.workspace.access', p.organisation_id)
  )
  select m.programme_id, pr.name::text,
         count(*) filter (where m.status = 'nominated')::integer,
         count(*) filter (where m.status = 'accepted')::integer,
         count(*) filter (where m.status = 'declined')::integer,
         count(*) filter (where m.status = 'withdrawn')::integer,
         count(*) filter (where m.enrol_status in ('active', 'completed'))::integer,
         count(*) filter (where m.enrol_status = 'completed')::integer,
         count(*) filter (where m.certified)::integer
    from mine m join public.programmes pr on pr.id = m.programme_id
   group by m.programme_id, pr.name
   order by pr.name;
$$;
revoke execute on function public.partner_report() from public, anon;
grant execute on function public.partner_report() to authenticated;
