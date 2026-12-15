-- Phase 44: one-window course builder — chapter study material (PDF) in private storage, chapter rename,
-- question replacement and participant access to study material (PD-08.5, proposed design: the Project Authority's
-- request in chat; NOT an approved numbered decision).
--   * A chapter holds one current PDF. A replacement is a NEW file under a new path; old files are never deleted.
--   * Managers (assessment.manage) upload and read all material. A participant can read the current PDF of a chapter
--     only while enrolled (active or completed) in that chapter's programme.
--   * Editing a question retires it and records a corrected copy, so past attempts keep what was actually asked.

alter table public.exam_chapters
  add column material_path       text,
  add column material_name       text check (material_name is null or char_length(btrim(material_name)) between 1 and 200),
  add column material_size       integer check (material_size is null or material_size between 1 and 26214400),
  add column material_updated_at timestamptz;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('course-materials', 'course-materials', false, 26214400, array['application/pdf'])
on conflict (id) do nothing;

create or replace function private.can_read_course_material(p_object_name text)
returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.has_permission('assessment.manage', null), false)
      or exists (
        select 1
        from public.exam_chapters c
        join public.enrolments e on e.programme_id = c.programme_id
        where c.material_path = p_object_name
          and c.status = 'active'
          and e.participant_id = (select auth.uid())
          and e.status in ('active', 'completed')
      );
$$;
revoke all on function private.can_read_course_material(text) from public, anon;
grant execute on function private.can_read_course_material(text) to authenticated;

-- Uploads: managers only, PDF only (bucket limits), no update or delete policy — files are never overwritten or removed.
create policy stdp_course_materials_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'course-materials' and coalesce(private.has_permission('assessment.manage', null), false));

create policy stdp_course_materials_select on storage.objects
  for select to authenticated
  using (bucket_id = 'course-materials' and private.can_read_course_material(name));

create or replace function public.set_chapter_material(p_chapter_id uuid, p_path text, p_name text, p_size integer)
returns void
language plpgsql security definer set search_path = '' as $$
declare v_prog uuid;
begin
  if not coalesce(private.has_permission('assessment.manage', null), false) then
    raise exception 'Not authorised to manage assessments' using errcode = '42501';
  end if;
  select programme_id into v_prog from public.exam_chapters where id = p_chapter_id and status = 'active';
  if v_prog is null then raise exception 'Chapter not found' using errcode = 'P0002'; end if;
  if p_path is null or left(p_path, char_length(v_prog::text) + char_length(p_chapter_id::text) + 2) <> v_prog::text || '/' || p_chapter_id::text || '/' then
    raise exception 'The file is not stored under this chapter' using errcode = '23514';
  end if;
  if char_length(btrim(coalesce(p_name, ''))) not between 1 and 200 then
    raise exception 'A file name is required' using errcode = '22023';
  end if;
  if p_size is null or p_size not between 1 and 26214400 then
    raise exception 'The file must be between 1 byte and 25 MB' using errcode = '22023';
  end if;
  if not exists (select 1 from storage.objects o where o.bucket_id = 'course-materials' and o.name = p_path) then
    raise exception 'The file has not been uploaded' using errcode = 'P0002';
  end if;
  update public.exam_chapters
     set material_path = p_path, material_name = btrim(p_name), material_size = p_size, material_updated_at = now()
   where id = p_chapter_id;
end;
$$;
revoke execute on function public.set_chapter_material(uuid, text, text, integer) from public, anon;
grant execute on function public.set_chapter_material(uuid, text, text, integer) to authenticated;

create or replace function public.rename_exam_chapter(p_chapter_id uuid, p_title text)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not coalesce(private.has_permission('assessment.manage', null), false) then
    raise exception 'Not authorised to manage assessments' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_title, ''))) not between 1 and 200 then
    raise exception 'A chapter name is required' using errcode = '22023';
  end if;
  update public.exam_chapters set title = btrim(p_title) where id = p_chapter_id and status = 'active';
  if not found then raise exception 'Chapter not found' using errcode = 'P0002'; end if;
