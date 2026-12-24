-- Phase 83: Know Your Applicant (START.AD), proposed design PD-18.1
begin;
select set_config('test.org', (select id::text from public.organisations where org_code = 'STDP-PARTICIPANTS'), false);
select set_config('test.uni', (select id::text from public.organisations where org_code = 'DEMO-UNIVERSITY'), false);

-- ------------------------------------------------------------------ catalogue and seed
select tests.ok((select count(*) = 4 from public.permissions where code like 'applicant_profile.%' and not is_privileged), 'four rights exist, none sensitive');
select tests.ok((select array_agg(r.code order by r.code) = array['participant', 'student', 'super_admin'] from public.role_permissions rp join public.roles r on r.id = rp.role_id join public.permissions p on p.id = rp.permission_id where p.code = 'applicant_profile.self'), 'complete: participant and student (the Super Administrator holds every right)');
select tests.ok((select array_agg(r.code order by r.code) = array['group_admin', 'learning_admin', 'management_executive', 'organisation_admin', 'programme_admin', 'super_admin'] from public.role_permissions rp join public.roles r on r.id = rp.role_id join public.permissions p on p.id = rp.permission_id where p.code = 'applicant_profile.read'), 'view: internal staff and management only');
select tests.ok((select array_agg(r.code order by r.code) = array['group_admin', 'organisation_admin', 'super_admin'] from public.role_permissions rp join public.roles r on r.id = rp.role_id join public.permissions p on p.id = rp.permission_id where p.code = 'applicant_profile.export'), 'export: super, group and organisation administrators');
select tests.ok((select array_agg(r.code order by r.code) = array['group_admin', 'learning_admin', 'super_admin'] from public.role_permissions rp join public.roles r on r.id = rp.role_id join public.permissions p on p.id = rp.permission_id where p.code = 'applicant_profile.manage'), 'edit wording: super, group and learning administrators');
select tests.ok((select count(*) = 1 from public.ad_versions where namespace = 'AD36' and status = 'published' and code = 'AD36-V1'), 'one published version AD36-V1');
select tests.ok((select count(*) = 8 from public.ad_sections s join public.ad_versions v on v.id = s.version_id where v.code = 'AD36-V1'), 'eight sections');
select tests.ok((select count(*) = 36 from public.ad_questions q join public.ad_versions v on v.id = q.version_id where v.code = 'AD36-V1'), '36 questions');
select tests.ok((select count(*) = 225 from public.ad_options o join public.ad_questions q on q.id = o.question_id join public.ad_versions v on v.id = q.version_id where v.code = 'AD36-V1'), '225 answer options');
select tests.ok((select count(*) = 12 from public.ad_questions where selection = 'single'), 'twelve single-choice questions');
select tests.ok((select count(*) = 9 from public.ad_options where is_exclusive), 'nine exclusive answers such as None');
select tests.ok((select array_agg(c order by c) = array['AD01', 'AD02', 'AD03', 'AD04', 'AD05', 'AD06', 'AD07', 'AD08'] from (select code as c from public.ad_sections) x), 'section codes AD01 to AD08');

-- fixture ids, taken as the database owner
select set_config('test.all', (select jsonb_agg(jsonb_build_object('q', q.id, 'o', (select o.id from public.ad_options o where o.question_id = q.id order by o.position limit 1)) order by q.code)::text from public.ad_questions q), false);
select set_config('test.q_single', (select id::text from public.ad_questions where code = 'AD01.01'), false);
select set_config('test.q_multi', (select id::text from public.ad_questions where code = 'AD01.02'), false);
select set_config('test.q_excl', (select id::text from public.ad_questions where code = 'AD01.04'), false);
select set_config('test.o_ug', (select id::text from public.ad_options where code = 'AD01.01.01'), false);
select set_config('test.o_grad', (select id::text from public.ad_options where code = 'AD01.01.02'), false);
select set_config('test.o_other', (select id::text from public.ad_options where code = 'AD01.01.06'), false);
select set_config('test.o_comm', (select id::text from public.ad_options where code = 'AD01.02.01'), false);
select set_config('test.o_mgmt', (select id::text from public.ad_options where code = 'AD01.02.02'), false);
select set_config('test.o_ca', (select id::text from public.ad_options where code = 'AD01.04.01'), false);
select set_config('test.o_none', (select id::text from public.ad_options where code = 'AD01.04.09'), false);

