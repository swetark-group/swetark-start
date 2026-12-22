-- Changing a partnership's end date moves the end date of its approved students (migration 20270147000100)
begin;
select tests.authenticate_as('superadmin@stdp.test');
insert into public.programmes (code, name, status, free_for_partners) values ('PRG-TERM', 'Term test', 'published', true);
insert into public.partnerships (organisation_id, partnership_type, status, starts_on, ends_on)
  select id, 'university', 'active', current_date - 1, current_date + 30 from public.organisations where org_code = 'DEMO-UNIVERSITY';
reset role;
select set_config('test.prg', (select id::text from public.programmes where code = 'PRG-TERM'), false);
select set_config('test.pt', (select id::text from public.partnerships), false);
select set_config('test.code', (select registration_code from public.partnerships), false);
select set_config('test.me', tests.user_id('participant@stdp.test')::text, false);

select tests.authenticate_as('participant@stdp.test');
select tests.lives(format($$select public.join_partnership('%s')$$, current_setting('test.code')), 'the participant joins with the code');
reset role;
select tests.authenticate_as('orgadmin@stdp.test');
select tests.lives($$select public.decide_partnership_student((select id from public.partnership_students), true, null)$$, 'an administrator approves');
reset role;
select tests.ok((select valid_until = current_date + 30 from public.partnership_students), 'approval copies the partnership end date');
select tests.ok(private.course_free_reason(current_setting('test.me')::uuid, current_setting('test.prg')::uuid) = 'partner', 'the course is free');

-- extend the partnership: the approved student follows
update public.partnerships set ends_on = current_date + 90 where id = current_setting('test.pt')::uuid;
select tests.ok((select valid_until = current_date + 90 from public.partnership_students), 'extending the partnership extends the approved student');

-- shorten it so it has already ended: no longer free
update public.partnerships set ends_on = current_date - 1 where id = current_setting('test.pt')::uuid;
select tests.ok((select valid_until = current_date - 1 from public.partnership_students), 'shortening it shortens the approved student');
select tests.ok(private.course_free_reason(current_setting('test.me')::uuid, current_setting('test.prg')::uuid) is null, 'and the course is no longer free');

-- extend again: free again
update public.partnerships set ends_on = current_date + 10 where id = current_setting('test.pt')::uuid;
select tests.ok(private.course_free_reason(current_setting('test.me')::uuid, current_setting('test.prg')::uuid) = 'partner', 'extending again makes it free again');

-- a pending, rejected or ended student is not touched
update public.partnership_students set status = 'ended', decision_note = 'left' where partnership_id = current_setting('test.pt')::uuid;
update public.partnerships set ends_on = current_date + 200 where id = current_setting('test.pt')::uuid;
select tests.ok((select valid_until = current_date + 10 from public.partnership_students), 'an ended student keeps the old end date');
select tests.ok(private.course_free_reason(current_setting('test.me')::uuid, current_setting('test.prg')::uuid) is null, 'and is not free');

rollback;
