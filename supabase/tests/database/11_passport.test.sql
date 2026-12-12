-- Participant profile and Digital Skill Passport (decisions 6.1–6.8)
begin;

-- an approved skill, an approved industry and job role
select tests.authenticate_as('orgadmin@stdp.test');
insert into public.master_data_records (type_id, name) values
  (tests.md_type_id('skill'), 'Passport skill'),
  (tests.md_type_id('industry'), 'Passport industry'),
  (tests.md_type_id('job_role'), 'Passport role');
select public.master_data_transition(tests.md_id(n), 'under_review', null) from unnest(array['Passport skill', 'Passport industry', 'Passport role']) n;
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select public.master_data_transition(tests.md_id(n), 'approved', null) from unnest(array['Passport skill', 'Passport industry', 'Passport role']) n;
reset role;

-- ------------------------------------------------------------ entries and revisions
select tests.authenticate_as('participant@stdp.test');
select tests.lives(
  $$select public.add_passport_entry('education', 'BSc Statistics', 'Demo University', 'Statistics', 'Mumbai',
                                    '2018-06-01', '2021-05-31', null, 'Honours', null)$$,
  'a participant adds an education entry');
select tests.throws(
  $$select public.add_passport_entry('education', 'x', null, null, null, null, null, null, null, null)$$,
  'a one-character title is refused', '23514');
select tests.throws(
  $$select public.add_passport_entry('education', 'Backwards', null, null, null, '2021-01-01', '2020-01-01', null, null, null)$$,
  'an end date before the start date is refused', '23514');
select tests.throws(
  $$insert into public.passport_entries (owner_id, organisation_id, kind, title)
    select auth.uid(), organisation_id, 'education', 'Direct insert' from public.passport_entries limit 1$$,
  'entries cannot be written directly through the API', '42501');
select tests.lives(
  format($$select public.revise_passport_entry('%s', 'BSc Statistics (Hons)', 'Demo University', 'Statistics', 'Mumbai',
                                              '2018-06-01', '2021-05-31', null, 'Honours, first class', null)$$,
         (select id from public.passport_entries where title = 'BSc Statistics')),
  'a revision is accepted');
select tests.ok(
  (select count(*) from public.passport_entries where status = 'superseded' and title = 'BSc Statistics') = 1
  and (select count(*) from public.passport_entries where status = 'current' and title = 'BSc Statistics (Hons)' and revision = 2) = 1,
  'the earlier version is preserved as superseded and the new one is revision 2');
select tests.throws(
  format($$select public.revise_passport_entry('%s', 'Edit old', null, null, null, null, null, null, null, null)$$,
         (select id from public.passport_entries where status = 'superseded')),
  'a superseded version cannot be revised again', '23514');
select tests.throws(
  $$select public.add_passport_entry('achievement', 'Linked to someone else', null, null, null, null, null, null, null, gen_random_uuid())$$,
  'an entry can only link the owner''s own documents', '42501');
reset role;

-- ------------------------------------------------------------ skills and classification
select tests.authenticate_as('participant@stdp.test');
select tests.lives(format($$select public.claim_skill('%s', 'Used daily')$$, tests.md_id('Passport skill')),
  'a participant claims an approved skill');
select tests.throws(format($$select public.claim_skill('%s', null)$$, tests.md_id('Passport skill')),
  'the same skill cannot be claimed twice', '23505');
select tests.throws(format($$select public.claim_skill('%s', null)$$, tests.md_id('Passport industry')),
  'only skills (not other master data) can be claimed', '23514');
select tests.ok(
  (select provenance from public.passport_skills_classified) = 'self_declared',
  'a new skill claim is classified self-declared');
reset role;

-- ------------------------------------------------------------ verification
select tests.authenticate_as('participant@stdp.test');
select tests.throws(
  format($$select public.record_passport_verification(null, '%s', 'claim', 'document_verified', 'verified', null)$$,
         (select id from public.passport_skills)),
  'nobody can verify their own passport', '42501');
reset role;

select tests.authenticate_as('verifier@stdp.test');
select tests.ok((select count(*) from public.passport_skills) = 1, 'a verification officer can read the passport of their organisation');
select tests.throws(
  format($$select public.record_passport_verification(null, '%s', 'claim', 'swetark_verified', 'verified', null)$$,
         (select id from public.passport_skills)),
  'a verification officer cannot record Swetark-level verification', '42501');
select tests.throws(
  format($$select public.record_passport_verification(null, '%s', 'claim', 'employer_verified', 'verified', null)$$,
         (select id from public.passport_skills)),
  'employer verification is unavailable until the Employer module exists', '23514');
select tests.throws(
  format($$select public.record_passport_verification(null, '%s', 'claim', 'document_verified', 'rejected', 'no')$$,
         (select id from public.passport_skills)),
  'a rejection needs a real reason', '22023');
