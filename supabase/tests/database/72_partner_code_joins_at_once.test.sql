-- Joining with the partner code makes a person an approved partner student at once (proposed design PD-07.7; migration 20270149000100)
begin;
select tests.authenticate_as('superadmin@stdp.test');
insert into public.programmes (code, name, status, free_for_partners) values ('PRG-CODE', 'Code test', 'published', true);
insert into public.partnerships (organisation_id, partnership_type, status, starts_on, ends_on)
  select id, 'university', 'active', current_date - 1, current_date + 30 from public.organisations where org_code = 'DEMO-UNIVERSITY';
reset role;
select set_config('test.prg', (select id::text from public.programmes where code = 'PRG-CODE'), false);
select set_config('test.pt', (select id::text from public.partnerships), false);
select set_config('test.code', (select registration_code from public.partnerships), false);
select set_config('test.me', tests.user_id('participant@stdp.test')::text, false);
select set_config('test.org', (select organisation_id::text from public.organisation_memberships where user_id = tests.user_id('participant@stdp.test') and status = 'active' order by created_at limit 1), false);

-- a wrong code still fails
select tests.authenticate_as('participant@stdp.test');
select tests.throws($$select public.join_partnership('NOTACODE00')$$, 'a wrong code is refused', '22023');

-- the right code joins at once
select tests.lives(format($$select public.join_partnership('%s')$$, current_setting('test.code')), 'the right code joins');
reset role;
select tests.ok((select count(*) = 1 and bool_and(status = 'approved' and joined_via = 'code' and valid_until = current_date + 30 and decided_by is null) from public.partnership_students),
  'one approved link, joined by code, ending with the partnership, with no administrator decision');
select tests.ok(private.course_free_reason(current_setting('test.me')::uuid, current_setting('test.prg')::uuid) = 'partner', 'the partner course is free');
select tests.ok(exists (select 1 from public.notifications where user_id = current_setting('test.me')::uuid and kind = 'partner_student.approved'), 'the student is told');
select tests.ok(exists (select 1 from public.notifications where kind = 'partner_student.joined'), 'administrators are told someone joined');
select tests.authenticate_as('participant@stdp.test');
select tests.throws(format($$select public.join_partnership('%s')$$, current_setting('test.code')), 'entering the code again is refused', '23505');
reset role;

-- an administrator ends the student: the code does not bring them back
select tests.authenticate_as('orgadmin@stdp.test');
select tests.lives($$select public.end_partnership_student((select id from public.partnership_students), 'No longer a student')$$, 'an administrator ends the student');
reset role;
select tests.authenticate_as('participant@stdp.test');
select tests.throws(format($$select public.join_partnership('%s')$$, current_setting('test.code')), 'an ended student cannot rejoin with the code', '42501');
reset role;
select tests.ok(private.course_free_reason(current_setting('test.me')::uuid, current_setting('test.prg')::uuid) is null, 'and the course is not free');

-- an earlier pending request is approved when the person enters the code
update public.partnership_students set status = 'pending', valid_until = null, decided_at = null, decision_note = null;
select tests.authenticate_as('participant@stdp.test');
select tests.lives(format($$select public.join_partnership('%s')$$, current_setting('test.code')), 'a waiting request is approved by the code');
reset role;
select tests.ok((select count(*) = 1 and bool_and(status = 'approved') from public.partnership_students), 'still one link, now approved');

-- a partnership that is not active, or past its end, does not take the code
delete from public.partnership_students;
update public.partnerships set status = 'proposed' where id = current_setting('test.pt')::uuid;
select tests.authenticate_as('participant@stdp.test');
select tests.throws(format($$select public.join_partnership('%s')$$, current_setting('test.code')), 'a partnership that is not active refuses the code', '22023');
reset role;
update public.partnerships set status = 'active', ends_on = current_date - 1 where id = current_setting('test.pt')::uuid;
select tests.authenticate_as('participant@stdp.test');
select tests.throws(format($$select public.join_partnership('%s')$$, current_setting('test.code')), 'a partnership past its end date refuses the code', '22023');
reset role;
update public.partnerships set ends_on = current_date + 30 where id = current_setting('test.pt')::uuid;

-- rotating the code: the old code stops working
select tests.authenticate_as('superadmin@stdp.test');
select tests.ok(public.rotate_partnership_code(current_setting('test.pt')::uuid) <> current_setting('test.code'), 'a new code is issued');
reset role;
select tests.authenticate_as('participant@stdp.test');
select tests.throws(format($$select public.join_partnership('%s')$$, current_setting('test.code')), 'the old code no longer works', '22023');
reset role;

-- nobody writes the table directly
select tests.authenticate_as('participant@stdp.test');
select tests.throws($$insert into public.partnership_students (partnership_id, user_id, organisation_id, status) values (current_setting('test.pt')::uuid, tests.user_id('participant@stdp.test'), current_setting('test.org')::uuid, 'approved')$$, 'nobody joins by writing the table', '42501');
reset role;

rollback;