-- ------------------------------------------------------------------ the applicant
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select (public.ad_my_questionnaire() -> 'progress' ->> 'total')::int = 36 and (public.ad_my_questionnaire() -> 'progress' ->> 'answered')::int = 0), 'a new applicant starts at 0 of 36');
select tests.ok((select jsonb_array_length(public.ad_my_questionnaire() -> 'version' -> 'sections') = 8), 'the questionnaire has eight sections');
select tests.throws($$select * from public.ad_answers$$, 'tables cannot be read directly', '42501');
select tests.ok((select (public.ad_save_answer(current_setting('test.q_single')::uuid, array[current_setting('test.o_ug')::uuid], null) ->> 'percent')::numeric = 2.78), 'one answer of 36 is 2.78 percent');
select tests.throws(format($$select public.ad_save_answer('%s', array['%s', '%s']::uuid[], null)$$, current_setting('test.q_single'), current_setting('test.o_ug'), current_setting('test.o_grad')), 'a single-choice question takes one answer', '22023');
select tests.throws(format($$select public.ad_save_answer('%s', array['%s']::uuid[], null)$$, current_setting('test.q_single'), current_setting('test.o_comm')), 'an answer from another question is refused', '22023');
select tests.throws(format($$select public.ad_save_answer('%s', '{}'::uuid[], null)$$, current_setting('test.q_single')), 'an empty answer is refused', '22023');
select tests.throws(format($$select public.ad_save_answer('%s', array['%s', '%s']::uuid[], null)$$, current_setting('test.q_excl'), current_setting('test.o_ca'), current_setting('test.o_none')), 'None cannot be combined with another answer', '23514');
select tests.lives(format($$select public.ad_save_answer('%s', array['%s']::uuid[], null)$$, current_setting('test.q_excl'), current_setting('test.o_none')), 'None on its own counts as an answer');
select tests.ok((select (public.ad_my_progress() ->> 'answered')::int = 2), 'two answered');
select tests.lives(format($$select public.ad_save_answer('%s', array['%s']::uuid[], '  Open school  ')$$, current_setting('test.q_single'), current_setting('test.o_other')), 'Other with a short description is accepted');
select tests.ok((select (a -> 'answer' ->> 'other_text') = 'Open school' from jsonb_array_elements(public.ad_my_questionnaire() -> 'version' -> 'sections' -> 0 -> 'questions') a where a ->> 'code' = 'AD01.01'), 'the description is trimmed and kept');
select tests.lives(format($$select public.ad_save_answer('%s', array['%s']::uuid[], 'should vanish')$$, current_setting('test.q_single'), current_setting('test.o_ug')), 'a description without Other is dropped');
select tests.ok((select (a -> 'answer' ->> 'other_text') is null from jsonb_array_elements(public.ad_my_questionnaire() -> 'version' -> 'sections' -> 0 -> 'questions') a where a ->> 'code' = 'AD01.01'), 'no description is stored');
select tests.ok((select (public.ad_skip_question(current_setting('test.q_multi')::uuid) ->> 'answered')::int = 2), 'skipping does not count as an answer');
select tests.lives(format($$select public.ad_save_answer('%s', array['%s', '%s']::uuid[], null)$$, current_setting('test.q_multi'), current_setting('test.o_comm'), current_setting('test.o_mgmt')), 'a skipped question can be answered later');
select tests.ok((select (public.ad_skip_question(current_setting('test.q_multi')::uuid) ->> 'answered')::int = 3), 'skipping an answered question keeps its answer');
select tests.ok((select (public.ad_clear_answer(current_setting('test.q_multi')::uuid) ->> 'answered')::int = 2), 'removing an answer lowers the count at once');
select tests.ok((select (public.ad_my_progress() -> 'sections' -> 0 ->> 'status') = 'in_progress'), 'section status shows in progress');
select tests.ok((select (public.ad_my_progress() ->> 'first_response_at') is not null and (public.ad_my_progress() ->> 'last_modified_at') is not null), 'first response and last update dates are kept');
reset role;

-- ------------------------------------------------------------------ complete the whole questionnaire
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select count(*) = 36 from (select public.ad_save_answer((x ->> 'q')::uuid, array[(x ->> 'o')::uuid], null) from jsonb_array_elements(current_setting('test.all')::jsonb) x) y), 'all 36 questions can be answered');
select tests.ok((select (public.ad_my_progress() ->> 'percent')::numeric = 100 and (public.ad_my_progress() ->> 'remaining')::int = 0), 'complete is 100 percent');
select tests.ok((select bool_and(s ->> 'status' = 'complete') from jsonb_array_elements(public.ad_my_progress() -> 'sections') s), 'every section is complete');
reset role;