reset role;
select tests.lives(
  format($$select public.record_passport_verification(null, '%s', 'claim', 'document_verified', 'verified', 'Seen the certificate')$$,
         (select id from public.passport_skills)),
  'a verification officer records a document-verified decision');
reset role;

select tests.authenticate_as('participant@stdp.test');
select tests.ok((select provenance from public.passport_skills_classified) = 'externally_verified',
  'the skill is now classified externally verified');
select tests.ok(exists (select 1 from public.notifications where kind = 'passport.verification'),
  'the participant is notified of the verification');
reset role;

-- a rejection supersedes the earlier decision (history kept)
select tests.authenticate_as('verifier@stdp.test');
select tests.lives(
  format($$select public.record_passport_verification(null, '%s', 'claim', 'document_verified', 'rejected', 'Certificate unreadable')$$,
         (select id from public.passport_skills)),
  'a later rejection is recorded');
reset role;
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select provenance from public.passport_skills_classified) = 'self_declared',
  'the latest decision wins: the skill returns to self-declared');
select tests.ok((select count(*) from public.passport_verifications) = 2, 'both decisions are kept in the history');
reset role;
select tests.throws($$update public.passport_verifications set note = 'tampered'$$, 'verification history is append-only', '42501');

-- document-verified on an entry needs a verified document
select tests.authenticate_as('participant@stdp.test');
select tests.lives(
  format($$insert into storage.objects (bucket_id, name, owner) values ('participant-documents', '%s/passport-degree.pdf', auth.uid())$$,
         tests.user_id('participant@stdp.test')),
  'a document is uploaded');
select tests.lives(
  format($$insert into public.documents (organisation_id, owner_id, bucket_id, object_path, category, title, original_filename, mime_type, size_bytes)
           select o.id, auth.uid(), 'participant-documents', '%s/passport-degree.pdf', 'education', 'Degree', 'degree.pdf', 'application/pdf', 100
           from public.organisations o where o.org_code = 'STDP-PARTICIPANTS'$$,
         tests.user_id('participant@stdp.test')),
  'and registered');
select tests.lives(
  format($$select public.add_passport_entry('qualification', 'Certified Analyst', 'Body', null, null, null, null, '2030-01-01', null, '%s')$$,
         (select id from public.documents where title = 'Degree')),
  'an entry links the participant''s own document');
reset role;
select tests.authenticate_as('verifier@stdp.test');
select tests.throws(
  format($$select public.record_passport_verification('%s', null, 'document', 'document_verified', 'verified', null)$$,
         (select id from public.passport_entries where title = 'Certified Analyst')),
  'document verification is refused while the linked document is unverified', '23514');
select tests.lives($$update public.documents set verification_status = 'verified' where title = 'Degree'$$, 'the document is verified');
select tests.lives(
  format($$select public.record_passport_verification('%s', null, 'document', 'document_verified', 'verified', null)$$,
         (select id from public.passport_entries where title = 'Certified Analyst')),
  'the field is then document-verified');
select tests.throws(
  format($$select public.record_passport_verification('%s', null, 'bogus', 'document_verified', 'verified', null)$$,
         (select id from public.passport_entries where title = 'Certified Analyst')),
  'an unknown field is refused', '22023');
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives(
  format($$select public.record_passport_verification('%s', null, 'claim', 'swetark_verified', 'verified', null)$$,
         (select id from public.passport_entries where title = 'Certified Analyst')),
  'a platform administrator can record a Swetark-verified decision');
reset role;

-- field-wise statuses are visible per field
select tests.authenticate_as('participant@stdp.test');
select tests.ok(
  (select count(*) from public.passport_current_verifications v
   join public.passport_entries e on e.id = v.entry_id where e.title = 'Certified Analyst') = 2,
  'verification is tracked per field (document and claim) for the entry');
reset role;

