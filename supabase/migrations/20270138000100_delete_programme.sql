-- Delete a course (programme) from Admin > Programmes. Requested by the Project Authority on 19 Dec 2026.
-- A course is deleted completely ONLY when no person's records depend on it. If anyone is enrolled (in any status), holds a
-- certificate, has exam or assessment results, a payment order, a nomination, a progress snapshot, or the course is used in a
-- schedule, pathway, partnership, milestone, policy or KPI target, the delete is refused and the person is told to Retire it instead
-- (retire hides it from students and keeps every record). Deleting removes only the course's own content: chapters and their
-- question banks, mock tests, assessments' questions, fees, skills, UPI price and the course modules.
-- Same permission as editing the catalogue (learning.manage). The audit trail records the delete of the course row.

create or replace function public.delete_programme(p_programme uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  v_prog public.programmes; t text; v_has boolean; v_block text[] := '{}';
begin
  if auth.uid() is null or not private.current_account_active() then raise exception 'Authentication required' using errcode = '42501'; end if;
  if not coalesce(private.has_permission('learning.manage', null), false) then
    raise exception 'You cannot delete courses' using errcode = '42501';
  end if;
  select * into v_prog from public.programmes where id = p_programme for update;
  if v_prog.id is null then raise exception 'Course not found' using errcode = 'P0002'; end if;

  -- records about people or other parts of the system: any of these stops the delete
  foreach t in array array['enrolments', 'certificates', 'partner_nominations', 'partnership_programmes', 'pathway_steps',
                           'progress_snapshots', 'progress_policies', 'kpi_targets', 'programme_milestones'] loop
    execute format('select exists (select 1 from public.%I where programme_id = $1)', t) into v_has using p_programme;
    if v_has then v_block := v_block || replace(t, '_', ' '); end if;
  end loop;
  if to_regclass('public.upi_trial_orders') is not null then
    execute 'select exists (select 1 from public.upi_trial_orders where programme_id = $1)' into v_has using p_programme;
    if v_has then v_block := v_block || 'UPI payment orders'; end if;
  end if;
  if exists (select 1 from public.assessment_results r join public.assessments a on a.id = r.assessment_id where a.programme_id = p_programme) then
    v_block := v_block || 'assessment results';
  end if;
  if exists (select 1 from public.exam_attempts x join public.assessments a on a.id = x.assessment_id where a.programme_id = p_programme) then
    v_block := v_block || 'exam attempts';
  end if;
  if exists (select 1 from public.remedial_plans r join public.exam_chapters c on c.id = r.chapter_id where c.programme_id = p_programme) then
    v_block := v_block || 'remedial plans';
  end if;
  if exists (select 1 from public.course_sessions s join public.courses c on c.id = s.course_id where c.programme_id = p_programme) then
    v_block := v_block || 'sessions';
  end if;
  if exists (select 1 from public.faculty_allocations f join public.courses c on c.id = f.course_id where c.programme_id = p_programme) then
    v_block := v_block || 'faculty allocations';
  end if;
  if array_length(v_block, 1) is not null then
    raise exception 'This course cannot be deleted because it is used by: %. Retire it instead; retiring hides it from students and keeps every record.',
      array_to_string(v_block, ', ') using errcode = '23514';
  end if;

  -- the course's own content
  delete from public.assessment_questions
   where assessment_id in (select id from public.assessments where programme_id = p_programme)
      or chapter_id in (select id from public.exam_chapters where programme_id = p_programme);
  delete from public.mock_test_questions where mock_id in (select id from public.mock_tests where programme_id = p_programme);
  delete from public.mock_tests where programme_id = p_programme;
  delete from public.exam_chapters where programme_id = p_programme;
  delete from public.assessments where programme_id = p_programme;
  delete from public.programme_fees where programme_id = p_programme;
  delete from public.programme_skills where programme_id = p_programme;
  if to_regclass('public.upi_trial_prices') is not null then
    execute 'delete from public.upi_trial_prices where programme_id = $1' using p_programme;
  end if;
  delete from public.courses where programme_id = p_programme;
  delete from public.programmes where id = p_programme;
exception when foreign_key_violation then
  raise exception 'This course cannot be deleted because other records still use it. Retire it instead; retiring hides it from students and keeps every record.'
    using errcode = '23514';
end;
$$;

revoke execute on function public.delete_programme(uuid) from public, anon;
grant execute on function public.delete_programme(uuid) to authenticated;
