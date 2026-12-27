-- Employer and opportunities (M12) — proposed design PD-12
begin;
-- synthetic employer organisation with one recruiter (set up as the database owner)
insert into public.organisations (org_code, name, organisation_type, parent_organisation_id)
  select 'EMP-TEST', 'Synthetic Employer', 'employer', id from public.organisations where is_root;
select private.grant_membership_role(tests.user_id('verifier@stdp.test'), (select id from public.organisations where org_code = 'EMP-TEST'),
  (select id from public.roles where code = 'recruiter'), null);
insert into public.organisations (org_code, name, organisation_type, parent_organisation_id)
  select 'EMP-OTHER', 'Other Employer', 'employer', id from public.organisations where is_root;

select set_config('test.emp', (select id::text from public.organisations where org_code = 'EMP-TEST'), false),
       set_config('test.other', (select id::text from public.organisations where org_code = 'EMP-OTHER'), false),
       set_config('test.uni', (select id::text from public.organisations where org_code = 'DEMO-UNIVERSITY'), false);

select tests.authenticate_as('orgadmin@stdp.test');
insert into public.master_data_records (type_id, name) values (tests.md_type_id('skill'), 'Employer skill E');
select public.master_data_transition(tests.md_id('Employer skill E'), 'under_review', null);
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select public.master_data_transition(tests.md_id('Employer skill E'), 'approved', null);
reset role;

-- recruiter posts an opportunity
select tests.authenticate_as('verifier@stdp.test');
select tests.lives($$insert into public.opportunities (organisation_id, title, working_mode) select current_setting('test.emp')::uuid, 'Data analyst', 'hybrid'$$, 'a recruiter posts an opportunity (draft)');
select tests.throws($$insert into public.opportunities (organisation_id, title) select current_setting('test.other')::uuid, 'Not mine'$$, 'but not for another employer', '42501');
select tests.throws($$insert into public.opportunities (organisation_id, title) select current_setting('test.uni')::uuid, 'Not employer'$$, 'and only employer organisations can post', '23514');
select tests.lives(format($$insert into public.opportunity_skills (opportunity_id, skill_id, required_level) select id, '%s', 3 from public.opportunities where title = 'Data analyst'$$, tests.md_id('Employer skill E')), 'the opportunity requires skill E at level 3');
select tests.lives($$update public.opportunities set status = 'open' where title = 'Data analyst'$$, 'and is opened');
reset role;

select tests.authenticate_as('participant@stdp.test');
select tests.ok((select count(*) from public.opportunities) = 1, 'participants see open opportunities');
select tests.ok((select count(*) from public.talent_consents) = 0, 'no consent has been given yet');
select tests.throws($$select * from public.talent_candidates((select id from public.opportunities limit 1))$$, 'a participant cannot search talent', '42501');
select tests.lives(format($$select public.claim_skill('%s', null)$$, tests.md_id('Employer skill E')), 'and claims skill E');
select tests.lives($$select public.set_skill_level((select id from public.passport_skills where status = 'current' limit 1), 4::smallint)$$, 'at level 4 (self-declared)');
reset role;

select tests.authenticate_as('verifier@stdp.test');
select tests.ok((select count(*) from public.talent_candidates((select id from public.opportunities limit 1))) = 0, 'without consent the employer sees no candidates');
select tests.throws(format($$select * from public.candidate_match_detail((select id from public.opportunities limit 1), '%s')$$, tests.user_id('participant@stdp.test')), 'and no detail', '42501');
reset role;

select tests.authenticate_as('participant@stdp.test');
select tests.throws($$select public.grant_talent_consent(current_setting('test.uni')::uuid)$$, 'consent can only go to an employer organisation', '23514');
select tests.lives($$select public.grant_talent_consent(current_setting('test.emp')::uuid)$$, 'the participant consents to the employer');
reset role;

