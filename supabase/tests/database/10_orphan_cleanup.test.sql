-- Orphan-upload clean-up: only unregistered, old files; only with the permission; always logged
begin;

-- a registered file, an old orphan, a recent orphan
insert into storage.objects (bucket_id, name, owner, created_at, metadata) values
  ('participant-documents', tests.user_id('participant@stdp.test') || '/registered.pdf', tests.user_id('participant@stdp.test'), now() - interval '3 days', '{"size": 10}'),
  ('participant-documents', tests.user_id('participant@stdp.test') || '/orphan-old.pdf', tests.user_id('participant@stdp.test'), now() - interval '3 days', '{"size": 20}'),
  ('participant-documents', tests.user_id('participant@stdp.test') || '/orphan-new.pdf', tests.user_id('participant@stdp.test'), now() - interval '5 minutes', '{"size": 30}');
insert into public.documents (organisation_id, owner_id, bucket_id, object_path, title, original_filename, mime_type, size_bytes)
select o.id, tests.user_id('participant@stdp.test'), 'participant-documents',
       tests.user_id('participant@stdp.test') || '/registered.pdf', 'Registered', 'registered.pdf', 'application/pdf', 10
from public.organisations o where o.org_code = 'STDP-PARTICIPANTS';

select tests.authenticate_as('superadmin@stdp.test');
select tests.ok(
  (select count(*) from public.list_orphan_uploads(24)) = 1
  and (select object_path from public.list_orphan_uploads(24)) like '%/orphan-old.pdf',
  'only the old, unregistered file is listed as an orphan');
select tests.throws(
  format($$select public.prepare_orphan_cleanup('participant-documents', array['%s/registered.pdf'], 'Trying to remove a registered file')$$,
         tests.user_id('participant@stdp.test')),
  'a file with a document record cannot be prepared for removal', '23514');
select tests.throws(
  format($$select public.prepare_orphan_cleanup('participant-documents', array['%s/orphan-new.pdf'], 'Too recent to be an orphan')$$,
         tests.user_id('participant@stdp.test')),
  'a very recent upload is not treated as an orphan', '23514');
select tests.throws(
  format($$select public.prepare_orphan_cleanup('participant-documents', array['%s/orphan-old.pdf'], 'no')$$,
         tests.user_id('participant@stdp.test')),
  'a reason is required', '22023');
select tests.ok(
  (select count(*) from storage.objects where name like '%/orphan-old.pdf') = 1,
  'the clean-up administrator can see an orphan object');
select tests.ok(
  tests.denied_or_no_rows(format($$delete from storage.objects where name = '%s/orphan-old.pdf'$$, tests.user_id('participant@stdp.test'))),
  'an orphan cannot be deleted before the request is logged');
select tests.lives(
  format($$select public.prepare_orphan_cleanup('participant-documents', array['%s/orphan-old.pdf'], 'Upload without a document record')$$,
         tests.user_id('participant@stdp.test')),
  'a valid orphan can be prepared for removal');
select tests.ok(
  (select count(*) from public.storage_cleanup_log where object_path like '%/orphan-old.pdf') = 1,
  'the request is logged');
select tests.ok(
  tests.denied_or_no_rows(format($$delete from storage.objects where name = '%s/registered.pdf'$$, tests.user_id('participant@stdp.test'))),
  'a registered file can never be deleted by the clean-up administrator');
reset role;

select tests.throws($$update public.storage_cleanup_log set reason = 'tampered'$$, 'the clean-up log is append-only', '42501');

select tests.authenticate_as('orgadmin@stdp.test');
select tests.throws($$select * from public.list_orphan_uploads(24)$$, 'an organisation administrator cannot list orphans', '42501');
select tests.ok((select count(*) from public.storage_cleanup_log) = 0, 'an organisation administrator cannot read the clean-up log');
reset role;
select tests.authenticate_as('participant@stdp.test');
select tests.throws(
  format($$select public.prepare_orphan_cleanup('participant-documents', array['%s/orphan-old.pdf'], 'Participants may not do this')$$,
         tests.user_id('participant@stdp.test')),
  'a participant cannot request a clean-up', '42501');
select tests.ok(
  tests.denied_or_no_rows(format($$delete from storage.objects where name = '%s/orphan-old.pdf'$$, tests.user_id('participant@stdp.test'))),
  'a participant still cannot delete their own file');
reset role;

rollback;
