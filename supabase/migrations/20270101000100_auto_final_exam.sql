-- Phase 27 (M08, PD-08.5, the Project Authority's instruction in chat; proposed, not an approved numbered decision):
--   * The final exam is created AUTOMATICALLY from the question bank: the first time questions are uploaded to a programme's
--     chapters, a published drawn final exam exists (100 questions, pass mark 50, no time limit unless set).
--   * A repeat attempt gets a NEW paper: questions the participant has already been shown in this exam are avoided as far as
--     the bank allows (they are reused only when the bank has too few unseen questions), and the order is reshuffled.
drop function private.draw_questions(uuid[], integer);
create or replace function private.draw_questions(p_chapter_ids uuid[], p_count integer, p_avoid uuid[] default '{}')
returns uuid[]
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_ids uuid[]; v_caps integer[]; v_alloc integer[]; v_k integer; v_rem integer; v_open integer;
  v_base integer; v_give integer; v_i integer; v_out uuid[] := '{}'; v_pick uuid[];
begin
  select array_agg(c.id order by c.id), array_agg(c.n order by c.id) into v_ids, v_caps
  from (select ch as id, (select count(*) from public.assessment_questions q where q.chapter_id = ch and q.status = 'active')::integer as n
        from (select distinct unnest(p_chapter_ids) as ch) d) c
  where c.n > 0;
  if v_ids is null then return '{}'; end if;
  v_k := array_length(v_ids, 1);
  v_alloc := array_fill(0, array[v_k]);
  v_rem := least(p_count, (select sum(x) from unnest(v_caps) x)::integer);
  while v_rem > 0 loop
    select count(*) into v_open from generate_subscripts(v_caps, 1) s where v_alloc[s] < v_caps[s];
    v_base := v_rem / v_open;
    if v_base >= 1 then
      for v_i in 1..v_k loop
        v_give := least(v_base, v_caps[v_i] - v_alloc[v_i]);
        if v_give > 0 then
          v_alloc[v_i] := v_alloc[v_i] + v_give;
          v_rem := v_rem - v_give;
        end if;
      end loop;
    else
      for v_i in select s from generate_subscripts(v_caps, 1) s where v_alloc[s] < v_caps[s] order by random() limit v_rem loop
        v_alloc[v_i] := v_alloc[v_i] + 1;
        v_rem := v_rem - 1;
      end loop;
    end if;
  end loop;
  for v_i in 1..v_k loop
    select array_agg(x.id) into v_pick
    from (select q.id from public.assessment_questions q where q.chapter_id = v_ids[v_i] and q.status = 'active'
          order by (q.id = any (p_avoid)), random() limit v_alloc[v_i]) x;
    v_out := v_out || coalesce(v_pick, '{}');
  end loop;
  select coalesce(array_agg(x order by random()), '{}') into v_out from unnest(v_out) x;
  return v_out;
end;
$$;
revoke execute on function private.draw_questions(uuid[], integer, uuid[]) from public, anon, authenticated;

create or replace function private.ensure_final_exam(p_programme_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare v_name text;
begin
  if exists (select 1 from public.assessments where programme_id = p_programme_id and draw_count is not null) then return; end if;
  select name into v_name from public.programmes where id = p_programme_id;
  insert into public.assessments (programme_id, title, max_score, pass_mark, draw_count, status)
  values (p_programme_id, left(coalesce(v_name, 'Programme') || ' - Final Exam', 200), 100, 50, 100, 'published');
end;
$$;
revoke execute on function private.ensure_final_exam(uuid) from public, anon, authenticated;

-- Administrators can tune the automatic final exam (questions drawn, time limit, pass percentage).
create or replace function public.set_final_exam_settings(p_programme_id uuid, p_draw_count integer, p_duration_minutes integer, p_pass_percent numeric)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_permission('assessment.manage', null) then
    raise exception 'Not authorised to manage assessments' using errcode = '42501';
  end if;
  if p_draw_count is null or p_draw_count not between 1 and 500 then
    raise exception 'Questions per exam must be between 1 and 500' using errcode = '22023';
  end if;
  if p_pass_percent is null or p_pass_percent not between 0 and 100 then
    raise exception 'Pass percentage must be between 0 and 100' using errcode = '22023';
  end if;
  if p_duration_minutes is not null and p_duration_minutes not between 1 and 600 then
    raise exception 'Duration must be between 1 and 600 minutes' using errcode = '22023';
  end if;
  perform private.ensure_final_exam(p_programme_id);
  update public.assessments
     set draw_count = p_draw_count, pass_mark = p_pass_percent, max_score = 100,
         duration_minutes = p_duration_minutes, status = 'published'
   where programme_id = p_programme_id and draw_count is not null;
end;
$$;
revoke execute on function public.set_final_exam_settings(uuid, integer, integer, numeric) from public, anon;
grant execute on function public.set_final_exam_settings(uuid, integer, integer, numeric) to authenticated;

create or replace function public.import_chapter_questions(p_chapter_id uuid, p_questions jsonb)
returns table (added integer, skipped integer)
language plpgsql security definer set search_path = '' as $$
declare v_prog uuid; v_q jsonb; v_o jsonb; v_n integer := 0; v_add integer := 0; v_skip integer := 0; v_qid uuid; v_m numeric; v_i integer; v_seq integer;
begin
  if not private.has_permission('assessment.manage', null) then
    raise exception 'Not authorised to manage assessments' using errcode = '42501';
  end if;
  if not exists (select 1 from public.exam_chapters where id = p_chapter_id and status = 'active') then
    raise exception 'Chapter not found' using errcode = 'P0002';
  end if;
  if jsonb_typeof(p_questions) <> 'array' or jsonb_array_length(p_questions) = 0 or jsonb_array_length(p_questions) > 1000 then
    raise exception 'Provide between 1 and 1000 questions' using errcode = '22023';
  end if;
  for v_q in select value from jsonb_array_elements(p_questions) loop
    v_n := v_n + 1;
    if char_length(btrim(coalesce(v_q ->> 'prompt', ''))) = 0 then
      raise exception 'Question % has no text', v_n using errcode = '22023';
    end if;
    if jsonb_typeof(v_q -> 'options') <> 'array' or jsonb_array_length(v_q -> 'options') not between 2 and 6 then
      raise exception 'Question % needs between 2 and 6 options', v_n using errcode = '22023';
    end if;
    if (select count(*) from jsonb_array_elements(v_q -> 'options') o where coalesce((o ->> 'correct')::boolean, false)) <> 1 then
      raise exception 'Question % must have exactly one correct option', v_n using errcode = '22023';
    end if;
    if exists (select 1 from jsonb_array_elements(v_q -> 'options') o where char_length(btrim(coalesce(o ->> 'text', ''))) = 0) then
      raise exception 'Question % has an empty option', v_n using errcode = '22023';
    end if;
    v_m := coalesce((v_q ->> 'marks')::numeric, 1);
    if v_m <= 0 or v_m > 100 then
      raise exception 'Question % has invalid marks', v_n using errcode = '22023';
    end if;
  end loop;
  select programme_id into v_prog from public.exam_chapters where id = p_chapter_id;
  select coalesce(max(sequence), 0) into v_seq from public.assessment_questions where chapter_id = p_chapter_id;
  for v_q in select value from jsonb_array_elements(p_questions) loop
    if exists (select 1 from public.assessment_questions x where x.chapter_id = p_chapter_id and x.status = 'active'
               and lower(btrim(x.prompt)) = lower(btrim(v_q ->> 'prompt'))) then
      v_skip := v_skip + 1;
      continue;
    end if;
    v_seq := v_seq + 1;
    insert into public.assessment_questions (chapter_id, sequence, prompt, explanation, marks)
    values (p_chapter_id, v_seq, btrim(v_q ->> 'prompt'), nullif(btrim(v_q ->> 'explanation'), ''), coalesce((v_q ->> 'marks')::numeric, 1))
    returning id into v_qid;
    v_i := 0;
    for v_o in select value from jsonb_array_elements(v_q -> 'options') loop
      v_i := v_i + 1;
      insert into public.assessment_options (question_id, sequence, option_text, is_correct)
      values (v_qid, v_i, btrim(v_o ->> 'text'), coalesce((v_o ->> 'correct')::boolean, false));
    end loop;
    v_add := v_add + 1;
  end loop;
  if v_add > 0 then perform private.ensure_final_exam(v_prog); end if;
  return query select v_add, v_skip;
end;
$$;
create or replace function public.start_exam(p_assessment_id uuid)
returns public.exam_attempts
language plpgsql security definer set search_path = '' as $$
declare v_avoid uuid[]; v_as public.assessments; v_e public.enrolments; v_a public.exam_attempts; v_ids uuid[]; v_chapters uuid[]; v_i integer;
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
  -- drawn paper: resume an open attempt, otherwise start a new one (unlimited until passed)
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
revoke execute on function public.import_chapter_questions(uuid, jsonb) from public, anon;
grant execute on function public.import_chapter_questions(uuid, jsonb) to authenticated;
revoke execute on function public.start_exam(uuid) from public, anon;
grant execute on function public.start_exam(uuid) to authenticated;
