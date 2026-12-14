-- M07 partner nominations, joint programmes and partner workspace — proposed design PD-07.3
begin;
select tests.authenticate_as('superadmin@stdp.test');
insert into public.programmes (code, name, status) values ('PRG-N', 'Nomination programme', 'published');
insert into public.programmes (code, name, status) values ('PRG-DRAFT', 'Draft programme', 'draft');
insert into public.partnerships (organisation_id, partnership_type, status) select id, 'university', 'active' from public.organisations where org_code = 'DEMO-UNIVERSITY';
insert into public.partnership_programmes (partnership_id, programme_id, contribution) select pt.id, pr.id, 'accredited' from public.partnerships pt, public.programmes pr where pr.code in ('PRG-N', 'PRG-DRAFT');
reset role;
-- uniadmin becomes a partner user (the seed makes this account an organisation administrator only)
insert into public.membership_roles (membership_id, role_id)
select m.id, r.id from public.organisation_memberships m, public.roles r
where m.user_id = tests.user_id('uniadmin@stdp.test') and m.status = 'active' and r.code = 'institutional_partner';
select set_config('test.pt', (select id::text from public.partnerships), false);
select set_config('test.pn', (select id::text from public.programmes where code = 'PRG-N'), false);
select set_config('test.pd', (select id::text from public.programmes where code = 'PRG-DRAFT'), false);

select tests.authenticate_as('participant@stdp.test');
select tests.throws($$select public.nominate_participant(current_setting('test.pt')::uuid, current_setting('test.pn')::uuid, 'unistudent@stdp.test')$$, 'a participant cannot nominate', '42501');
reset role;
select tests.authenticate_as('uniadmin@stdp.test');
select tests.ok((select contribution = 'accredited' from public.partnership_programmes limit 1), 'the partner sees its joint programme and contribution');
select tests.throws($$select public.nominate_participant(current_setting('test.pt')::uuid, current_setting('test.pd')::uuid, 'participant@stdp.test')$$, 'an unpublished programme cannot be nominated for', '23514');
select tests.throws($$select public.nominate_participant(current_setting('test.pt')::uuid, current_setting('test.pn')::uuid, 'nobody@stdp.test')$$, 'an unknown e-mail is refused', 'P0002');
select tests.lives($$select public.nominate_participant(current_setting('test.pt')::uuid, current_setting('test.pn')::uuid, 'participant@stdp.test')$$, 'the partner nominates a participant');
select tests.throws($$select public.nominate_participant(current_setting('test.pt')::uuid, current_setting('test.pn')::uuid, 'participant@stdp.test')$$, 'no duplicate open nomination', '23505');
select tests.throws($$insert into public.partner_nominations (partnership_id, programme_id, participant_id, organisation_id, nominated_by) select current_setting('test.pt')::uuid, current_setting('test.pn')::uuid, auth.uid(), id, auth.uid() from public.organisations limit 1$$, 'direct inserts are refused', '42501');
select tests.throws($$select public.decide_nomination((select id from public.partner_nominations), true, null)$$, 'a partner cannot decide its own nominations', '42501');
select tests.ok((select participant_name is not null and enrolment_status is null and not certified from public.partner_nomination_outcomes()), 'the partner sees only enrolment status and certification');
reset role;
select tests.authenticate_as('orgadmin@stdp.test');
select tests.ok((select count(*) from public.partner_nominations) = 1, 'a learning administrator sees the nomination');
select tests.throws($$select public.decide_nomination((select id from public.partner_nominations), false, 'no')$$, 'declining needs a reason', '22023');
select tests.lives($$select public.decide_nomination((select id from public.partner_nominations), true, null)$$, 'the nomination is accepted');
select tests.throws($$select public.decide_nomination((select id from public.partner_nominations), true, null)$$, 'a decided nomination cannot be decided again', '23514');
reset role;
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select status = 'accepted' from public.partner_nominations), 'the nominee sees their nomination');
select tests.ok(exists (select 1 from public.notifications where kind = 'nomination.accepted' and user_id = auth.uid()), 'the nominee is notified');
reset role;
select tests.authenticate_as('unistudent@stdp.test');
select tests.ok((select count(*) from public.partner_nominations) = 0, 'unrelated users see no nominations');
reset role;
select tests.authenticate_as('uniadmin@stdp.test');
select tests.ok((select accepted = 1 and nominated = 0 and certified = 0 from public.partner_report()), 'the partner report counts the accepted nomination');
select tests.lives($$select public.withdraw_nomination((select id from public.partner_nominations))$$, 'the nominator withdraws');
select tests.throws($$select public.withdraw_nomination((select id from public.partner_nominations))$$, 'a closed nomination cannot be withdrawn again', '23514');
select tests.ok((select withdrawn = 1 and accepted = 0 from public.partner_report()), 'the report follows the withdrawal');
reset role;
select tests.authenticate_as('unistudent@stdp.test');
select tests.ok((select count(*) from public.partner_report()) = 0, 'other people get an empty partner report');
reset role;
rollback;
