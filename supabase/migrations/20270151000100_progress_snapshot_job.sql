-- Phase 80 — proposed design PD-10.7 (automatic daily progress snapshots, a background job).
-- Requested by the Project Authority on 23 Dec 2026 ("yes" to the follow-up of the finish-date estimate).
--   * The daily job (switch "progress_snapshots", starts OFF) saves one progress snapshot per active or completed enrolment
--     per day, exactly as the administrator's "take snapshot" button does. A day already saved is left alone, so running it
--     twice (or after a manual snapshot) adds nothing. A day missed while the job is off is not made up later.
--   * Nothing is estimated here; the snapshot is the recorded percentage on that day.

alter table public.background_jobs drop constraint background_jobs_job_key_check;
alter table public.background_jobs add constraint background_jobs_job_key_check
  check (job_key in ('student_id_card_cleanup', 'student_status_expiry_notice', 'scheduled_exports', 'session_reminders', 'subscription_invoices', 'progress_snapshots'));
insert into public.background_jobs (job_key, description) values
  ('progress_snapshots', 'Each day, save one progress snapshot per active or completed enrolment, so trends and estimated finish dates fill in by themselves.');

-- the daily job (service role only)
create or replace function public.progress_snapshots_run_due()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare v_n integer;
begin
  insert into public.progress_snapshots (enrolment_id, programme_id, participant_id, organisation_id, percent)
  select e.id, e.programme_id, e.participant_id, e.organisation_id, p.percent
    from public.enrolments e, lateral private.progress_row(e.id) p
   where e.status in ('active', 'completed')
  on conflict (enrolment_id, taken_on) do nothing;
  get diagnostics v_n = row_count;
  return jsonb_build_object('made', v_n);
end;
$$;
revoke execute on function public.progress_snapshots_run_due() from public, anon, authenticated;
grant execute on function public.progress_snapshots_run_due() to service_role;
