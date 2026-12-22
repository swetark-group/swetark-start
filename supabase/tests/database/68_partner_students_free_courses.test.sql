-- Partner students get partner courses free (proposed design; migration 20270145000100)
begin;
select set_config('test.org', (select organisation_id::text from public.organisation_memberships where user_id = tests.user_id('participant@stdp.test') and status = 'active' order by created_at limit 1), false);
select private.grant_membership_role(tests.user_id('verifier@stdp.test'), current_setting('test.org')::uuid, (select id from public.roles where code = 'finance_officer'), null);

select tests.authenticate_as('superadmin@stdp.test');
insert into public.programmes (code, name, status) values ('PRG-PF', 'Partner course', 'published'), ('PRG-PO', 'Other course', 'published');
insert into public.partnerships (organisation_id, partnership_type, status) select id, 'university', 'active' from public.organisations where org_code = 'DEMO-UNIVERSITY';
insert into public.partnership_programmes (partnership_id, programme_id) select pt.id, pr.id from public.partnerships pt, public.programmes pr where pr.code = 'PRG-PF';
reset role;
select set_config('test.pf', (select id::text from public.programmes where code = 'PRG-PF'), false);
select set_config('test.po', (select id::text from public.programmes where code = 'PRG-PO'), false);
select set_config('test.pt', (select id::text from public.partnerships), false);
select set_config('test.code', (select registration_code from public.partnerships), false);
select set_config('test.me', tests.user_id('participant@stdp.test')::text, false);

select tests.ok(current_setting('test.code') ~ '^[A-F0-9]{10}$', 'the partnership got a 10-character registration code');
select tests.authenticate_as('verifier@stdp.test');
select tests.lives(format($$select public.set_programme_fee('%s', '%s', 'INR', 1000)$$, current_setting('test.org'), current_setting('test.pf')), 'a fee on the partner course');
select tests.lives(format($$select public.set_programme_fee('%s', '%s', 'INR', 500)$$, current_setting('test.org'), current_setting('test.po')), 'a fee on the other course');
reset role;

-- joining
select tests.authenticate_as('participant@stdp.test');
select tests.throws($$select public.join_partnership('NOTACODE00')$$, 'a wrong code is refused', '22023');
select tests.lives(format($$select public.join_partnership('  %s ')$$, lower(current_setting('test.code'))), 'a correct code (any case, with spaces) joins at once');
select tests.throws(format($$select public.join_partnership('%s')$$, current_setting('test.code')), 'a second request is refused', '23505');
select tests.ok((select count(*) = 1 and bool_and(status = 'approved') from public.my_partnerships()), 'the person sees an approved link');
reset role;
select tests.ok(private.course_free_reason(current_setting('test.me')::uuid, current_setting('test.pf')::uuid) = 'partner', 'the course is free straight away');
-- from here on, act as if the request had been made before this change and is still waiting
update public.partnership_students set status = 'pending', valid_until = null, decided_at = null, decision_note = null;
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select count(*) = 1 and bool_and(status = 'pending') from public.my_partnerships()), 'a request made earlier is still pending');
select tests.throws($$insert into public.partnership_students (partnership_id, user_id, organisation_id, status) select partnership_id, user_id, organisation_id, 'approved' from public.partnership_students$$, 'nobody writes the table directly', '42501');
select set_config('test.req', (select id::text from public.partnership_students limit 1), false);
select tests.throws(format($$select public.decide_partnership_student('%s', true, null)$$, current_setting('test.req')), 'nobody approves themselves', '42501');
select tests.ok((select count(*) = 0 from public.my_free_programmes()), 'nothing is free while pending');
reset role;
select tests.ok(private.course_free_reason(current_setting('test.me')::uuid, current_setting('test.pf')::uuid) is null, 'pending means not free');

-- another person cannot see it; a partner sees name and status only
select tests.authenticate_as('faculty@stdp.test');
select tests.ok((select count(*) = 0 from public.partnership_students), 'another person sees no links');
select tests.throws(format($$select public.decide_partnership_student('%s', true, null)$$, current_setting('test.req')), 'and cannot decide', '42501');
reset role;
insert into public.membership_roles (membership_id, role_id)
select m.id, r.id from public.organisation_memberships m, public.roles r
where m.user_id = tests.user_id('uniadmin@stdp.test') and m.status = 'active' and r.code = 'institutional_partner';
select tests.authenticate_as('uniadmin@stdp.test');
select tests.ok((select count(*) = 1 and bool_and(student_name is not null and student_email is null and decision_note is null) from public.partnership_students_list(current_setting('test.pt')::uuid)), 'the partner sees the name and status, never the e-mail');
select tests.ok((select registration_code = current_setting('test.code') from public.partnerships), 'the partner sees its own code');
select tests.throws(format($$select public.decide_partnership_student('%s', true, null)$$, current_setting('test.req')), 'a partner user cannot approve', '42501');
reset role;

