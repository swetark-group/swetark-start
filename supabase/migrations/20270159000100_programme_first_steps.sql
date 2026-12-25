-- "First steps" in My competency gaps (proposed design PD-04.5, the Project Authority's request of 25 Dec 2026).
-- programme_suggestions lists only programmes that reach the level a role needs. This adds the programmes that teach a
-- missing skill at a lower level (but above what the person already has). The gap stays open; nothing else changes.
create or replace function public.programme_first_steps(p_framework_id uuid)
returns table (programme_id uuid, programme_name text, skill_names text[])
language sql stable security definer set search_path = '' as $$
  select p.id, p.name, array_agg(g.skill_name order by g.skill_name)
  from public.my_competency_gaps(p_framework_id) g
  join public.programme_skills ps on ps.skill_id = g.skill_id and ps.status = 'active'
    and ps.level < g.required_level and ps.level > coalesce(g.claimed_level, 0)
  join public.programmes p on p.id = ps.programme_id and p.status = 'published'
  where g.gap_status in ('missing', 'below')
  group by p.id, p.name
  order by count(*) desc, p.name;
$$;
revoke execute on function public.programme_first_steps(uuid) from public, anon;
grant execute on function public.programme_first_steps(uuid) to authenticated;
