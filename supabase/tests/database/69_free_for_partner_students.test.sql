-- A course marked "free for partner students" is free for approved partner students of ANY active partnership (migration 20270146000100)
begin;
select set_config('test.org', (select organisation_id::text from public.organisation_memberships where user_id = tests.user_id('participant@stdp.test') and status = 'active' order by created_at limit 1), false);
select private.grant_membership_role(tests.user_id('verifier@stdp.test'), current_setting('test.org')::uuid, (select id from public.roles where code = 'finance_officer'), null);

select tests.authenticate_as('superadmin@stdp.test');
insert into public.programmes (code, name, status, free_for_partners) values ('PRG-ANY', 'Free for any partner', 'published', true), ('PRG-NOT', 'Not flagged', 'published', false);
insert into public.partnerships (organisation_id, partnership_type, status) select id, 'university', 'active' from public.organisations where org_code = 'DEMO-UNIVERSITY';
reset role;
select set_config('test.any', (select id::text from public.programmes where code = 'PRG-ANY'), false);
select set_config('test.not', (select id::text from public.programmes where code = 'PRG-NOT'), false);
select set_config('test.pt', (select id::text from public.partnerships), false);
select set_config('test.code', (select registration_code from public.partnerships), false);
select set_config('test.me', tests.user_id('participant@stdp.test')::text, false);
select tests.ok(not exists (select 1 from public.partnership_programmes), 'no programme is linked to the partnership');

select tests.authenticate_as('verifier@stdp.test');
select tests.lives(format($$select public.set_programme_fee('%s', '%s', 'INR', 1000)$$, current_setting('test.org'), current_setting('test.any')), 'a fee on the flagged course');
select tests.lives(format($$select public.set_programme_fee('%s', '%s', 'INR', 500)$$, current_setting('test.org'), current_setting('test.not')), 'a fee on the other course');
reset role;

-- only people who manage programmes can set the flag
select tests.authenticate_as('participant@stdp.test');
update public.programmes set free_for_partners = false where id = current_setting('test.any')::uuid;
reset role;
select tests.ok((select free_for_partners from public.programmes where id = current_setting('test.any')::uuid), 'a participant cannot change the flag (the change is ignored)');

-- pending: not free
select tests.authenticate_as('participant@stdp.test');
select tests.lives(format($$select public.join_partnership('%s')$$, current_setting('test.code')), 'the participant joins with the code');
reset role;
select tests.ok(private.course_free_reason(current_setting('test.me')::uuid, current_setting('test.any')::uuid) is null, 'pending means not free');

-- approved: the flagged course is free, the other is not, with no link to the partnership
select tests.authenticate_as('orgadmin@stdp.test');
select tests.lives(format($$select public.decide_partnership_student((select id from public.partnership_students), true, null)$$), 'an administrator approves');
reset role;
select tests.ok(private.course_free_reason(current_setting('test.me')::uuid, current_setting('test.any')::uuid) = 'partner', 'the flagged course is free through the partner');
select tests.ok(private.course_free_reason(current_setting('test.me')::uuid, current_setting('test.not')::uuid) is null, 'a course without the flag (and not linked) is not free');
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select count(*) = 1 and bool_and(reason = 'partner' and partner_name is not null and programme_id = current_setting('test.any')::uuid) from public.my_free_programmes()), 'the screens are told which course is free and by which partner');
select tests.lives(format($$select public.request_enrolment('%s')$$, current_setting('test.any')), 'enrolment in the flagged course');
select tests.lives(format($$select public.request_enrolment('%s')$$, current_setting('test.not')), 'enrolment in the other course');
reset role;
select tests.ok((select l.unit_amount = 0 and l.description like '%free through partner%' from public.invoices i join public.invoice_lines l on l.invoice_id = i.id join public.enrolments e on e.id = i.enrolment_id where e.programme_id = current_setting('test.any')::uuid and e.participant_id = current_setting('test.me')::uuid), 'the flagged course is invoiced at 0');
select tests.ok((select l.unit_amount = 500 from public.invoices i join public.invoice_lines l on l.invoice_id = i.id join public.enrolments e on e.id = i.enrolment_id where e.programme_id = current_setting('test.not')::uuid and e.participant_id = current_setting('test.me')::uuid), 'the other course keeps its fee');

-- someone who is not a partner student pays
select tests.ok(private.course_free_reason(tests.user_id('faculty@stdp.test'), current_setting('test.any')::uuid) is null, 'a person outside the partner pays');

-- the partnership ends: no longer free
update public.partnerships set status = 'ended' where id = current_setting('test.pt')::uuid;
select tests.ok(private.course_free_reason(current_setting('test.me')::uuid, current_setting('test.any')::uuid) is null, 'an ended partnership no longer gives free courses');
update public.partnerships set status = 'active' where id = current_setting('test.pt')::uuid;
select tests.ok(private.course_free_reason(current_setting('test.me')::uuid, current_setting('test.any')::uuid) = 'partner', 'and an active one does again');

rollback;
