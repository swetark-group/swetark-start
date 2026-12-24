-- Rights review of 24 Dec 2026 (PD-01.12, proposed)
begin;
select set_config('test.org', (select id::text from public.organisations where org_code = 'STDP-PARTICIPANTS'), false);

-- ------------------------------------------------------------------ catalogue
select tests.ok((select count(*) = 3 from public.permissions where code in ('certification.design.manage', 'certification.revoke', 'faculty.participants.read') and not is_privileged), 'three new rights exist and none is sensitive');
select tests.ok((select array_agg(r.code order by r.code) = array['group_admin', 'learning_admin', 'super_admin']
                   from public.role_permissions rp join public.roles r on r.id = rp.role_id join public.permissions p on p.id = rp.permission_id where p.code = 'certification.design.manage'), 'design: super, group and learning administrators');
select tests.ok((select array_agg(r.code order by r.code) = array['group_admin', 'learning_admin', 'super_admin']
                   from public.role_permissions rp join public.roles r on r.id = rp.role_id join public.permissions p on p.id = rp.permission_id where p.code = 'certification.revoke'), 'revoke: super, group and learning administrators');
select tests.ok((select array_agg(r.code order by r.code) = array['faculty', 'group_admin', 'super_admin']
                   from public.role_permissions rp join public.roles r on r.id = rp.role_id join public.permissions p on p.id = rp.permission_id where p.code = 'faculty.participants.read'), 'participants: faculty plus super and group administrators');
select tests.ok((select array_agg(r.code) = array['super_admin'] from public.role_permissions rp join public.roles r on r.id = rp.role_id join public.permissions p on p.id = rp.permission_id where p.code = 'commercial.shared_rates.manage'), 'only the Super Administrator sets rates shared by every organisation');
select tests.ok((select count(*) = 2 from public.role_permissions rp join public.roles r on r.id = rp.role_id join public.permissions p on p.id = rp.permission_id
                  where r.code = 'finance_officer' and p.code in ('commercial.workspace.access', 'commercial.credit.approve')), 'the Finance Officer took over the commercial workspace and refund approval');
select tests.ok((select count(*) = 4 from public.roles where code in ('assessor', 'auditor', 'certification_officer', 'commercial_admin') and status = 'inactive'), 'four roles are retired');
select tests.ok((select count(*) = 0 from public.roles where code in ('super_admin', 'group_admin', 'organisation_admin', 'programme_admin', 'learning_admin', 'finance_officer', 'faculty', 'participant', 'student', 'employer') and status <> 'active'), 'the roles kept are still active');

-- ------------------------------------------------------------------ fixtures (as the database owner)
insert into public.programmes (code, name, status) values ('PRG-RRR', 'Rights review programme', 'published');
insert into public.courses (programme_id, title) select id, 'Rights review course' from public.programmes where code = 'PRG-RRR';
insert into public.courses (programme_id, title) select id, 'Not mine' from public.programmes where code = 'PRG-RRR';
insert into public.faculty_profiles (user_id, organisation_id, tier, status, headline)
  values (tests.user_id('faculty@stdp.test'), current_setting('test.org')::uuid, 'faculty', 'active', 'Synthetic faculty');
insert into public.faculty_allocations (course_id, faculty_id, role)
  select id, tests.user_id('faculty@stdp.test'), 'lead' from public.courses where title = 'Rights review course';
insert into public.enrolments (programme_id, participant_id, organisation_id, status)
  select id, tests.user_id('participant@stdp.test'), current_setting('test.org')::uuid, 'active' from public.programmes where code = 'PRG-RRR';
insert into public.certificates (certificate_number, participant_id, enrolment_id, programme_id, organisation_id, issued_by, valid_until)
  select 'STDP-2027-900001', e.participant_id, e.id, e.programme_id, e.organisation_id, tests.user_id('superadmin@stdp.test'), null from public.enrolments e limit 1;
-- the verification officer gets the Learning Administrator role for part of this test
insert into public.membership_roles (membership_id, role_id) values (tests.membership_id('verifier@stdp.test', 'STDP-PARTICIPANTS'), tests.role_id('learning_admin'));

-- ------------------------------------------------------------------ faculty sees participants of own courses
select tests.authenticate_as('faculty@stdp.test');
select tests.ok((select count(*) = 1 and bool_and(enrolled_count = 1) from public.faculty_my_courses()), 'faculty lists the course they are allocated to with its head count');
select tests.ok((select count(*) = 1 and bool_and(participant_name = 'Synthetic Participant' and course_status = 'not_started')
                   from public.faculty_course_participants((select id from public.courses where title = 'Rights review course'))), 'faculty see the enrolled participant and progress');
select tests.ok((select not exists (select 1 from information_schema.columns where table_name = 'faculty_course_participants')) and
                (select count(*) = 6 from pg_proc p, unnest(p.proargnames) n where p.proname = 'faculty_course_participants' and n in ('enrolment_id', 'participant_name', 'stdp_id', 'enrolment_status', 'course_status', 'last_recorded')),
                'no e-mail or phone is returned');
select tests.throws(format($$select * from public.faculty_course_participants('%s')$$, (select id from public.courses where title = 'Not mine')), 'faculty cannot see a course they are not allocated to', '42501');
reset role;

select tests.authenticate_as('participant@stdp.test');
select tests.throws($$select * from public.faculty_course_participants((select id from public.courses where title = 'Rights review course'))$$, 'a participant cannot', '42501');
reset role;

-- ------------------------------------------------------------------ certificates: revoke and design
select tests.authenticate_as('orgadmin@stdp.test');
select tests.throws($$select public.revoke_certificate((select id from public.certificates where certificate_number = 'STDP-2027-900001'), 'Not allowed to do this')$$, 'an organisation administrator cannot revoke', '42501');
reset role;

select tests.authenticate_as('verifier@stdp.test');
select tests.ok((select count(*) = 1 from public.certificates where certificate_number = 'STDP-2027-900001'), 'the Learning Administrator can see certificates');
select tests.lives($$select public.save_certificate_design((select id from public.certificate_designs where is_default), 'Royal Prestige', 'Edited by the Learning Administrator', image_path, image_width, image_height, layout) from public.certificate_designs where is_default$$, 'the Learning Administrator edits a certificate design');
select tests.lives($$select public.revoke_certificate((select id from public.certificates where certificate_number = 'STDP-2027-900001'), 'Issued in error for the test')$$, 'the Learning Administrator revokes a certificate');
select tests.throws($$select public.revoke_certificate((select id from public.certificates where certificate_number = 'STDP-2027-900001'), 'Revoking a second time')$$, 'it cannot be revoked twice', '23514');
select tests.throws($$select public.issue_certificate((select id from public.enrolments limit 1), null)$$, 'but cannot issue by hand', '42501');
reset role;

-- take the role away again: the same person can no longer design or revoke
update public.membership_roles set status = 'revoked', revoked_at = now(), revocation_reason = 'Synthetic test end'
 where membership_id = tests.membership_id('verifier@stdp.test', 'STDP-PARTICIPANTS') and role_id = tests.role_id('learning_admin');
select tests.authenticate_as('verifier@stdp.test');
select tests.throws($$select public.set_default_certificate_design((select id from public.certificate_designs where is_default))$$, 'without the role the design right is gone', '42501');
reset role;

select tests.authenticate_as('superadmin@stdp.test');
select tests.lives($$select public.set_default_certificate_design((select id from public.certificate_designs where is_default))$$, 'the super administrator keeps the design right');
reset role;
rollback;
