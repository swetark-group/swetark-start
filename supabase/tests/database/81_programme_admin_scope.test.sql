-- Programme Administrator limited to assigned programmes (PD-01.13, proposed)
begin;

-- ------------------------------------------------------------------ catalogue and table security
select tests.ok((select array_agg(r.code) = array['super_admin'] and bool_and(p.is_privileged)
                   from public.role_permissions rp join public.roles r on r.id = rp.role_id join public.permissions p on p.id = rp.permission_id
                  where p.code = 'programme.assign'), 'only the Super Administrator may assign programmes, and it is a sensitive right');
select tests.ok((select relrowsecurity from pg_class where oid = 'public.programme_assignments'::regclass), 'assignments have row level security');
select tests.ok((select count(*) = 0 from information_schema.role_table_grants where table_name = 'programme_assignments' and grantee in ('anon', 'authenticated')),
                'no direct access to assignments');

-- ------------------------------------------------------------------ fixtures (as the database owner)
insert into public.programmes (code, name, status) values ('PRG-SCA', 'Scope programme A', 'published'), ('PRG-SCB', 'Scope programme B', 'published');
select set_config('test.a', (select id::text from public.programmes where code = 'PRG-SCA'), false);
select set_config('test.b', (select id::text from public.programmes where code = 'PRG-SCB'), false);
select set_config('test.org', (select id::text from public.organisations where org_code = 'STDP-PARTICIPANTS'), false);
insert into public.enrolments (programme_id, participant_id, organisation_id, status)
  values (current_setting('test.a')::uuid, tests.user_id('participant@stdp.test'), current_setting('test.org')::uuid, 'active'),
         (current_setting('test.b')::uuid, tests.user_id('participant@stdp.test'), current_setting('test.org')::uuid, 'active');
-- the verification officer is made Programme Administrator, the faculty member Learning Administrator
insert into public.membership_roles (membership_id, role_id) values
  (tests.membership_id('verifier@stdp.test', 'STDP-PARTICIPANTS'), tests.role_id('programme_admin')),
  (tests.membership_id('faculty@stdp.test', 'STDP-PARTICIPANTS'), tests.role_id('learning_admin'));

-- ------------------------------------------------------------------ nothing assigned yet
select tests.authenticate_as('verifier@stdp.test');
select tests.ok(not private.has_unscoped_permission('learning.manage', null), 'a Programme Administrator holds no unrestricted right');
select tests.ok(private.has_permission('learning.manage', null), 'but does hold the right in general');
select tests.throws($$select public.set_progress_policy(current_setting('test.a')::uuid, 60, 30, 10)$$, 'without an assignment nothing can be changed', '42501');
select tests.throws($$select public.create_exam_chapter(current_setting('test.a')::uuid, 'Not yet')$$, 'nor can chapters be created', '42501');
select tests.ok((select count(*) = 0 from public.enrolments where programme_id in (current_setting('test.a')::uuid, current_setting('test.b')::uuid)), 'enrolments of unassigned programmes are not visible');
select tests.ok((select count(*) >= 2 from public.programmes where code in ('PRG-SCA', 'PRG-SCB')), 'the list of programmes is visible');
select tests.throws($$select public.assign_programme(tests.user_id('verifier@stdp.test'), current_setting('test.a')::uuid)$$, 'a Programme Administrator cannot assign themselves', '42501');
select tests.throws($$select * from public.programme_admin_overview()$$, 'nor open the assignment list', '42501');
reset role;

-- ------------------------------------------------------------------ the Super Administrator assigns
select tests.authenticate_as('orgadmin@stdp.test');
select tests.throws($$select public.assign_programme(tests.user_id('verifier@stdp.test'), current_setting('test.a')::uuid)$$, 'an organisation administrator cannot assign', '42501');
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select tests.throws($$select public.assign_programme(tests.user_id('orgadmin@stdp.test'), current_setting('test.a')::uuid)$$, 'only Programme Administrators can be assigned', '23514');
select tests.throws($$select public.assign_programme(tests.user_id('verifier@stdp.test'), gen_random_uuid())$$, 'the programme must exist', 'P0002');
select tests.lives($$select public.assign_programme(tests.user_id('verifier@stdp.test'), current_setting('test.a')::uuid)$$, 'a programme is assigned');
select tests.ok(public.assign_programme(tests.user_id('verifier@stdp.test'), current_setting('test.a')::uuid) = public.assign_programme(tests.user_id('verifier@stdp.test'), current_setting('test.a')::uuid), 'assigning twice keeps one assignment');
select tests.ok((select count(*) = 1 from public.programme_admin_overview() where user_id = tests.user_id('verifier@stdp.test') and programme_name = 'Scope programme A'), 'the overview lists it');
select tests.ok((select bool_or(unrestricted) from public.my_programme_assignments()), 'the Super Administrator is shown as unrestricted');
reset role;