end;
$$;
revoke execute on function public.rename_exam_chapter(uuid, text) from public, anon;
grant execute on function public.rename_exam_chapter(uuid, text) to authenticated;

create or replace function public.replace_bank_question(
  p_question_id uuid, p_prompt text, p_explanation text, p_marks numeric, p_options jsonb
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_chapter uuid; v_seq integer; v_qid uuid; v_o jsonb; v_i integer := 0;
begin
  if not coalesce(private.has_permission('assessment.manage', null), false) then
    raise exception 'Not authorised to manage assessments' using errcode = '42501';
  end if;
  select chapter_id into v_chapter from public.assessment_questions
   where id = p_question_id and chapter_id is not null and status = 'active';
  if v_chapter is null then raise exception 'Bank question not found' using errcode = 'P0002'; end if;
  if char_length(btrim(coalesce(p_prompt, ''))) = 0 then
    raise exception 'The question needs text' using errcode = '22023';
  end if;
  if jsonb_typeof(p_options) <> 'array' or jsonb_array_length(p_options) not between 2 and 6 then
    raise exception 'A question needs between 2 and 6 options' using errcode = '22023';
  end if;
  if (select count(*) from jsonb_array_elements(p_options) o where coalesce((o ->> 'correct')::boolean, false)) <> 1 then
    raise exception 'A question must have exactly one correct option' using errcode = '22023';
  end if;
  if exists (select 1 from jsonb_array_elements(p_options) o where char_length(btrim(coalesce(o ->> 'text', ''))) = 0) then
    raise exception 'An option is empty' using errcode = '22023';
  end if;
  if p_marks is null or p_marks <= 0 or p_marks > 100 then
    raise exception 'Marks must be between 0 and 100' using errcode = '22023';
  end if;
  if exists (select 1 from public.assessment_questions x
              where x.chapter_id = v_chapter and x.status = 'active' and x.id <> p_question_id
                and lower(btrim(x.prompt)) = lower(btrim(p_prompt))) then
    raise exception 'Another question in this chapter has the same text' using errcode = '23505';
  end if;
  update public.assessment_questions set status = 'inactive' where id = p_question_id;
  select coalesce(max(sequence), 0) + 1 into v_seq from public.assessment_questions where chapter_id = v_chapter;
  insert into public.assessment_questions (chapter_id, sequence, prompt, explanation, marks)
  values (v_chapter, v_seq, btrim(p_prompt), nullif(btrim(coalesce(p_explanation, '')), ''), p_marks)
  returning id into v_qid;
  for v_o in select value from jsonb_array_elements(p_options) loop
    v_i := v_i + 1;
    insert into public.assessment_options (question_id, sequence, option_text, is_correct)
    values (v_qid, v_i, btrim(v_o ->> 'text'), coalesce((v_o ->> 'correct')::boolean, false));
  end loop;
  return v_qid;
end;
$$;
revoke execute on function public.replace_bank_question(uuid, text, text, numeric, jsonb) from public, anon;
grant execute on function public.replace_bank_question(uuid, text, text, numeric, jsonb) to authenticated;

-- What a participant may study: the chapters of programmes they are enrolled in (active or completed).
create or replace function public.my_study_material()
returns table (programme_id uuid, programme_name text, chapter_id uuid, chapter_title text, chapter_sequence smallint,
               material_path text, material_name text, material_size integer)
language sql stable security definer set search_path = '' as $$
  select p.id, p.name, c.id, c.title, c.sequence, c.material_path, c.material_name, c.material_size
  from public.enrolments e
  join public.programmes p on p.id = e.programme_id
  join public.exam_chapters c on c.programme_id = e.programme_id and c.status = 'active'
  where e.participant_id = (select auth.uid()) and e.status in ('active', 'completed')
  order by p.name, c.sequence;
$$;
revoke execute on function public.my_study_material() from public, anon;
grant execute on function public.my_study_material() to authenticated;