-- decisions
select tests.authenticate_as('orgadmin@stdp.test');
select tests.ok((select count(*) = 1 and bool_and(student_email is not null) from public.partnership_students_list(current_setting('test.pt')::uuid)), 'an administrator sees name and e-mail');
select tests.throws(format($$select public.decide_partnership_student('%s', false, 'no')$$, current_setting('test.req')), 'declining needs a reason', '22023');
select tests.lives(format($$select public.decide_partnership_student('%s', true, null)$$, current_setting('test.req')), 'the administrator approves');
select tests.throws(format($$select public.decide_partnership_student('%s', true, null)$$, current_setting('test.req')), 'a decided request cannot be decided again', '23514');
reset role;
select tests.ok(private.course_free_reason(current_setting('test.me')::uuid, current_setting('test.pf')::uuid) = 'partner', 'the partner course is free');
select tests.ok(private.course_free_reason(current_setting('test.me')::uuid, current_setting('test.po')::uuid) is null, 'a course the partnership does not cover is not');
select tests.ok(exists (select 1 from public.notifications where user_id = current_setting('test.me')::uuid and kind = 'partner_student.approved'), 'the student is told');

select tests.authenticate_as('participant@stdp.test');
select tests.ok((select count(*) = 1 and bool_and(reason = 'partner' and partner_name is not null and programme_id = current_setting('test.pf')::uuid) from public.my_free_programmes()), 'the screens are told which course is free and why');
select tests.lives(format($$select public.request_enrolment('%s')$$, current_setting('test.pf')), 'enrolment in the partner course');
select tests.lives(format($$select public.request_enrolment('%s')$$, current_setting('test.po')), 'enrolment in the other course');
reset role;
select tests.ok((select l.unit_amount = 0 and l.description like '%free through partner%' from public.invoices i join public.invoice_lines l on l.invoice_id = i.id join public.enrolments e on e.id = i.enrolment_id where e.programme_id = current_setting('test.pf')::uuid and e.participant_id = current_setting('test.me')::uuid), 'the partner course is invoiced at 0');
select tests.ok((select l.unit_amount = 500 from public.invoices i join public.invoice_lines l on l.invoice_id = i.id join public.enrolments e on e.id = i.enrolment_id where e.programme_id = current_setting('test.po')::uuid and e.participant_id = current_setting('test.me')::uuid), 'the other course keeps its fee');

-- UPI: no payment for a free partner course
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives($$select public.set_upi_trial_settings('swetark@okhdfcbank', 'Swetark Group', '24AAAAA0000A1Z5', '1 Test Road, Ahmedabad', '24')$$, 'UPI settings');
select tests.lives($$select public.set_upi_trial_enabled(true)$$, 'UPI on');
reset role;
update public.enrolments set status = 'withdrawn' where participant_id = current_setting('test.me')::uuid;
update public.upi_trial_prices set active = true where programme_id = current_setting('test.pf')::uuid;
select tests.authenticate_as('participant@stdp.test');
select tests.throws(format($$select public.upi_trial_create_order('%s', '24')$$, current_setting('test.pf')), 'a UPI order for a free partner course is refused', '23514');
reset role;

-- ending and term
select tests.authenticate_as('orgadmin@stdp.test');
select tests.throws(format($$select public.end_partnership_student('%s', 'no')$$, current_setting('test.req')), 'ending needs a reason', '22023');
select tests.lives(format($$select public.end_partnership_student('%s', 'Left the university')$$, current_setting('test.req')), 'the administrator ends it');
reset role;
select tests.ok(private.course_free_reason(current_setting('test.me')::uuid, current_setting('test.pf')::uuid) is null, 'an ended link is no longer free');

-- rotating the code
select tests.authenticate_as('orgadmin@stdp.test');
select tests.throws(format($$select public.rotate_partnership_code('%s')$$, current_setting('test.pt')), 'only partnership managers rotate a code', '42501');
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select tests.ok(public.rotate_partnership_code(current_setting('test.pt')::uuid) <> current_setting('test.code'), 'a new code is issued');
reset role;
select tests.authenticate_as('unistudent@stdp.test');
select tests.throws(format($$select public.join_partnership('%s')$$, current_setting('test.code')), 'the old code no longer works', '22023');
reset role;

rollback;