-- a second applicant shares interests with the first, a third is in another organisation
select set_config('test.three', (select jsonb_agg(x)::text from jsonb_array_elements(current_setting('test.all')::jsonb) x where x ->> 'q' in (select id::text from public.ad_questions where code in ('AD04.01', 'AD04.02', 'AD05.01'))), false);
select tests.authenticate_as('faculty@stdp.test');
select tests.ok((select count(*) = 3 from (select public.ad_save_answer((x ->> 'q')::uuid, array[(x ->> 'o')::uuid], null) from jsonb_array_elements(current_setting('test.three')::jsonb) x) y), 'another applicant answers three questions');
reset role;
select tests.authenticate_as('unistudent@stdp.test');
select tests.lives(format($$select public.ad_save_answer('%s', array['%s']::uuid[], null)$$, current_setting('test.q_single'), current_setting('test.o_grad')), 'a university student answers one question');
reset role;

-- ------------------------------------------------------------------ people who must not see answers
select tests.authenticate_as('participant@stdp.test');
select tests.throws($$select * from public.ad_list_applicants()$$, 'a participant cannot list applicants', '42501');
select tests.throws($$select public.ad_overview(null)$$, 'a participant cannot see the overview', '42501');
reset role;
select tests.authenticate_as('verifier@stdp.test');
select tests.throws($$select * from public.ad_list_applicants()$$, 'a verification officer cannot list applicants', '42501');
reset role;

-- ------------------------------------------------------------------ the organisation administrator
select tests.authenticate_as('orgadmin@stdp.test');
select tests.ok((select count(*) = 3 from public.ad_list_applicants()), 'sees the three applicants who have started in their organisation');
select tests.ok((select count(*) = 1 and bool_and(percent = 100) from public.ad_list_applicants(null, null, 100, null)), 'filter by completion at least 100 percent');
select tests.ok((select count(*) = 1 from public.ad_list_applicants(null, 'Faculty')), 'search by name');
reset role;
select set_config('test.o_ad4', (select id::text from public.ad_options where code = 'AD04.01.01'), false);
select set_config('test.o_ad4b', (select id::text from public.ad_options where code = 'AD04.01.02'), false);
select tests.authenticate_as('orgadmin@stdp.test');
select tests.ok((select count(*) = 2 from public.ad_list_applicants(null, null, null, null, array[current_setting('test.o_ad4')::uuid])), 'both answered the first option of AD04.01');
select tests.ok((select count(*) = 0 from public.ad_list_applicants(null, null, null, null, array[current_setting('test.o_ad4b')::uuid])), 'nobody answered the second');
select tests.ok((select count(*) >= 3 from public.ad_list_applicants(null, null, null, null, '{}', true)), 'asking for those who have not started lists them too');
select tests.ok((public.ad_overview(null) ->> 'started')::int = 3 and (public.ad_overview(null) ->> 'completed')::int = 1, 'overview: three started, one completed');
select tests.ok((select selected_count = 2 and answered_applicants = 2 from public.ad_distribution(null) where option_code = 'AD04.01.01'), 'the distribution counts the shared choice');
select tests.ok((select count(*) = 1 and bool_and(shared_count >= 3) from public.ad_similar_applicants(tests.user_id('participant@stdp.test'))), 'similar applicants share interests and abilities');
select tests.ok((public.ad_applicant_detail(tests.user_id('participant@stdp.test')) -> 'progress' ->> 'percent')::numeric = 100, 'an applicant''s detail is readable');
select tests.ok(not (public.ad_applicant_detail(tests.user_id('participant@stdp.test')) -> 'profile') ? 'email', 'no e-mail or phone in the detail');
select tests.throws($$select public.ad_create_draft_version('A new draft')$$, 'an organisation administrator cannot edit the questionnaire', '42501');
select tests.ok((select jsonb_array_length(public.ad_export_responses(null, 'csv') -> 'applicants') = 3 and jsonb_array_length(public.ad_export_responses(null, 'csv') -> 'questions') = 36), 'export has three applicants and 36 questions');
reset role;
select tests.ok((select count(*) = 2 and bool_and(kind = 'applicant_profiles' and row_count = 3) from public.data_export_log where kind = 'applicant_profiles'), 'every export is logged');

select tests.authenticate_as('uniadmin@stdp.test');
select tests.ok((select count(*) = 1 and bool_and(full_name like '%University%') from public.ad_list_applicants()), 'the university administrator sees only the university learner');
select tests.throws(format($$select public.ad_applicant_detail('%s')$$, tests.user_id('participant@stdp.test')), 'and not the other organisation''s', '42501');
reset role;

