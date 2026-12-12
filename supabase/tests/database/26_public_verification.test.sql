-- M09 public certificate verification — proposed design PD-09.5
begin;
select tests.authenticate_as('superadmin@stdp.test');
insert into public.programmes (code, name, status) values ('PRG-V', 'Verify programme', 'published');
reset role;
select tests.authenticate_as('participant@stdp.test');
select public.request_enrolment((select id from public.programmes where code = 'PRG-V'));
reset role;
select tests.authenticate_as('orgadmin@stdp.test');
select public.decide_enrolment((select id from public.enrolments limit 1), true, null);
reset role;
insert into public.certificates (certificate_number, participant_id, enrolment_id, programme_id, organisation_id, issued_by)
select 'STDP-2026-900001', e.participant_id, e.id, e.programme_id, e.organisation_id, '00000000-0000-4000-a000-000000000001' from public.enrolments e limit 1;
select set_config('test.code', (select verify_code from public.certificates), false);

select tests.authenticate_anon();
select tests.ok((select is_valid from public.public_verify_certificate(current_setting('test.code'))), 'anyone can verify with the code');
select tests.ok((select holder_name is not null and programme_name = 'Verify programme' from public.public_verify_certificate(current_setting('test.code'))), 'name and programme are shown');
select tests.ok((select count(*) from public.public_verify_certificate('STDP-2026-900001')) = 0, 'the sequential number does not verify publicly');
select tests.ok((select count(*) from public.public_verify_certificate(repeat('a', 32))) = 0, 'an unknown code returns nothing');
select tests.throws($$select verify_code from public.certificates$$, 'anon cannot read certificates', '42501');
select tests.throws($$select * from public.public_verification_log$$, 'anon cannot read the check log', '42501');
reset role;
select tests.ok((select count(*) from public.public_verification_log) >= 3, 'checks are logged');
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives($$select public.revoke_certificate((select id from public.certificates), 'Issued in error for the test')$$, 'a certificate is revoked');
reset role;
select tests.authenticate_anon();
select tests.ok(not (select is_valid from public.public_verify_certificate(current_setting('test.code'))), 'a revoked certificate shows as not valid');
reset role;
rollback;
