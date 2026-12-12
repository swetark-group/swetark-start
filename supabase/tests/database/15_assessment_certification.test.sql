-- Assessment (M08) and Certification (M09) — proposed designs PD-08 / PD-09
begin;
select tests.authenticate_as('orgadmin@stdp.test');
insert into public.master_data_records (type_id, name) values (tests.md_type_id('skill'), 'Cert skill C');
select public.master_data_transition(tests.md_id('Cert skill C'), 'under_review', null);
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select public.master_data_transition(tests.md_id('Cert skill C'), 'approved', null);
insert into public.programmes (code, name, status) values ('PRG-CERT', 'Certified programme', 'published');
insert into public.courses (programme_id, title) select id, 'Cert course' from public.programmes where code = 'PRG-CERT';
select tests.lives(format($$insert into public.programme_skills (programme_id, skill_id, level) select id, '%s', 4 from public.programmes where code = 'PRG-CERT'$$, tests.md_id('Cert skill C')), 'the programme certifies skill C at level 4');
select tests.lives($$insert into public.assessments (programme_id, title, pass_mark) select id, 'Final exam', 60 from public.programmes where code = 'PRG-CERT'$$, 'an assessment is created');
select tests.throws($$insert into public.assessments (programme_id, title, pass_mark, max_score) select id, 'Bad', 120, 100 from public.programmes where code = 'PRG-CERT'$$, 'the pass mark cannot exceed the maximum', '23514');
select tests.lives($$update public.assessments set status = 'published' where title = 'Final exam'$$, 'and publishes it');
insert into public.competency_frameworks (code, name, status) values ('FW-CERT', 'Cert framework', 'active');
insert into public.competency_requirements (framework_id, skill_id, required_level)
  select id, tests.md_id('Cert skill C'), 4 from public.competency_frameworks where code = 'FW-CERT';
reset role;

select tests.authenticate_as('participant@stdp.test');
select tests.lives($$select public.request_enrolment((select id from public.programmes where code = 'PRG-CERT'))$$, 'the participant enrols');
select tests.ok((select gap_status from public.my_competency_gaps((select id from public.competency_frameworks where code = 'FW-CERT'))) = 'missing', 'before certification the skill is missing');
select tests.throws($$select public.record_assessment_result((select id from public.assessments where title = 'Final exam'), (select id from public.enrolments limit 1), 80, null)$$, 'a participant cannot record results', '42501');
reset role;
select tests.authenticate_as('orgadmin@stdp.test');
select public.decide_enrolment((select id from public.enrolments limit 1), true, null);
reset role;

select tests.authenticate_as('superadmin@stdp.test');
select tests.ok(array_length(public.certificate_blockers((select id from public.enrolments limit 1)), 1) = 2, 'two blockers: course and assessment');
select tests.throws($$select public.issue_certificate((select id from public.enrolments limit 1), null)$$, 'issuing is refused while blockers remain', '23514');
select tests.throws($$select public.record_assessment_result((select id from public.assessments where title = 'Final exam'), (select id from public.enrolments limit 1), 101, null)$$, 'a score above the maximum is refused', '22023');
select tests.lives($$select public.record_assessment_result((select id from public.assessments where title = 'Final exam'), (select id from public.enrolments limit 1), 40, 'First attempt')$$, 'a failing result is recorded');
select tests.ok((select outcome from public.assessment_results where is_current) = 'fail', 'and is a fail');
select tests.lives($$select public.record_assessment_result((select id from public.assessments where title = 'Final exam'), (select id from public.enrolments limit 1), 75, 'Resit')$$, 'a resit supersedes it');
select tests.ok((select count(*) from public.assessment_results) = 2 and (select count(*) from public.assessment_results where is_current) = 1, 'the earlier result is kept, not overwritten');
select tests.lives($$select public.record_course_progress((select id from public.enrolments limit 1), (select id from public.courses where title = 'Cert course'), 'completed', null)$$, 'the course is completed');
select tests.ok(array_length(public.certificate_blockers((select id from public.enrolments limit 1)), 1) is null, 'no blockers remain');
reset role;

-- a participant cannot issue to themselves even with the right permission
select tests.authenticate_as('superadmin@stdp.test');
select tests.throws($$select public.issue_certificate((select id from public.enrolments limit 1), '2020-01-01')$$, 'an expiry in the past is refused', '22023');
select tests.lives($$select public.issue_certificate((select id from public.enrolments limit 1), null)$$, 'the certificate is issued');
select tests.ok((select status from public.enrolments limit 1) = 'completed', 'and the enrolment is completed');
select tests.ok((select count(*) from public.certificate_skills) = 1, 'the certified skill is snapshotted');
select tests.throws($$select public.issue_certificate((select id from public.enrolments limit 1), null)$$, 'a completed enrolment cannot be certified twice', '23514');
reset role;

select tests.authenticate_as('participant@stdp.test');
select tests.ok((select count(*) from public.certificates) = 1, 'the holder sees their certificate');
select tests.ok(exists (select 1 from public.notifications where kind = 'certificate.issued'), 'and was notified');
select tests.ok((select gap_status || '/' || provenance from public.my_competency_gaps((select id from public.competency_frameworks where code = 'FW-CERT'))) = 'met_verified/swetark_certified', 'certified skills count as verified in competency gaps');
select tests.ok((select highest_level from public.my_competency_status()) = 4 and (select latest_outcome from public.my_competency_status()) = 'pass', 'current competency status shows highest certification and latest assessment');
select tests.ok((select is_valid from public.verify_certificate((select certificate_number from public.certificates))) , 'a certificate number verifies');
select tests.throws($$select public.revoke_certificate((select id from public.certificates), 'Mistake in record')$$, 'a holder cannot revoke', '42501');
reset role;

select tests.authenticate_as('unistudent@stdp.test');
select tests.ok((select count(*) from public.certificates) = 0 and (select count(*) from public.assessment_results) = 0, 'other people see no certificates or results');
select tests.ok((select count(*) from public.verify_certificate('stdp-0000-none')) = 0, 'an unknown number verifies as nothing');
reset role;

select tests.authenticate_as('superadmin@stdp.test');
select tests.throws($$select public.revoke_certificate((select id from public.certificates), 'no')$$, 'revocation needs a reason', '22023');
select tests.lives($$select public.revoke_certificate((select id from public.certificates), 'Issued in error')$$, 'a certificate is revoked');
reset role;
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select gap_status from public.my_competency_gaps((select id from public.competency_frameworks where code = 'FW-CERT'))) = 'missing', 'a revoked certificate certifies nothing');
select tests.ok(not (select is_valid from public.verify_certificate((select certificate_number from public.certificates))), 'and no longer verifies as valid');
reset role;
rollback;
