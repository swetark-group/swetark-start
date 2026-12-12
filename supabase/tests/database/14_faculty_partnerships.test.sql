-- Faculty (M06) and partnerships (M07) — proposed designs PD-06 / PD-07
begin;
select tests.authenticate_as('orgadmin@stdp.test');
insert into public.master_data_records (type_id, name) values (tests.md_type_id('skill'), 'Teach skill T');
select public.master_data_transition(tests.md_id('Teach skill T'), 'under_review', null);
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select public.master_data_transition(tests.md_id('Teach skill T'), 'approved', null);
select tests.lives($$insert into public.programmes (code, name, status) values ('PRG-FAC', 'Faculty programme', 'published')$$, 'programme');
select tests.lives($$insert into public.courses (programme_id, title) select id, 'Teachable course' from public.programmes where code = 'PRG-FAC'$$, 'course');
select tests.lives($$insert into public.partnerships (organisation_id, partnership_type, status) select id, 'university', 'active' from public.organisations where org_code = 'DEMO-UNIVERSITY'$$, 'a partnership is created');
select tests.throws($$insert into public.partnerships (organisation_id, partnership_type) select id, 'university' from public.organisations where org_code = 'DEMO-UNIVERSITY'$$, 'a second open partnership of the same type is refused', '23505');
select tests.throws($$insert into public.partnerships (organisation_id, partnership_type, starts_on, ends_on) select id, 'corporate', '2027-02-01', '2027-01-01' from public.organisations where org_code = 'DEMO-UNIVERSITY'$$, 'the end date cannot precede the start', '23514');
select tests.lives($$insert into public.partnership_programmes (partnership_id, programme_id) select pt.id, pr.id from public.partnerships pt, public.programmes pr where pr.code = 'PRG-FAC'$$, 'a partnership is linked to a programme');
reset role;

select tests.authenticate_as('orgadmin@stdp.test');
select tests.ok((select count(*) from public.partnerships) = 0, 'another organisation''s administrator cannot see the partnership');
select tests.throws($$insert into public.partnerships (organisation_id, partnership_type) select id, 'corporate' from public.organisations limit 1$$, 'an organisation administrator cannot create partnerships', '42501');
reset role;
select tests.authenticate_as('uniadmin@stdp.test');
select tests.ok((select count(*) from public.partnerships) = 1, 'the partner''s own administrator sees the partnership');
select tests.ok(tests.denied_or_no_rows($$update public.partnerships set status = 'ended'$$), 'but cannot change it');
reset role;

-- faculty application
select tests.authenticate_as('participant@stdp.test');
select tests.lives($$select public.apply_as_faculty('trainer', 'Data trainer', 'Ten years of teaching')$$, 'a participant applies as faculty');
select tests.throws($$select public.apply_as_faculty('faculty', 'Again', null)$$, 'a duplicate application is refused', '23505');
select tests.throws($$update public.faculty_profiles set status = 'active'$$, 'status cannot be set directly', '42501');
select tests.lives($$update public.faculty_profiles set headline = 'Senior data trainer'$$, 'the applicant edits their headline');
select tests.throws($$select public.decide_faculty(auth.uid(), 'approve', null)$$, 'a participant cannot decide', '42501');
select tests.lives(format($$insert into public.faculty_skills (user_id, skill_id) values (auth.uid(), '%s')$$, tests.md_id('Teach skill T')), 'faculty declare a skill they teach');
select tests.throws($$select public.allocate_faculty((select id from public.courses limit 1), auth.uid(), 'lead')$$, 'a participant cannot allocate', '42501');
reset role;

select tests.authenticate_as('superadmin@stdp.test');
select tests.ok(exists (select 1 from public.notifications where kind = 'faculty.applied'), 'administrators are notified of the application');
select tests.throws(format($$select public.allocate_faculty((select id from public.courses where title = 'Teachable course'), '%s', 'lead')$$, tests.user_id('participant@stdp.test')), 'a pending applicant cannot be allocated', '23514');
select tests.throws(format($$select public.decide_faculty('%s', 'reject', 'no')$$, tests.user_id('participant@stdp.test')), 'a rejection needs a reason', '22023');
select tests.throws(format($$select public.decide_faculty('%s', 'approve', null)$$, tests.user_id('participant@stdp.test')), 'a Trainer application cannot be approved without an Academy certificate (PD-06.2)', '23514');
reset role;
update public.faculty_profiles set tier = 'faculty' where user_id = tests.user_id('participant@stdp.test');
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives(format($$select public.decide_faculty('%s', 'approve', null)$$, tests.user_id('participant@stdp.test')), 'a faculty administrator approves');
select tests.throws(format($$select public.decide_faculty('%s', 'approve', null)$$, tests.user_id('participant@stdp.test')), 'the same application cannot be approved twice', '23514');
select tests.lives(format($$select public.allocate_faculty((select id from public.courses where title = 'Teachable course'), '%s', 'lead')$$, tests.user_id('participant@stdp.test')), 'active faculty are allocated to a course');
select tests.throws(format($$select public.allocate_faculty((select id from public.courses where title = 'Teachable course'), '%s', 'lead')$$, tests.user_id('participant@stdp.test')), 'a duplicate allocation is refused', '23505');
select tests.lives(format($$select public.set_faculty_partnership('%s', (select id from public.partnerships limit 1))$$, tests.user_id('participant@stdp.test')), 'faculty are marked as visiting from an active partnership');
reset role;

select tests.authenticate_as('unistudent@stdp.test');
select tests.ok((select count(*) from public.faculty_profiles) = 1, 'active faculty are visible in the directory');
select tests.ok((select count(*) from public.faculty_allocations) = 0, 'allocations are not visible to others');
reset role;
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select count(*) from public.faculty_allocations) = 1, 'faculty see their own allocation');
select tests.ok(exists (select 1 from public.notifications where kind = 'faculty.allocated'), 'and were notified');
reset role;

select tests.authenticate_as('superadmin@stdp.test');
select tests.lives(format($$select public.decide_faculty('%s', 'suspend', 'Under review')$$, tests.user_id('participant@stdp.test')), 'suspension');
select tests.ok((select status from public.faculty_allocations limit 1) = 'inactive', 'suspension ends active allocations (history kept)');
reset role;
select tests.authenticate_as('unistudent@stdp.test');
select tests.ok((select count(*) from public.faculty_profiles) = 0, 'suspended faculty leave the directory');
reset role;
rollback;