-- ------------------------------------------------------------ institution verification stays inside the organisation
-- the student belongs to the university only (the passport follows the person's first participant membership)
update public.organisation_memberships set status = 'ended'
 where user_id = tests.user_id('unistudent@stdp.test') and organisation_id = tests.org_id('STDP-PARTICIPANTS');
select tests.authenticate_as('unistudent@stdp.test');
select tests.lives(
  $$select public.add_passport_entry('education', 'Diploma', 'Demo University', null, null, null, null, null, null, null)$$,
  'a university student adds an entry');
reset role;
select tests.authenticate_as('uniadmin@stdp.test');
select tests.lives(
  format($$select public.record_passport_verification('%s', null, 'claim', 'institution_verified', 'verified', null)$$,
         (select id from public.passport_entries where title = 'Diploma')),
  'the university verifies its own student');
select tests.ok((select count(*) from public.passport_entries where title = 'Certified Analyst') = 0,
  'but cannot read passports of another organisation');
reset role;
select tests.authenticate_as('orgadmin@stdp.test');
select tests.ok((select count(*) from public.passport_entries where title = 'Diploma') = 0,
  'another organisation''s administrator cannot read the student passport');
reset role;
select set_config('test.cert_id', (select id::text from public.passport_entries where title = 'Certified Analyst'), false);
select tests.authenticate_as('uniadmin@stdp.test');
select tests.throws(
  format($$select public.record_passport_verification('%s', null, 'claim', 'institution_verified', 'verified', null)$$,
         current_setting('test.cert_id')),
  'the university cannot verify a participant of another organisation', '42501');
reset role;

-- ------------------------------------------------------------ availability (6.4–6.5, 6.8)
select tests.authenticate_as('participant@stdp.test');
select tests.throws($$select public.confirm_my_availability()$$, 'confirmation needs a stated availability first', 'P0002');
select tests.throws($$select public.set_my_availability('after_notice_period', null, null)$$, 'a notice period needs its days', '22023');
select tests.lives($$select public.set_my_availability('after_notice_period', 60, 'Notice 60 days')$$, 'availability is stated');
select tests.ok((select not is_stale from public.participant_availability_status), 'fresh availability is not stale');
reset role;
-- time passes: the statement becomes stale but keeps its status
update public.participant_availability set confirmed_at = now() - interval '120 days';
select tests.authenticate_as('participant@stdp.test');
select tests.ok(
  (select is_stale and status = 'after_notice_period' and notice_days = 60 from public.participant_availability_status),
  'after the reconfirmation period it is stale, and the earlier status is kept');
select tests.lives($$select public.confirm_my_availability()$$, 'the participant reconfirms');
select tests.ok((select not is_stale from public.participant_availability_status), 'reconfirmed availability is fresh again');
select tests.lives($$select public.set_my_availability('immediate', null, null)$$, 'availability changes');
select tests.ok((select count(*) from public.availability_history) = 3, 'every statement, confirmation and change is kept in the history');
select tests.throws($$delete from public.availability_history$$, 'availability history cannot be deleted', '42501');
reset role;
select tests.authenticate_as('verifier@stdp.test');
select tests.ok((select count(*) from public.participant_availability) = 1, 'the organisation''s verifier can read availability');
reset role;
select tests.authenticate_as('unistudent@stdp.test');
select tests.ok((select count(*) from public.participant_availability) = 0, 'another participant cannot read it');
reset role;

-- configurable reconfirmation period
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives($$select public.admin_set_setting('passport.availability_reconfirm_days', '200'::jsonb, 'Longer window for test')$$,
  'the reconfirmation period is configurable');
reset role;
update public.participant_availability set confirmed_at = now() - interval '150 days';
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select not is_stale from public.participant_availability_status), '150 days is within a 200-day window');
reset role;

-- ------------------------------------------------------------ preferences (6.6)
select tests.authenticate_as('participant@stdp.test');
select tests.lives(
  format($$select public.save_my_employment_preferences(jsonb_build_object(
      'industry_ids', jsonb_build_array('%s'), 'job_role_ids', jsonb_build_array('%s'),
      'locations', jsonb_build_array('Mumbai', 'Remote'), 'compensation_min', 800000, 'compensation_max', 1200000,
      'compensation_currency', 'inr', 'compensation_period', 'year', 'employment_types', jsonb_build_array('full_time'),
      'working_modes', jsonb_build_array('hybrid'), 'relocation_willing', true, 'joining_notice_days', 30))$$,
         tests.md_id('Passport industry'), tests.md_id('Passport role')),
  'employment preferences are saved');
select tests.ok((select compensation_currency = 'INR' from public.employment_preferences), 'the currency is normalised');
select tests.throws(
  format($$select public.save_my_employment_preferences(jsonb_build_object('industry_ids', jsonb_build_array('%s')))$$, tests.md_id('Passport skill')),
  'industries must come from the industry catalogue', '23514');
select tests.throws(
  $$select public.save_my_employment_preferences(jsonb_build_object('compensation_min', 5, 'compensation_max', 1))$$,
  'a maximum below the minimum is refused', '23514');
select tests.throws(
  $$select public.save_my_employment_preferences(jsonb_build_object('working_modes', jsonb_build_array('teleport')))$$,
  'unknown working modes are refused', '23514');
reset role;
select tests.ok(
  (select count(*) from public.audit_events where table_name = 'employment_preferences') >= 1,
  'preference changes are recorded in the audit trail');
select tests.authenticate_as('unistudent@stdp.test');
select tests.ok((select count(*) from public.employment_preferences) = 0, 'another participant cannot read preferences');
reset role;

-- ------------------------------------------------------------ access without the role
select tests.authenticate_anon();
select tests.throws($$select public.claim_skill(gen_random_uuid(), null)$$, 'anonymous visitors cannot claim skills', '42501');
reset role;
select tests.authenticate_anon();
select tests.ok(tests.denied_or_no_rows($$select * from public.passport_entries$$), 'anonymous visitors cannot read passports');
reset role;

rollback;
