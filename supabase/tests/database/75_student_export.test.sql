-- Phase 81: student data download (PD-15.10, proposed)
begin;
select tests.authenticate_as('superadmin@stdp.test');
insert into public.programmes (code, name, status) values ('PRG-X', 'Export programme', 'published');
insert into public.courses (programme_id, title, sequence) select id, 'Export course', 1 from public.programmes where code = 'PRG-X';
reset role;
select set_config('test.prog', (select id::text from public.programmes where code = 'PRG-X'), false);
select tests.authenticate_as('participant@stdp.test');
select public.request_enrolment(current_setting('test.prog')::uuid);
reset role;
select tests.authenticate_as('unistudent@stdp.test');
select public.request_enrolment(current_setting('test.prog')::uuid);
reset role;
select set_config('test.org', (select id::text from public.organisations where org_code = 'STDP-PARTICIPANTS'), false);
select set_config('test.uni', (select id::text from public.organisations where org_code = 'DEMO-UNIVERSITY'), false);

-- who may download
select tests.authenticate_as('participant@stdp.test');
select tests.throws(format($$select public.export_student_data('%s', 'csv')$$, current_setting('test.org')), 'a participant cannot download student data', '42501');
reset role;
select tests.authenticate_as('verifier@stdp.test');
select tests.throws(format($$select public.export_student_data('%s', 'csv')$$, current_setting('test.org')), 'a verification officer cannot download student data', '42501');
reset role;

-- an organisation administrator downloads only their own organisation
select tests.authenticate_as('orgadmin@stdp.test');
select set_config('t.a', public.export_student_data(current_setting('test.org')::uuid, 'xlsx')::text, false);
select tests.throws(format($$select public.export_student_data('%s', 'csv')$$, current_setting('test.uni')), 'an organisation administrator cannot ask for another organisation', '42501');
select tests.throws($$select public.export_student_data(null, 'pdf')$$, 'an unknown format is refused', '22023');
reset role;
select tests.ok((select count(*) = 1 from jsonb_array_elements(current_setting('t.a')::jsonb -> 'students') s where s ->> 'start_id' = (select stdp_id from public.profiles where email = 'participant@stdp.test')), 'the participant appears once in their own organisation');
select tests.ok((select count(*) = 0 from jsonb_array_elements(current_setting('t.a')::jsonb -> 'students') s where s ->> 'organisation' <> (select name from public.organisations where org_code = 'STDP-PARTICIPANTS')), 'no student of another organisation appears');
select tests.ok((select s ->> 'student' = 'No' from jsonb_array_elements(current_setting('t.a')::jsonb -> 'students') s where s ->> 'email' = 'unistudent@stdp.test'), 'the university student is a plain participant here: the student role belongs to the university membership');
select tests.ok((select s ->> 'city' = 'Synthetic City' and s ->> 'profile_complete' = 'Yes' and s ->> 'photo' = 'Yes' from jsonb_array_elements(current_setting('t.a')::jsonb -> 'students') s where s ->> 'email' = 'participant@stdp.test'), 'city, photo and profile completeness are in the file');
select tests.ok((select (s ->> 'enrolments')::int = 1 from jsonb_array_elements(current_setting('t.a')::jsonb -> 'students') s where s ->> 'email' = 'participant@stdp.test'), 'the enrolment is counted');
select tests.ok((select count(*) = 1 from jsonb_array_elements(current_setting('t.a')::jsonb -> 'enrolments') e where e ->> 'programme_code' = 'PRG-X' and e ->> 'full_name' = 'Synthetic Participant'), 'the enrolment sheet lists it');
select tests.ok((select not bool_or(k in ('id_card_path', 'invoice', 'amount', 'password')) from jsonb_array_elements(current_setting('t.a')::jsonb -> 'students') s, jsonb_object_keys(s) k), 'no payment, ID card path or secret columns are exported');

-- the university administrator sees the university student, marked as a student
select tests.authenticate_as('uniadmin@stdp.test');
select set_config('t.u', public.export_student_data(null, 'csv')::text, false);
reset role;
select tests.ok((select s ->> 'student' = 'Yes' from jsonb_array_elements(current_setting('t.u')::jsonb -> 'students') s where s ->> 'email' = 'unistudent@stdp.test'), 'the university student is marked Yes');
select tests.ok((select count(*) = 0 from jsonb_array_elements(current_setting('t.u')::jsonb -> 'students') s where s ->> 'email' = 'participant@stdp.test'), 'the university file has no student of the other organisation');

-- a platform role covers every organisation
select tests.authenticate_as('superadmin@stdp.test');
select set_config('t.s', public.export_student_data(null, 'xlsx')::text, false);
reset role;
select tests.ok((select count(*) >= 2 from jsonb_array_elements(current_setting('t.s')::jsonb -> 'students')), 'the super administrator sees students of both organisations');

-- every download is logged and audited
select tests.ok((select count(*) = 3 from public.data_export_log), 'three downloads were logged (refused ones are not)');
select tests.ok((select count(*) = 3 from public.audit_events where table_name = 'data_export_log' and action = 'INSERT'), 'each log row is in the audit trail');
select tests.authenticate_as('orgadmin@stdp.test');
select tests.ok((select count(*) = 1 from public.data_export_log), 'a person sees only their own log rows');
select tests.throws($$insert into public.data_export_log (actor_id, kind, format, row_count) values (auth.uid(), 'students', 'csv', 0)$$, 'the log cannot be written directly', '42501');
reset role;
rollback;