-- a Learning Administrator may view and edit wording, but not export
insert into public.membership_roles (membership_id, role_id) values (tests.membership_id('verifier@stdp.test', 'STDP-PARTICIPANTS'), tests.role_id('learning_admin'));
select tests.authenticate_as('verifier@stdp.test');
select tests.ok((select count(*) = 3 from public.ad_list_applicants()), 'a Learning Administrator can view');
select tests.throws($$select public.ad_export_responses(null, 'csv')$$, 'but cannot export', '42501');
select tests.lives($$select public.ad_create_draft_version('Learning Administrator draft')$$, 'and can start a draft');
select tests.lives($$select public.ad_discard_draft((select id from public.ad_list_versions() where status = 'draft'))$$, 'and discard it');
reset role;

-- ------------------------------------------------------------------ versions: draft, edit, publish, carry forward
select tests.authenticate_as('superadmin@stdp.test');
select tests.throws(format($$select public.ad_update_question_prompt('%s', 'Edit a published question')$$, current_setting('test.q_single')), 'a published version cannot be edited', '23514');
select set_config('test.draft', public.ad_create_draft_version('Second version')::text, false);
select tests.throws($$select public.ad_create_draft_version('Another draft')$$, 'only one draft at a time', '23505');
reset role;
select set_config('test.d_prompt', (select q.id::text from public.ad_questions q join public.ad_versions v on v.id = q.version_id where v.status = 'draft' and q.code = 'AD02.01'), false);
select set_config('test.d_label', (select o.id::text from public.ad_options o join public.ad_questions q on q.id = o.question_id join public.ad_versions v on v.id = q.version_id where v.status = 'draft' and o.code = 'AD02.01.01'), false);
select set_config('test.d_rm', (select o.id::text from public.ad_options o join public.ad_questions q on q.id = o.question_id join public.ad_versions v on v.id = q.version_id where v.status = 'draft' and o.code = 'AD08.03.01'), false);
select set_config('test.d_add_q', (select q.id::text from public.ad_questions q join public.ad_versions v on v.id = q.version_id where v.status = 'draft' and q.code = 'AD02.01'), false);
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives(format($$select public.ad_update_question_prompt('%s', 'Why did you join START?')$$, current_setting('test.d_prompt')), 'wording of a draft question changes');
select tests.lives(format($$select public.ad_update_option_label('%s', 'Begin earning')$$, current_setting('test.d_label')), 'wording of an answer changes');
select tests.throws(format($$select public.ad_update_option_label('%s', 'earn while studying')$$, current_setting('test.d_label')), 'a duplicate answer wording is refused', '23505');
select tests.lives(format($$select public.ad_add_option('%s', 'Meet people', false, false)$$, current_setting('test.d_add_q')), 'an answer is added with the next code');
select tests.lives(format($$select public.ad_remove_option('%s')$$, current_setting('test.d_rm')), 'an answer is removed from the draft');
select tests.ok((select code = 'AD36-V2' from public.ad_get_version(current_setting('test.draft')::uuid) as j(v) cross join lateral (select v ->> 'code' as code) c), 'the draft is AD36-V2');
select tests.ok(public.ad_publish_version(current_setting('test.draft')::uuid) = 'AD36-V2', 'publishing returns the new code');
reset role;
select tests.ok((select status = 'retired' from public.ad_versions where code = 'AD36-V1'), 'the old version is retired, not deleted');
select tests.ok((select count(*) = 36 from public.ad_answers a join public.ad_versions v on v.id = a.version_id where v.code = 'AD36-V1' and a.user_id = tests.user_id('participant@stdp.test') and a.status = 'answered'), 'the earlier answers are preserved under V1');
select tests.ok((select count(*) = 1 from public.ad_options where code = 'AD02.01.07'), 'the added answer has the next code');

select tests.authenticate_as('participant@stdp.test');
select tests.ok((select (public.ad_my_progress() ->> 'answered')::int = 35 and (public.ad_my_progress() ->> 'total')::int = 36), 'answers carried forward; the one whose answer was removed asks again');
select tests.ok((select a -> 'answer' ->> 'status' = 'answered' from jsonb_array_elements(public.ad_my_questionnaire() -> 'version' -> 'sections' -> 1 -> 'questions') a where a ->> 'code' = 'AD02.01'), 'other answers are still there');
reset role;
select tests.authenticate_as('orgadmin@stdp.test');
select tests.ok((select bool_or(percent between 97 and 98) from public.ad_list_applicants()), 'the administrator list follows the new version');
reset role;
rollback;