-- ------------------------------------------------------------------ the Programme Administrator acts on the assigned programme only
select tests.authenticate_as('verifier@stdp.test');
select tests.lives($$select public.set_progress_policy(current_setting('test.a')::uuid, 60, 30, 10)$$, 'a policy is set on the assigned programme');
select tests.lives($$select public.create_exam_chapter(current_setting('test.a')::uuid, 'Chapter in A')$$, 'a chapter is created in the assigned programme');
select tests.throws($$select public.set_progress_policy(current_setting('test.b')::uuid, 60, 30, 10)$$, 'a policy cannot be set on another programme', '42501');
select tests.throws($$select public.create_exam_chapter(current_setting('test.b')::uuid, 'Chapter in B')$$, 'nor a chapter created', '42501');
select tests.ok((select count(*) = 1 from public.enrolments where programme_id = current_setting('test.a')::uuid), 'enrolments of the assigned programme are visible');
select tests.ok((select count(*) = 0 from public.enrolments where programme_id = current_setting('test.b')::uuid), 'enrolments of another programme stay hidden');
select tests.ok((select count(*) = 1 from public.exam_chapters where programme_id = current_setting('test.a')::uuid), 'chapters of the assigned programme are visible');
update public.programmes set description = 'Edited by the Programme Administrator' where id = current_setting('test.a')::uuid;
select tests.ok((select description = 'Edited by the Programme Administrator' from public.programmes where id = current_setting('test.a')::uuid), 'the assigned programme can be edited');
update public.programmes set description = 'Should not change' where id = current_setting('test.b')::uuid;
select tests.ok((select description is distinct from 'Should not change' from public.programmes where id = current_setting('test.b')::uuid), 'another programme cannot be edited');
select tests.ok((select count(*) = 1 and bool_and(programme_name = 'Scope programme A' and not unrestricted) from public.my_programme_assignments()), 'the person sees their own assignment');
reset role;

-- ------------------------------------------------------------------ a programme the Programme Administrator creates is assigned to them
select tests.authenticate_as('verifier@stdp.test');
insert into public.programmes (code, name, status) values ('PRG-SCC', 'Created by the Programme Administrator', 'draft');
select tests.ok((select count(*) = 1 from public.my_programme_assignments() where programme_name = 'Created by the Programme Administrator'), 'the creator is assigned automatically');
select tests.lives($$select public.set_progress_policy((select id from public.programmes where code = 'PRG-SCC'), 60, 30, 10)$$, 'and can act on it');
reset role;
select tests.ok((select source = 'created' from public.programme_assignments where programme_id = (select id from public.programmes where code = 'PRG-SCC')), 'the assignment records that it came from creating');

-- ------------------------------------------------------------------ other roles keep what they had
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives($$select public.set_progress_policy(current_setting('test.b')::uuid, 60, 30, 10)$$, 'the Super Administrator is not restricted');
reset role;
select tests.ok((select count(*) = 0 from public.programme_assignments where programme_id = current_setting('test.b')::uuid), 'and no assignment was created for them');
select tests.authenticate_as('faculty@stdp.test');
select tests.ok(private.has_unscoped_permission('learning.manage', null), 'a Learning Administrator holds the right without restriction');
select tests.lives($$select public.set_progress_policy(current_setting('test.a')::uuid, 60, 30, 10)$$, 'and can act on any programme');
select tests.lives($$select public.set_progress_policy(current_setting('test.b')::uuid, 60, 30, 10)$$, 'including programmes nobody is assigned to');
select tests.ok((select count(*) = 2 from public.enrolments where programme_id in (current_setting('test.a')::uuid, current_setting('test.b')::uuid)), 'and sees enrolments of all of them');
reset role;

-- ------------------------------------------------------------------ ending an assignment
select set_config('test.asg', (select id::text from public.programme_assignments where programme_id = current_setting('test.a')::uuid and status = 'active'), false);
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives($$select public.end_programme_assignment(current_setting('test.asg')::uuid)$$, 'an assignment is ended');
select tests.throws($$select public.end_programme_assignment(current_setting('test.asg')::uuid)$$, 'it cannot be ended twice', 'P0002');
reset role;
select tests.ok((select count(*) = 1 from public.programme_assignments where programme_id = current_setting('test.a')::uuid and status = 'ended' and ended_at is not null and ended_by is not null), 'the ended assignment is kept with who and when');
select tests.authenticate_as('verifier@stdp.test');
select tests.throws($$select public.set_progress_policy(current_setting('test.a')::uuid, 60, 30, 10)$$, 'after the end the access is gone', '42501');
select tests.ok((select count(*) = 0 from public.enrolments where programme_id = current_setting('test.a')::uuid), 'and so is the view of its enrolments');
reset role;

-- ------------------------------------------------------------------ audit
select tests.ok((select count(*) >= 2 from public.audit_events where table_name = 'programme_assignments'), 'assignments are audited');

rollback;
