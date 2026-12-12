-- Skill and competency intelligence (PD-04)
begin;
select tests.authenticate_as('orgadmin@stdp.test');
insert into public.master_data_records (type_id, name) values
  (tests.md_type_id('skill'), 'Comp skill A'), (tests.md_type_id('skill'), 'Comp skill B'),
  (tests.md_type_id('skill'), 'Comp skill C'), (tests.md_type_id('job_role'), 'Comp role');
select public.master_data_transition(tests.md_id(n), 'under_review', null) from unnest(array['Comp skill A','Comp skill B','Comp skill C','Comp role']) n;
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select public.master_data_transition(tests.md_id(n), 'approved', null) from unnest(array['Comp skill A','Comp skill B','Comp skill C','Comp role']) n;

select tests.lives(format($$insert into public.competency_frameworks (code, name, job_role_id) values ('FW-ANALYST', 'Analyst', '%s')$$, tests.md_id('Comp role')),
  'a platform administrator creates a framework for an approved job role');
select tests.throws($$insert into public.competency_frameworks (code, name) values ('bad code', 'x')$$, 'framework code format is enforced', '23514');
select tests.lives(format($$insert into public.competency_requirements (framework_id, skill_id, required_level, weight)
   select id, '%s', 3, 3 from public.competency_frameworks where code = 'FW-ANALYST'$$, tests.md_id('Comp skill A')), 'requirement A (level 3)');
select tests.lives(format($$insert into public.competency_requirements (framework_id, skill_id, required_level, weight)
   select id, '%s', 2, 1 from public.competency_frameworks where code = 'FW-ANALYST'$$, tests.md_id('Comp skill B')), 'requirement B (level 2)');
select tests.lives(format($$insert into public.competency_requirements (framework_id, skill_id, required_level, weight)
   select id, '%s', 4, 2 from public.competency_frameworks where code = 'FW-ANALYST'$$, tests.md_id('Comp skill C')), 'requirement C (level 4)');
select tests.throws(format($$insert into public.competency_requirements (framework_id, skill_id, required_level)
   select id, '%s', 3 from public.competency_frameworks where code = 'FW-ANALYST'$$, tests.md_id('Comp skill A')), 'a skill appears once per framework', '23505');
select tests.throws(format($$insert into public.competency_requirements (framework_id, skill_id, required_level)
   select id, '%s', 9 from public.competency_frameworks where code = 'FW-ANALYST'$$, tests.md_id('Comp role')), 'a job role cannot be a required skill', '23514');
select tests.throws(format($$insert into public.skill_relations (skill_id, related_skill_id, relation) values ('%s', '%s', 'related')$$,
   tests.md_id('Comp skill A'), tests.md_id('Comp skill A')), 'a skill cannot relate to itself', '23514');
select tests.lives(format($$insert into public.skill_relations (skill_id, related_skill_id, relation) values ('%s', '%s', 'prerequisite')$$,
   tests.md_id('Comp skill B'), tests.md_id('Comp skill A')), 'a prerequisite relation is stored');
select tests.throws($$update public.competency_frameworks set code = 'CHANGED'$$, 'a framework code is permanent', '42501');
reset role;

select tests.authenticate_as('orgadmin@stdp.test');
select tests.throws($$insert into public.competency_frameworks (code, name) values ('FW-ORG', 'Org framework')$$,
  'an organisation administrator cannot create frameworks', '42501');
select tests.ok((select count(*) from public.competency_frameworks) = 1, 'frameworks are readable by signed-in people');
reset role;

-- gap analysis
select tests.authenticate_as('participant@stdp.test');
select public.claim_skill(tests.md_id('Comp skill A'), null);
select public.claim_skill(tests.md_id('Comp skill B'), null);
select public.set_skill_level((select id from public.passport_skills where skill_id = tests.md_id('Comp skill A')), 2::smallint);
select public.set_skill_level((select id from public.passport_skills where skill_id = tests.md_id('Comp skill B')), 2::smallint);
select tests.throws($$select public.set_skill_level((select id from public.passport_skills limit 1), 7::smallint)$$, 'level must be 1 to 5', '22023');
select tests.ok(
  (select string_agg(skill_name || ':' || gap_status, ',' order by skill_name) from public.my_competency_gaps((select id from public.competency_frameworks where code = 'FW-ANALYST')))
  = 'Comp skill A:below,Comp skill B:met_self_declared,Comp skill C:missing',
  'gaps: below, met (self-declared) and missing are distinguished');
reset role;

select tests.authenticate_as('verifier@stdp.test');
select tests.lives(format($$select public.record_passport_verification(null, '%s', 'claim', 'document_verified', 'verified', null)$$,
  (select id from public.passport_skills where skill_id = tests.md_id('Comp skill B'))), 'skill B is verified');
reset role;
select tests.authenticate_as('participant@stdp.test');
select tests.ok(
  (select gap_status from public.my_competency_gaps((select id from public.competency_frameworks where code = 'FW-ANALYST')) where skill_name = 'Comp skill B') = 'met_verified',
  'a verified claim at the required level is met (verified)');
select tests.throws(format($$select public.set_skill_level('%s', 4::smallint)$$,
  (select id from public.passport_skills where skill_id = tests.md_id('Comp skill B'))), 'a reviewed claim cannot change level', '23514');
reset role;

select tests.authenticate_as('unistudent@stdp.test');
select tests.ok((select count(*) from public.my_competency_gaps((select id from public.competency_frameworks where code = 'FW-ANALYST')) where gap_status <> 'missing') = 0,
  'another person''s claims never appear in someone else''s gap analysis');
reset role;
rollback;
