-- Phase 44: course builder — chapter study material, rename, question replacement (PD-08.5)
begin;
select tests.authenticate_as('superadmin@stdp.test');
insert into public.programmes (code, name, status) values ('PRG-CB', 'Builder programme', 'published'), ('PRG-OTHER', 'Other programme', 'published');
select set_config('test.prog', (select id::text from public.programmes where code = 'PRG-CB'), false);
select set_config('test.prog2', (select id::text from public.programmes where code = 'PRG-OTHER'), false);
select set_config('test.ch', public.create_exam_chapter(current_setting('test.prog')::uuid, 'Chapter one')::text, false);
select set_config('test.ch2', public.create_exam_chapter(current_setting('test.prog2')::uuid, 'Other chapter')::text, false);

-- upload (the object is created by the manager's own session) and record it on the chapter
select tests.lives(
  format($$insert into storage.objects (bucket_id, name, owner) values ('course-materials', '%s/%s/001-notes.pdf', auth.uid())$$,
         current_setting('test.prog'), current_setting('test.ch')),
  'a manager can upload study material');
select tests.lives(
  format($$select public.set_chapter_material('%s', '%s/%s/001-notes.pdf', 'notes.pdf', 2048)$$,
         current_setting('test.ch'), current_setting('test.prog'), current_setting('test.ch')),
  'the manager records the file on the chapter');
select tests.ok((select material_name = 'notes.pdf' and material_size = 2048 from public.exam_chapters where id = current_setting('test.ch')::uuid), 'the chapter shows the file');
select tests.throws(
  format($$select public.set_chapter_material('%s', '%s/%s/missing.pdf', 'missing.pdf', 10)$$,
         current_setting('test.ch'), current_setting('test.prog'), current_setting('test.ch')),
  'a file that was never uploaded is refused', 'P0002');
select tests.throws(
  format($$select public.set_chapter_material('%s', '%s/%s/001-notes.pdf', 'notes.pdf', 10)$$,
         current_setting('test.ch'), current_setting('test.prog2'), current_setting('test.ch2')),
  'a file stored under another chapter is refused', '23514');
select tests.lives(format($$select public.rename_exam_chapter('%s', 'Chapter 1 - Basics')$$, current_setting('test.ch')), 'a chapter can be renamed');
select tests.throws(format($$select public.rename_exam_chapter('%s', '   ')$$, current_setting('test.ch')), 'a blank name is refused', '22023');
reset role;

-- a participant cannot upload, cannot manage, and reads the PDF only while enrolled
select tests.authenticate_as('participant@stdp.test');
select tests.throws(
  format($$insert into storage.objects (bucket_id, name) values ('course-materials', '%s/%s/evil.pdf')$$, current_setting('test.prog'), current_setting('test.ch')),
  'a participant cannot upload study material', '42501');
select tests.throws(format($$select public.rename_exam_chapter('%s', 'x')$$, current_setting('test.ch')), 'a participant cannot rename chapters', '42501');
select tests.ok((select count(*) = 0 from storage.objects where bucket_id = 'course-materials'), 'a person who is not enrolled cannot read the PDF');
select tests.ok((select count(*) = 0 from public.my_study_material()), 'and sees no study material');
select tests.lives(format($$select public.request_enrolment('%s')$$, current_setting('test.prog')), 'the participant requests enrolment');
reset role;
-- an enrolment that is not active (here put back to requested by the database owner) cannot read the PDF
update public.enrolments set status = 'requested' where programme_id = current_setting('test.prog')::uuid;
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select count(*) = 0 from storage.objects where bucket_id = 'course-materials'), 'a requested (not active) enrolment cannot read the PDF');
reset role;
update public.enrolments set status = 'active' where programme_id = current_setting('test.prog')::uuid;
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select count(*) = 1 from storage.objects where bucket_id = 'course-materials'), 'an enrolled participant can read the current PDF');
select tests.ok((select count(*) = 1 and bool_and(material_name = 'notes.pdf') from public.my_study_material()), 'and sees the chapter and file name');
reset role;

-- replacing a file: the new file becomes current; the old one is kept but no longer readable by participants
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives(
  format($$insert into storage.objects (bucket_id, name, owner) values ('course-materials', '%s/%s/002-notes-v2.pdf', auth.uid())$$, current_setting('test.prog'), current_setting('test.ch')),
  'a replacement file is uploaded as a new object');
select tests.lives(
  format($$select public.set_chapter_material('%s', '%s/%s/002-notes-v2.pdf', 'notes-v2.pdf', 4096)$$, current_setting('test.ch'), current_setting('test.prog'), current_setting('test.ch')),
  'the chapter points at the new file');
select tests.ok((select count(*) = 2 from storage.objects where bucket_id = 'course-materials'), 'the old file is kept');
reset role;
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select count(*) = 1 and bool_and(name like '%002-notes-v2.pdf') from storage.objects where bucket_id = 'course-materials'), 'a participant reads only the current file');
reset role;

-- questions: import, replace (corrected copy), history kept
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives(format($$select public.import_chapter_questions('%s', '[{"prompt":"Capital of France?","marks":1,"options":[{"text":"Paris","correct":true},{"text":"Rome","correct":false}]}]'::jsonb)$$, current_setting('test.ch')), 'a question is imported');
reset role;
select set_config('test.q', (select id::text from public.assessment_questions where chapter_id = current_setting('test.ch')::uuid and status = 'active'), false);
select tests.authenticate_as('superadmin@stdp.test');
select set_config('test.q2', public.replace_bank_question(current_setting('test.q')::uuid, 'Capital city of France?', 'Paris is the capital.', 2,
  '[{"text":"Paris","correct":true},{"text":"Rome","correct":false},{"text":"Madrid","correct":false}]'::jsonb)::text, false);
reset role;
select tests.ok((select status = 'inactive' from public.assessment_questions where id = current_setting('test.q')::uuid), 'the old question is retired, not deleted');
select tests.ok((select count(*) = 1 and bool_and(prompt = 'Capital city of France?' and marks = 2) from public.assessment_questions where chapter_id = current_setting('test.ch')::uuid and status = 'active'), 'one corrected question is active');
select tests.ok((select count(*) = 3 from public.assessment_options where question_id = current_setting('test.q2')::uuid), 'the corrected question has its three options');
select tests.authenticate_as('superadmin@stdp.test');
select tests.throws(format($$select public.replace_bank_question('%s', 'x', null, 1, '[{"text":"a","correct":true},{"text":"b","correct":true}]'::jsonb)$$, current_setting('test.q2')), 'two correct options are refused', '22023');
select tests.throws(format($$select public.replace_bank_question('%s', 'x', null, 1, '[{"text":"a","correct":true}]'::jsonb)$$, current_setting('test.q2')), 'a single option is refused', '22023');
reset role;
select tests.authenticate_as('participant@stdp.test');
select tests.throws(format($$select public.replace_bank_question('%s', 'x', null, 1, '[{"text":"a","correct":true},{"text":"b","correct":false}]'::jsonb)$$, current_setting('test.q2')), 'a participant cannot edit questions', '42501');
reset role;
rollback;
