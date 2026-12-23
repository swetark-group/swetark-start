-- Phase 79: learning-progress forecasting (M10) — proposed design PD-10.6 (the Project Authority asked for forecasting in chat on
-- 23 Dec 2026; NOT an approved numbered decision).
-- The estimate itself is worked out on screen from recorded progress snapshots and is always labelled an ESTIMATE; nothing
-- estimated is stored. The database only supplies the recorded points: one row per learner per snapshot day, for one programme,
-- visible only to people who may manage enrolments in the learner's organisation (the same rule as programme_trend).
create or replace function public.programme_progress_history(p_programme_id uuid)
returns table (participant_id uuid, taken_on date, percent smallint)
language sql stable security definer set search_path = '' as $$
  select s.participant_id, s.taken_on, s.percent
    from public.progress_snapshots s
   where s.programme_id = p_programme_id
     and coalesce(private.has_permission('learning.enrolments.manage', s.organisation_id), false)
   order by s.participant_id, s.taken_on;
$$;
revoke execute on function public.programme_progress_history(uuid) from public, anon;
grant execute on function public.programme_progress_history(uuid) to authenticated;