select tests.authenticate_as('verifier@stdp.test');
select tests.ok((select count(*) from public.talent_candidates((select id from public.opportunities limit 1))) = 1, 'the consented participant appears without having stated availability');
select tests.ok((select availability is null and not availability_stale from public.talent_candidates((select id from public.opportunities limit 1))), 'and nothing is claimed about their availability');
select tests.ok((select skills_met || '/' || skills_required || ' ' || skills_verified || ' ' || match_percent from public.talent_candidates((select id from public.opportunities limit 1))) = '1/1 0 100', 'matched on self-declared level 4 ≥ 3, not counted as verified');
select tests.ok((select candidate_level from public.candidate_match_detail((select id from public.opportunities limit 1), tests.user_id('participant@stdp.test'))) = 4, 'the detail shows only the required skill');
select tests.ok(not private.has_permission('passport.read', current_setting('test.emp')::uuid) and not private.has_permission('documents.read', current_setting('test.emp')::uuid), 'the recruiter role in the employer organisation grants no passport or document access there');
reset role;

-- unavailable participants are not shown
select tests.authenticate_as('participant@stdp.test');
select public.set_my_availability('unavailable', null, null);
reset role;
select tests.authenticate_as('verifier@stdp.test');
select tests.ok((select count(*) from public.talent_candidates((select id from public.opportunities limit 1))) = 0, 'an unavailable participant is not shown');
reset role;
select tests.authenticate_as('participant@stdp.test');
select public.set_my_availability('immediate', null, null);
select tests.lives($$select public.withdraw_talent_consent(current_setting('test.emp')::uuid)$$, 'consent is withdrawn');
select tests.ok((select count(*) from public.talent_consents where status = 'withdrawn') = 1, 'and the history is kept');
reset role;
select tests.authenticate_as('verifier@stdp.test');
select tests.ok((select count(*) from public.talent_candidates((select id from public.opportunities limit 1))) = 0, 'withdrawn consent hides the participant again');
reset role;

-- applications
select tests.authenticate_as('participant@stdp.test');
select tests.lives($$select public.apply_to_opportunity((select id from public.opportunities limit 1))$$, 'the participant applies');
select tests.throws($$select public.apply_to_opportunity((select id from public.opportunities limit 1))$$, 'a duplicate application is refused', '23505');
select tests.ok((select count(*) from public.talent_consents where status = 'active' and source = 'application') = 1, 'applying creates consent for that employer');
select tests.throws($$select public.decide_application((select id from public.applications limit 1), 'shortlisted', null)$$, 'a participant cannot decide', '42501');
reset role;
select tests.authenticate_as('verifier@stdp.test');
select tests.ok(exists (select 1 from public.notifications where kind = 'application.received'), 'the employer is notified');
select tests.throws($$select public.decide_application((select id from public.applications limit 1), 'placed', null)$$, 'an application cannot skip stages', '23514');
select tests.lives($$select public.decide_application((select id from public.applications limit 1), 'shortlisted', null)$$, 'shortlisting');
select tests.throws($$select public.decide_application((select id from public.applications limit 1), 'rejected', 'no')$$, 'a rejection needs a reason', '22023');
select tests.lives($$select public.decide_application((select id from public.applications limit 1), 'offered', null)$$, 'offer');
reset role;
select tests.authenticate_as('participant@stdp.test');
select tests.ok(exists (select 1 from public.notifications where kind = 'application.decided'), 'the participant is told');
select tests.lives($$select public.withdraw_application((select id from public.applications limit 1))$$, 'the participant withdraws');
reset role;

select tests.authenticate_as('unistudent@stdp.test');
select tests.ok((select count(*) from public.applications) = 0 and (select count(*) from public.talent_consents) = 0, 'other people see no applications or consents');
reset role;
select tests.authenticate_as('uniadmin@stdp.test');
select tests.ok((select count(*) from public.applications) = 0, 'an unrelated organisation administrator sees no applications');
reset role;
rollback;
