-- M06 faculty levels and Faculty Academy — proposed design PD-06.2
begin;
select tests.authenticate_as('faculty@stdp.test');
select public.apply_as_faculty('faculty', 'Test faculty', null);
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select public.decide_faculty(tests.user_id('faculty@stdp.test'), 'approve', null);
reset role;
select tests.authenticate_as('faculty@stdp.test');
select tests.ok((select tier = 'faculty' and status = 'active' from public.faculty_profiles where user_id = auth.uid()), 'fixture: faculty user is active at Faculty level');
select tests.throws($$select public.set_faculty_tier(auth.uid(), 'trainer', 'I deserve it please')$$, 'no self-promotion', '42501');
reset role;
select tests.authenticate_as('participant@stdp.test');
select tests.throws($$select public.set_faculty_academy((select id from public.programmes limit 1), true)$$, 'participants cannot flag Academy programmes', '42501');
reset role;
insert into public.programmes (code, name, status) values ('PRG-F', 'Some programme', 'published');
select tests.authenticate_as('superadmin@stdp.test');
select tests.throws($$select public.set_faculty_tier((select user_id from public.faculty_profiles where status = 'active' limit 1), 'trainer', 'abc')$$, 'a reason is required', '22023');
select tests.throws($$select public.set_faculty_tier((select user_id from public.faculty_profiles where status = 'active' limit 1), 'trainer', 'Completed training')$$, 'Trainer level needs an Academy certificate', '23514');
select tests.lives($$select public.set_faculty_tier((select user_id from public.faculty_profiles where status = 'active' limit 1), 'mentor', 'Appointed as mentor')$$, 'mentor level has no Academy requirement');
select tests.lives($$select public.set_faculty_academy((select id from public.programmes where code = 'PRG-F'), true)$$, 'a programme is flagged as Academy');
reset role;
-- Give the faculty user a valid Academy certificate (as the database owner, standing in for issuance).
insert into public.programmes (code, name, status, is_faculty_academy) values ('TTT', 'Train-the-Trainer', 'published', true);
select tests.authenticate_as('faculty@stdp.test');
select public.request_enrolment((select id from public.programmes where code = 'TTT'));
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select public.decide_enrolment((select id from public.enrolments where programme_id = (select id from public.programmes where code = 'TTT')), true, null);
reset role;
insert into public.certificates (certificate_number, participant_id, enrolment_id, programme_id, organisation_id, issued_by)
select 'STDP-2026-900002', e.participant_id, e.id, e.programme_id, e.organisation_id, '00000000-0000-4000-a000-000000000001'
from public.enrolments e where e.programme_id = (select id from public.programmes where code = 'TTT');
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives($$select public.set_faculty_tier((select user_id from public.faculty_profiles where status = 'active' limit 1), 'master_trainer', 'Academy complete')$$, 'Master Trainer is allowed with the certificate');
select tests.ok((select count(*) from public.faculty_tier_history where to_tier = 'master_trainer') = 1, 'the change is recorded');
select tests.throws($$select public.set_faculty_tier((select user_id from public.faculty_profiles where status = 'active' limit 1), 'master_trainer', 'again for test')$$, 'no change to the same level', '23514');
reset role;
rollback;
