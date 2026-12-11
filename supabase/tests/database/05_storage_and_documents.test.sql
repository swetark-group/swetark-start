-- Confidential storage access and document verification provenance
begin;

-- participant uploads into own folder
select tests.authenticate_as('participant@stdp.test');

select tests.lives(
  format($$insert into storage.objects (bucket_id, name, owner) values ('participant-documents', '%s/0001-degree.pdf', auth.uid())$$,
         tests.user_id('participant@stdp.test')),
  'participant can upload into their own private folder');

select tests.throws(
  format($$insert into storage.objects (bucket_id, name) values ('participant-documents', '%s/evil.pdf')$$,
         tests.user_id('faculty@stdp.test')),
  'participant cannot upload into another person''s folder', '42501');

select tests.throws(
  $$insert into storage.objects (bucket_id, name) values ('participant-documents', 'loose-file.pdf')$$,
  'participant cannot upload outside a personal folder', '42501');

select tests.lives(
  format($$insert into public.documents (organisation_id, owner_id, bucket_id, object_path, category, title,
                                         original_filename, mime_type, size_bytes)
           select o.id, auth.uid(), 'participant-documents', '%s/0001-degree.pdf', 'education', 'Degree certificate',
                  'degree.pdf', 'application/pdf', 1024
           from public.organisations o where o.org_code = 'STDP-PARTICIPANTS'$$,
         tests.user_id('participant@stdp.test')),
  'participant can register metadata for their uploaded file');

select tests.throws(
  format($$insert into public.documents (organisation_id, owner_id, bucket_id, object_path, title, original_filename, mime_type, size_bytes)
           select o.id, auth.uid(), 'participant-documents', '%s/never-uploaded.pdf', 'Ghost', 'ghost.pdf', 'application/pdf', 1
           from public.organisations o where o.org_code = 'STDP-PARTICIPANTS'$$,
         tests.user_id('participant@stdp.test')),
  'metadata cannot be registered for a file that was not uploaded', '42501');

select tests.throws(
  $$update public.documents set verification_status = 'verified' where owner_id = auth.uid()$$,
  'owner cannot verify their own document (self-declared vs verified provenance)', '42501');

select tests.ok(
  tests.denied_or_no_rows($$delete from storage.objects where bucket_id = 'participant-documents'$$),
  'participant cannot delete stored documents (no delete policy — controlled deletion)');
select tests.ok(
  (select count(*) from storage.objects where bucket_id = 'participant-documents') = 1,
  'participant document remains after attempted deletion');

reset role;

-- another participant (faculty user) cannot read it
select tests.authenticate_as('faculty@stdp.test');
select tests.ok(
  (select count(*) from storage.objects where bucket_id = 'participant-documents') = 0,
  'another participant cannot read someone else''s private file');
select tests.ok(
  (select count(*) from public.documents) = 0,
  'another participant cannot read someone else''s document metadata');
reset role;

-- verification officer of the same organisation can read and verify
select tests.authenticate_as('verifier@stdp.test');
select tests.ok(
  (select count(*) from storage.objects where bucket_id = 'participant-documents') = 1,
  'verification officer in the same organisation can read the submitted file');
select tests.ok(
  tests.affected($$update public.documents set verification_status = 'verified', verification_note = 'Matches registry (synthetic)'$$) = 1,
  'verification officer can record a verification decision');
select tests.ok(
  (select verified_by from public.documents limit 1) = tests.user_id('verifier@stdp.test')
  and (select verified_at from public.documents limit 1) is not null,
  'verifier identity and time are recorded server-side');
select tests.throws(
  $$update public.documents set title = 'Tampered'$$,
  'verifier cannot edit the owner''s document details', '42501');
reset role;

-- cross-organisation administrator cannot read it
select tests.authenticate_as('uniadmin@stdp.test');
select tests.ok(
  (select count(*) from storage.objects where bucket_id = 'participant-documents') = 0,
  'an administrator of another organisation cannot read the file');
reset role;

-- organisation-documents bucket: malformed folder never widens access
select tests.authenticate_as('superadmin@stdp.test');
select tests.throws(
  $$insert into storage.objects (bucket_id, name) values ('organisation-documents', 'not-a-uuid/file.pdf')$$,
  'organisation document paths must start with a valid organisation id', '42501');
reset role;

-- profile photos: own folder only
select tests.authenticate_as('participant@stdp.test');
select tests.lives(
  format($$insert into storage.objects (bucket_id, name) values ('profile-photos', '%s/avatar.png')$$,
         tests.user_id('participant@stdp.test')),
  'participant can upload their own profile photo');
reset role;
select tests.authenticate_as('faculty@stdp.test');
select tests.ok(
  (select count(*) from storage.objects where bucket_id = 'profile-photos') = 0,
  'profile photos are private to their owner');
reset role;

rollback;
