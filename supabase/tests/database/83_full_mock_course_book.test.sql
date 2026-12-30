-- Full mock test and the one-book course (PD-08.10, proposed)
begin;

insert into public.programmes (code, name, status) values ('PRG-FULL', 'Full mock programme', 'published'),
                                                          ('PRG-BOOK', 'Book only programme', 'published');
select set_config('test.p', (select id::text from public.programmes where code = 'PRG-FULL'), false);
select set_config('test.b', (select id::text from public.programmes where code = 'PRG-BOOK'), false);
select set_config('test.org', (select id::text from public.organisations where org_code = 'STDP-PARTICIPANTS'), false);
insert into public.exam_chapters (programme_id, title, sequence)
  values (current_setting('test.p')::uuid, 'One', 1), (current_setting('test.p')::uuid, 'Two', 2),
         (current_setting('test.b')::uuid, 'Book only programme', 1);
-- each chapter of the first course: 20 basic, 40 intermediate, 20 hard
insert into public.assessment_questions (chapter_id, sequence, prompt, marks, level)
  select c.id, n, 'Q ' || c.sequence || '-' || n, 1,
         (case when n <= 20 then 'basic' when n <= 60 then 'intermediate' else 'hard' end)::public.question_level
    from public.exam_chapters c cross join generate_series(1, 80) n
   where c.programme_id = current_setting('test.p')::uuid;
insert into public.enrolments (programme_id, participant_id, organisation_id, status)
  values (current_setting('test.p')::uuid, tests.user_id('participant@stdp.test'), current_setting('test.org')::uuid, 'active'),
         (current_setting('test.b')::uuid, tests.user_id('participant@stdp.test'), current_setting('test.org')::uuid, 'active');
select set_config('test.book', (select id::text from public.exam_chapters where programme_id = current_setting('test.b')::uuid), false);
select set_config('test.path', current_setting('test.b') || '/' || current_setting('test.book') || '/1-book.pdf', false);
select set_config('test.cover', current_setting('test.b') || '/' || current_setting('test.book') || '/1-cover.jpg', false);
insert into storage.objects (bucket_id, name) values ('course-materials', current_setting('test.path')),
                                                     ('course-materials', current_setting('test.cover'));

select tests.ok((select file_size_limit = 52428800 and allowed_mime_types @> array['image/jpeg'] from storage.buckets where id = 'course-materials'),
                'the bucket takes a book up to 50 MB and its cover picture');

-- the manager saves the book with its cover
select tests.authenticate_as('participant@stdp.test');
select tests.throws($$select public.set_chapter_material(current_setting('test.book')::uuid, current_setting('test.path'), 'book.pdf', 10, current_setting('test.cover'))$$,
                    'a participant cannot save study material', '42501');
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select tests.throws($$select public.set_chapter_material(current_setting('test.book')::uuid, current_setting('test.path'), 'book.pdf', 10, 'elsewhere/cover.jpg')$$,
                    'a cover stored elsewhere is refused', '23514');
select tests.lives($$select public.set_chapter_material(current_setting('test.book')::uuid, current_setting('test.path'), 'book.pdf', 40000000, current_setting('test.cover'))$$,
                   'a book larger than 25 MB is saved with its cover');
reset role;

select tests.authenticate_as('participant@stdp.test');
select tests.ok((select whole_course and cover_path = current_setting('test.cover') from public.my_study_material()
                  where programme_id = current_setting('test.b')::uuid), 'the book course is listed with its cover');
select tests.ok((select bool_and(not whole_course) from public.my_study_material() where programme_id = current_setting('test.p')::uuid),
                'a course with chapters is not a book course');
select tests.ok((select count(*) = 2 from storage.objects where bucket_id = 'course-materials' and name in (current_setting('test.path'), current_setting('test.cover'))),
                'the enrolled participant can read the book and the cover');
select tests.ok((select percent = 0 from public.my_progress() where programme_id = current_setting('test.b')::uuid), 'nothing opened yet');
select tests.lives($$select public.record_chapter_opened(current_setting('test.book')::uuid)$$, 'the book is opened');
select tests.ok((select percent = 50 from public.my_progress() where programme_id = current_setting('test.b')::uuid), 'an opened book is 50 percent');

-- full mock: 30 / 60 / 10 across all chapters
select set_config('test.m', public.start_full_mock_test(current_setting('test.p')::uuid, 100)::text, false);
select tests.ok((select is_full and question_count = 100 and chapter_titles = array['One', 'Two'] from public.my_mock_tests() where id = current_setting('test.m')::uuid),
                'a full mock covers every chapter');
reset role;
select tests.ok((select count(*) filter (where q.level = 'basic') = 30 and count(*) filter (where q.level = 'intermediate') = 60
                        and count(*) filter (where q.level = 'hard') = 10 and count(distinct q.id) = 100
                   from public.mock_test_questions s join public.assessment_questions q on q.id = s.question_id
                  where s.mock_id = current_setting('test.m')::uuid), '30 basic, 60 intermediate and 10 hard, none repeated');
select tests.ok((select count(*) filter (where q.chapter_id = (select id from public.exam_chapters where programme_id = current_setting('test.p')::uuid and sequence = 1)) = 50
                   from public.mock_test_questions s join public.assessment_questions q on q.id = s.question_id
                  where s.mock_id = current_setting('test.m')::uuid), 'both chapters give the same number');

-- a level with too few questions is filled from the others
update public.assessment_questions set status = 'inactive'
 where chapter_id in (select id from public.exam_chapters where programme_id = current_setting('test.p')::uuid) and level = 'basic';
select tests.authenticate_as('participant@stdp.test');
select set_config('test.m2', public.start_full_mock_test(current_setting('test.p')::uuid, 100)::text, false);
reset role;
select tests.ok((select count(*) filter (where q.level = 'intermediate') = 80 and count(*) filter (where q.level = 'hard') = 20
                   from public.mock_test_questions s join public.assessment_questions q on q.id = s.question_id
                  where s.mock_id = current_setting('test.m2')::uuid), 'missing Basic questions are filled, Intermediate first');

select tests.authenticate_as('participant@stdp.test');
select tests.throws($$select public.start_full_mock_test(current_setting('test.b')::uuid, 100)$$, 'a course without questions has no mock yet', '23514');
select tests.throws($$select public.start_full_mock_test(current_setting('test.p')::uuid, 201)$$, 'at most 200 questions', '22023');
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select tests.throws($$select public.start_full_mock_test(current_setting('test.p')::uuid, 10)$$, 'only an enrolled person can take it', '42501');
reset role;

-- renaming a book course keeps it a book course
update public.programmes set name = 'Renamed book' where id = current_setting('test.b')::uuid;
select tests.ok((select title = 'Renamed book' from public.exam_chapters where id = current_setting('test.book')::uuid)
                and private.is_whole_course(current_setting('test.b')::uuid), 'the single chapter follows the course name');
-- and adding a chapter turns it into a course with chapters
insert into public.exam_chapters (programme_id, title, sequence) values (current_setting('test.b')::uuid, 'Extra', 2);
select tests.ok(not private.is_whole_course(current_setting('test.b')::uuid), 'two chapters are a course with chapters');

rollback;
