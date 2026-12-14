-- Phase 41: draft an invoice for an active enrolment on request (PD-13.7)
begin;
select set_config('test.org', (select organisation_id::text from public.organisation_memberships where user_id = tests.user_id('participant@stdp.test') and status = 'active' order by created_at limit 1), false);
select private.grant_membership_role(tests.user_id('verifier@stdp.test'), current_setting('test.org')::uuid, (select id from public.roles where code = 'finance_officer'), null);

select tests.authenticate_as('superadmin@stdp.test');
insert into public.programmes (code, name, status) values ('PRG-LATE', 'Late fee programme', 'published'), ('PRG-PEND', 'Pending programme', 'published');
reset role;
select set_config('test.prog', (select id::text from public.programmes where code = 'PRG-LATE'), false);
select set_config('test.prog2', (select id::text from public.programmes where code = 'PRG-PEND'), false);

-- the participant enrols in both; only the first is approved, and no fee exists yet
select tests.authenticate_as('participant@stdp.test');
select tests.lives(format($$select public.request_enrolment('%s')$$, current_setting('test.prog')), 'enrolment in the first programme');
select tests.lives(format($$select public.request_enrolment('%s')$$, current_setting('test.prog2')), 'enrolment in the second programme');
reset role;
select tests.authenticate_as('orgadmin@stdp.test');
select tests.lives(format($$select public.decide_enrolment((select id from public.enrolments where programme_id = '%s'), true, 'ok')$$, current_setting('test.prog')), 'the first enrolment is approved');
reset role;
select set_config('test.enr', (select id::text from public.enrolments where programme_id = current_setting('test.prog')::uuid), false);
select set_config('test.enr2', (select id::text from public.enrolments where programme_id = current_setting('test.prog2')::uuid), false);
select tests.ok((select count(*) = 0 from public.invoices where enrolment_id = current_setting('test.enr')::uuid), 'no fee yet, so no invoice came with the approval');

select tests.authenticate_as('verifier@stdp.test');
select tests.throws(format($$select public.draft_invoice_for_enrolment('%s')$$, current_setting('test.enr')), 'no fee, no invoice', '23514');
select tests.lives(format($$select public.set_programme_fee('%s', '%s', 'INR', 1800)$$, current_setting('test.org'), current_setting('test.prog')), 'the fee is set afterwards');
select tests.throws($$select public.draft_invoice_for_enrolment(gen_random_uuid())$$, 'an unknown enrolment is refused', 'P0002');
reset role;

select tests.authenticate_as('participant@stdp.test');
select tests.throws(format($$select public.draft_invoice_for_enrolment('%s')$$, current_setting('test.enr')), 'a participant cannot draft invoices', '42501');
reset role;

select tests.authenticate_as('verifier@stdp.test');
select set_config('test.inv', (select public.draft_invoice_for_enrolment(current_setting('test.enr')::uuid)::text), false);
select tests.ok((select status = 'draft' and participant_id = tests.user_id('participant@stdp.test') and enrolment_id = current_setting('test.enr')::uuid from public.invoices where id = current_setting('test.inv')::uuid), 'a draft invoice is created for the enrolment');
select tests.ok((select count(*) = 1 and bool_and(unit_amount = 1800 and quantity = 1) from public.invoice_lines where invoice_id = current_setting('test.inv')::uuid), 'its line is the fee, 1800');
select tests.throws(format($$select public.draft_invoice_for_enrolment('%s')$$, current_setting('test.enr')), 'a second invoice for the same enrolment is refused', '23514');
reset role;

-- a requested (not yet approved) enrolment cannot be invoiced, even with a fee
select tests.authenticate_as('verifier@stdp.test');
select tests.lives(format($$select public.set_programme_fee('%s', '%s', 'INR', 900)$$, current_setting('test.org'), current_setting('test.prog2')), 'a fee for the second programme');
select tests.throws(format($$select public.draft_invoice_for_enrolment('%s')$$, current_setting('test.enr2')), 'only an active enrolment can be invoiced', '23514');
reset role;

-- a voided invoice allows a fresh draft
select tests.authenticate_as('verifier@stdp.test');
select tests.lives(format($$select public.void_invoice('%s', 'Drafted by mistake')$$, current_setting('test.inv')), 'the draft is voided');
select tests.lives(format($$select public.draft_invoice_for_enrolment('%s')$$, current_setting('test.enr')), 'a new draft can be created after a void');
reset role;
rollback;
