-- Phase 69: a final exam can be taken at most 3 times, with 2 days between attempts (PD-08.9, proposed design:
-- the Project Authority's request in chat; replaces "unlimited attempts until passed" of PD-08.4).
--   * assessments.max_attempts (default 3) and attempt_gap_days (default 2) apply to every drawn final exam, existing ones included.
--     They are plain columns so the numbers can be changed later without new code; nobody can change them from the application yet.
--   * start_exam refuses a new attempt once the person has used all attempts, or before the gap since the last attempt has passed.
--     The gap runs from when the last attempt was submitted. Voided attempts do not count. A person who has passed cannot retake (unchanged).
--   * my_exam_limits() tells the person how many attempts they have used and when the next one opens.
--   * Mock tests are practice and stay unlimited. Fixed-paper assessments are untouched.

alter table public.assessments
  add column max_attempts integer not null default 3 check (max_attempts >= 1),
  add column attempt_gap_days integer not null default 2 check (attempt_gap_days >= 0);

create or replace function public.start_exam(p_assessment_id uuid)
returns public.exam_attempts
language plpgsql security definer set search_path = '' as $$
declare v_avoid uuid[]; v_as public.assessments; v_e public.enrolments; v_a public.exam_attempts; v_ids uuid[]; v_chapters uuid[]; v_i integer; v_used integer; v_last timestamptz;
begin
  if auth.uid() is null or not private.current_account_active() then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  select * into v_as from public.assessments where id = p_assessment_id;
  if v_as.id is null or v_as.status <> 'published' then
    raise exception 'This exam is not available' using errcode = '23514';
  end if;
  select * into v_e from public.enrolments
   where participant_id = auth.uid() and programme_id = v_as.programme_id and status = 'active'
   order by requested_at desc limit 1;
  if v_e.id is null then
    raise exception 'You need an active enrolment in this programme to take the exam' using errcode = '42501';
  end if;
  if v_as.draw_count is null then
    -- fixed paper: one attempt; a retake needs an assessor to void it
    if not exists (select 1 from public.assessment_questions where assessment_id = p_assessment_id and status = 'active') then
      raise exception 'This assessment has no questions' using errcode = '23514';
    end if;
    select * into v_a from public.exam_attempts
     where assessment_id = p_assessment_id and enrolment_id = v_e.id and status <> 'voided' for update;
    if v_a.id is not null then
      if v_a.status = 'in_progress' and v_a.expires_at is not null and v_a.expires_at <= now() then
        return private.finish_exam(v_a.id);
      end if;
      return v_a;
    end if;
    insert into public.exam_attempts (assessment_id, enrolment_id, participant_id, organisation_id, expires_at)
    values (p_assessment_id, v_e.id, auth.uid(), v_e.organisation_id,
            case when v_as.duration_minutes is null then null else now() + make_interval(mins => v_as.duration_minutes) end)
    returning * into v_a;
    return v_a;
  end if;
  -- drawn paper: resume an open attempt, otherwise start a new one (a limited number of attempts, with a gap between them)
  select * into v_a from public.exam_attempts
   where assessment_id = p_assessment_id and enrolment_id = v_e.id and status = 'in_progress' for update;
  if v_a.id is not null then
    if v_a.expires_at is not null and v_a.expires_at <= now() then
      perform private.finish_exam(v_a.id);
    else
      return v_a;
    end if;
  end if;
  if exists (select 1 from public.assessment_results where assessment_id = p_assessment_id and enrolment_id = v_e.id
             and is_current and outcome = 'pass') then
    raise exception 'You have already passed this exam' using errcode = '23514';
  end if;
  -- Attempt limit and gap (PD-08.9). Counted per person, not per enrolment, so enrolling again does not give new attempts.
  select count(*), max(coalesce(x.submitted_at, x.started_at)) into v_used, v_last
    from public.exam_attempts x
   where x.assessment_id = p_assessment_id and x.participant_id = auth.uid() and x.status <> 'voided';
  if v_used >= v_as.max_attempts then
    raise exception 'You have used all % attempts for this exam', v_as.max_attempts using errcode = '23514';
  end if;
  if v_last is not null and now() < v_last + make_interval(days => v_as.attempt_gap_days) then
    raise exception 'Your next attempt opens on % UTC',
      to_char((v_last + make_interval(days => v_as.attempt_gap_days)) at time zone 'UTC', 'DD Mon YYYY HH24:MI') using errcode = '23514';
  end if;
  select array_agg(c.id) into v_chapters from public.exam_chapters c where c.programme_id = v_as.programme_id and c.status = 'active';
  -- a new attempt avoids every question this participant has already been shown in this exam, as far as the bank allows
  select coalesce(array_agg(distinct s.question_id), '{}') into v_avoid
    from public.exam_attempt_questions s join public.exam_attempts z on z.id = s.attempt_id
   where z.assessment_id = p_assessment_id and z.enrolment_id = v_e.id;
  v_ids := private.draw_questions(coalesce(v_chapters, '{}'), v_as.draw_count, v_avoid);
  if coalesce(array_length(v_ids, 1), 0) < v_as.draw_count then
    raise exception 'The question bank has fewer than % questions', v_as.draw_count using errcode = '23514';
  end if;
  insert into public.exam_attempts (assessment_id, enrolment_id, participant_id, organisation_id, expires_at)
  values (p_assessment_id, v_e.id, auth.uid(), v_e.organisation_id,
          case when v_as.duration_minutes is null then null else now() + make_interval(mins => v_as.duration_minutes) end)
  returning * into v_a;
  for v_i in 1..array_length(v_ids, 1) loop
    insert into public.exam_attempt_questions (attempt_id, question_id, position) values (v_a.id, v_ids[v_i], v_i);
  end loop;
  return v_a;
end;
$$;
revoke execute on function public.start_exam(uuid) from public, anon;
grant execute on function public.start_exam(uuid) to authenticated;

create or replace function public.my_exam_limits()
returns table (assessment_id uuid, max_attempts integer, attempts_used integer, attempts_left integer,
               gap_days integer, last_attempt_at timestamptz, next_attempt_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select a.id, a.max_attempts, count(x.id)::integer, greatest(a.max_attempts - count(x.id)::integer, 0), a.attempt_gap_days,
         max(coalesce(x.submitted_at, x.started_at)),
         max(coalesce(x.submitted_at, x.started_at)) + make_interval(days => a.attempt_gap_days)
    from public.assessments a
    left join public.exam_attempts x on x.assessment_id = a.id and x.participant_id = auth.uid() and x.status <> 'voided'
   where auth.uid() is not null and a.draw_count is not null and a.status = 'published'
     and exists (select 1 from public.enrolments e where e.participant_id = auth.uid() and e.programme_id = a.programme_id)
   group by a.id;
$$;
revoke execute on function public.my_exam_limits() from public, anon;
grant execute on function public.my_exam_limits() to authenticated;
