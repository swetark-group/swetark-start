-- Delete a course together with everything tied to it. Requested by the Project Authority on 19 Dec 2026
-- (replaces the "refuse when students depend on it" rule of 20270138 / 20270139).
-- Super Administrator only. Deleting a course ERASES: its enrolments, issued certificates (and their skills), assessment results,
-- exam attempts and answers, progress and progress snapshots, milestones and achievements, sessions with their bookings, reminders and
-- waitlist, faculty allocations, chapters, question banks, mock tests, assessments, fees, skills, pathway steps, partnership links,
-- nominations, policies, KPI targets and the UPI price.
-- KEPT on purpose (tax and accounting records, audit history):
--   * every audit_events row (the audit trail records each deleted row with its old data);
--   * issued, part-paid, paid and void invoices, with their lines, payments and credit notes: they only lose the link to the deleted
--     enrolment. Draft invoices (never issued, no number) are deleted;
--   * UPI payment orders and GST invoices: they lose the link to the course (the course name stays on the order). Orders still waiting
--     for payment become expired; orders waiting for review are rejected with the reason "The course was deleted".
-- The browser shows exactly how many records will go (programme_delete_impact) and asks for the course code before it calls the delete.

alter table public.upi_trial_orders alter column programme_id drop not null;

-- how many records a delete would remove or keep
create or replace function public.programme_delete_impact(p_programme uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare r jsonb;
begin
  if not coalesce(private.has_permission('platform.administer', null), false) then
    raise exception 'Only a Super Administrator can delete courses' using errcode = '42501';
  end if;
  if not exists (select 1 from public.programmes where id = p_programme) then raise exception 'Course not found' using errcode = 'P0002'; end if;
  select jsonb_build_object(
    'enrolments',           (select count(*) from public.enrolments where programme_id = p_programme),
    'certificates',         (select count(*) from public.certificates where programme_id = p_programme),
    'assessment_results',   (select count(*) from public.assessment_results x join public.assessments a on a.id = x.assessment_id where a.programme_id = p_programme),
    'exam_attempts',        (select count(*) from public.exam_attempts x join public.assessments a on a.id = x.assessment_id where a.programme_id = p_programme),
    'sessions',             (select count(*) from public.course_sessions s join public.courses c on c.id = s.course_id where c.programme_id = p_programme),
    'chapters',             (select count(*) from public.exam_chapters where programme_id = p_programme),
    'questions',            (select count(*) from public.assessment_questions q
                              where q.assessment_id in (select id from public.assessments where programme_id = p_programme)
                                 or q.chapter_id in (select id from public.exam_chapters where programme_id = p_programme)),
    'mock_tests',           (select count(*) from public.mock_tests where programme_id = p_programme),
    'modules',              (select count(*) from public.courses where programme_id = p_programme),
    'draft_invoices_deleted', (select count(*) from public.invoices i join public.enrolments e on e.id = i.enrolment_id
                               where e.programme_id = p_programme and i.status = 'draft'),
    'invoices_kept',        (select count(*) from public.invoices i join public.enrolments e on e.id = i.enrolment_id
                               where e.programme_id = p_programme and i.status <> 'draft')
  ) into r;
  if to_regclass('public.upi_trial_orders') is not null then
    r := r || jsonb_build_object('upi_orders_kept', (select count(*) from public.upi_trial_orders where programme_id = p_programme));
  end if;
  return r;
end;
$$;

create or replace function public.delete_programme(p_programme uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare v_prog public.programmes;
begin
  if auth.uid() is null or not private.current_account_active() then raise exception 'Authentication required' using errcode = '42501'; end if;
  if not coalesce(private.has_permission('platform.administer', null), false) then
    raise exception 'Only a Super Administrator can delete courses' using errcode = '42501';
  end if;
  select * into v_prog from public.programmes where id = p_programme for update;
  if v_prog.id is null then raise exception 'Course not found' using errcode = 'P0002'; end if;

  -- money first: drafts go, every other invoice is kept and just loses the link to the enrolment
  delete from public.invoice_lines
   where invoice_id in (select i.id from public.invoices i join public.enrolments e on e.id = i.enrolment_id
                         where e.programme_id = p_programme and i.status = 'draft');
  delete from public.invoices
   where status = 'draft' and enrolment_id in (select id from public.enrolments where programme_id = p_programme);
  update public.invoices set enrolment_id = null
   where enrolment_id in (select id from public.enrolments where programme_id = p_programme);

  -- UPI payments: keep the orders and GST invoices, detach them from the course
  if to_regclass('public.upi_trial_orders') is not null then
    execute $q$update public.upi_trial_orders set status = 'rejected', reject_reason = 'The course was deleted', decided_at = now()
               where programme_id = $1 and status = 'pending_review'$q$ using p_programme;
    execute $q$update public.upi_trial_orders set status = 'expired' where programme_id = $1 and status = 'awaiting_payment'$q$ using p_programme;
    execute $q$update public.upi_trial_orders set programme_id = null, enrolment_id = null where programme_id = $1$q$ using p_programme;
    execute $q$delete from public.upi_trial_prices where programme_id = $1$q$ using p_programme;
  end if;

  -- what students did
  delete from public.exam_answers
   where attempt_id in (select x.id from public.exam_attempts x join public.assessments a on a.id = x.assessment_id where a.programme_id = p_programme);
  delete from public.exam_attempt_questions
   where attempt_id in (select x.id from public.exam_attempts x join public.assessments a on a.id = x.assessment_id where a.programme_id = p_programme);
  delete from public.exam_attempts
   where assessment_id in (select id from public.assessments where programme_id = p_programme);
  delete from public.assessment_results
   where assessment_id in (select id from public.assessments where programme_id = p_programme);
  delete from public.certificate_skills
   where certificate_id in (select id from public.certificates where programme_id = p_programme);
  delete from public.certificates where programme_id = p_programme;
  delete from public.milestone_achievements
   where enrolment_id in (select id from public.enrolments where programme_id = p_programme)
      or milestone_id in (select id from public.programme_milestones where programme_id = p_programme);
  delete from public.session_bookings
   where enrolment_id in (select id from public.enrolments where programme_id = p_programme)
      or session_id in (select s.id from public.course_sessions s join public.courses c on c.id = s.course_id where c.programme_id = p_programme);
  delete from public.session_waitlist
   where enrolment_id in (select id from public.enrolments where programme_id = p_programme)
      or session_id in (select s.id from public.course_sessions s join public.courses c on c.id = s.course_id where c.programme_id = p_programme);
  delete from public.session_reminders
   where session_id in (select s.id from public.course_sessions s join public.courses c on c.id = s.course_id where c.programme_id = p_programme);
  delete from public.course_progress
   where enrolment_id in (select id from public.enrolments where programme_id = p_programme)
      or course_id in (select id from public.courses where programme_id = p_programme);
  -- progress snapshots are append-only history; lift that guard only for this delete
  alter table public.progress_snapshots disable trigger progress_snapshots_immutable;
  delete from public.progress_snapshots where programme_id = p_programme;
  alter table public.progress_snapshots enable trigger progress_snapshots_immutable;
  delete from public.remedial_plans where chapter_id in (select id from public.exam_chapters where programme_id = p_programme);
  delete from public.enrolments where programme_id = p_programme;

  -- the course itself
  delete from public.mock_test_questions where mock_id in (select id from public.mock_tests where programme_id = p_programme);
  delete from public.mock_tests where programme_id = p_programme;
  delete from public.assessment_options
   where question_id in (select q.id from public.assessment_questions q
                          where q.assessment_id in (select id from public.assessments where programme_id = p_programme)
                             or q.chapter_id in (select id from public.exam_chapters where programme_id = p_programme));
  delete from public.assessment_questions
   where assessment_id in (select id from public.assessments where programme_id = p_programme)
      or chapter_id in (select id from public.exam_chapters where programme_id = p_programme);
  delete from public.exam_chapters where programme_id = p_programme;
  delete from public.programme_milestones where programme_id = p_programme or course_id in (select id from public.courses where programme_id = p_programme);
  delete from public.assessments where programme_id = p_programme;
  delete from public.course_sessions where course_id in (select id from public.courses where programme_id = p_programme);
  delete from public.faculty_allocations where course_id in (select id from public.courses where programme_id = p_programme);
  delete from public.kpi_targets where programme_id = p_programme;
  delete from public.partner_nominations where programme_id = p_programme;
  delete from public.partnership_programmes where programme_id = p_programme;
  delete from public.pathway_steps where programme_id = p_programme;
  delete from public.progress_policies where programme_id = p_programme;
  delete from public.programme_fees where programme_id = p_programme;
  delete from public.programme_skills where programme_id = p_programme;
  delete from public.courses where programme_id = p_programme;
  delete from public.programmes where id = p_programme;
exception when foreign_key_violation then
  raise exception 'The course could not be deleted because some other record still points to it. Nothing was deleted. Details: %', sqlerrm
    using errcode = '23514';
end;
$$;

revoke execute on function public.delete_programme(uuid), public.programme_delete_impact(uuid) from public, anon;
grant execute on function public.delete_programme(uuid), public.programme_delete_impact(uuid) to authenticated;
