-- Partner students who join through their university e-mail domain (proposed design PD-07.6; migration 20270148000100)
begin;
select tests.authenticate_as('superadmin@stdp.test');
insert into public.programmes (code, name, status, free_for_partners) values ('PRG-DOM', 'Domain test', 'published', true);
insert into public.partnerships (organisation_id, partnership_type, status, starts_on, ends_on)
  select id, 'university', 'active', current_date - 1, current_date + 30 from public.organisations where org_code = 'DEMO-UNIVERSITY';
reset role;
select set_config('test.prg', (select id::text from public.programmes where code = 'PRG-DOM'), false);
select set_config('test.pt', (select id::text from public.partnerships), false);
select set_config('test.code', (select registration_code from public.partnerships), false);
select set_config('test.me', tests.user_id('participant@stdp.test')::text, false);

-- ---- setting the domains
select tests.authenticate_as('participant@stdp.test');
select tests.throws(format($$select public.set_partnership_domains('%s', array['stdp.test'])$$, current_setting('test.pt')), 'a participant cannot set domains', '42501');
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select tests.ok((select public.set_partnership_domains(current_setting('test.pt')::uuid, array['  @Demo-Uni.AC.IN ', 'demo-uni.ac.in', 'other.edu', ''])) = array['demo-uni.ac.in', 'other.edu'],
  'domains are cleaned: lower case, no @, no duplicates, no blanks');
select tests.throws(format($$select public.set_partnership_domains('%s', array['gmail.com'])$$, current_setting('test.pt')), 'a public mail service is refused', '22023');
select tests.throws(format($$select public.set_partnership_domains('%s', array['not a domain'])$$, current_setting('test.pt')), 'a malformed domain is refused', '22023');
select tests.throws(format($$select public.set_partnership_domains('%s', array['nodot'])$$, current_setting('test.pt')), 'a name with no dot is refused', '22023');
select tests.throws($$select public.set_partnership_domains(gen_random_uuid(), array['x.edu'])$$, 'an unknown partnership is refused', 'P0002');
select tests.ok((select student_email_domains = array['demo-uni.ac.in', 'other.edu'] from public.partnerships where id = current_setting('test.pt')::uuid), 'a refused call changed nothing');
reset role;

-- ---- a different domain does nothing
select tests.authenticate_as('participant@stdp.test');
select tests.ok(public.claim_partner_domain() = 0, 'an e-mail whose domain is not listed joins nothing');
reset role;
select tests.ok((select count(*) = 0 from public.partnership_students), 'and no link exists');

-- ---- the person's domain is listed, but the e-mail is not verified
select tests.authenticate_as('superadmin@stdp.test');
select public.set_partnership_domains(current_setting('test.pt')::uuid, array['stdp.test']);
reset role;
update auth.users set email_confirmed_at = null where id = current_setting('test.me')::uuid;
select tests.authenticate_as('participant@stdp.test');
select tests.ok(public.claim_partner_domain() = 0, 'an unverified e-mail joins nothing');
reset role;
select tests.ok((select count(*) = 0 from public.partnership_students), 'and no link exists for the unverified e-mail');
update auth.users set email_confirmed_at = now() where id = current_setting('test.me')::uuid;

-- ---- a person with a waiting code request is approved by the domain
select tests.authenticate_as('participant@stdp.test');
select tests.lives(format($$select public.join_partnership('%s')$$, current_setting('test.code')), 'the person first joins with the code');
reset role;
select tests.ok((select status = 'approved' and joined_via = 'code' from public.partnership_students), 'the code joins at once');
-- a request made before the code joined at once, still waiting
update public.partnership_students set status = 'pending', valid_until = null, joined_via = 'code', decided_at = null, decision_note = null;
select tests.authenticate_as('participant@stdp.test');
select tests.ok(public.claim_partner_domain() = 1, 'the verified domain approves the waiting request');
reset role;
select tests.ok((select count(*) = 1 and bool_and(status = 'approved' and joined_via = 'domain' and valid_until = current_date + 30) from public.partnership_students),
  'one approved link, joined by domain, ending with the partnership');
select tests.ok(private.course_free_reason(current_setting('test.me')::uuid, current_setting('test.prg')::uuid) = 'partner', 'the partner course is free');
select tests.ok(exists (select 1 from public.notifications where user_id = current_setting('test.me')::uuid and kind = 'partner_student.approved'), 'the student is told');
select tests.authenticate_as('participant@stdp.test');
select tests.ok(public.claim_partner_domain() = 0, 'claiming again joins nothing new');
reset role;
select tests.ok((select count(*) = 1 from public.partnership_students), 'still one link');

-- ---- an administrator ends the student: the domain does not bring them back
select tests.authenticate_as('orgadmin@stdp.test');
select tests.lives($$select public.end_partnership_student((select id from public.partnership_students), 'No longer a student')$$, 'an administrator ends the student');
reset role;
select tests.ok(private.course_free_reason(current_setting('test.me')::uuid, current_setting('test.prg')::uuid) is null, 'the course is no longer free');
select tests.authenticate_as('participant@stdp.test');
select tests.ok(public.claim_partner_domain() = 0, 'an ended student is not joined again by the domain');
reset role;
select tests.ok((select count(*) = 1 and bool_and(status = 'ended') from public.partnership_students), 'the link stays ended');

-- ---- a new person (no earlier link) joins directly, and the term and status are respected
delete from public.partnership_students;
update public.partnerships set status = 'proposed' where id = current_setting('test.pt')::uuid;
select tests.authenticate_as('participant@stdp.test');
select tests.ok(public.claim_partner_domain() = 0, 'a partnership that is not active does not join anyone');
reset role;
update public.partnerships set status = 'active', ends_on = current_date - 1 where id = current_setting('test.pt')::uuid;
select tests.authenticate_as('participant@stdp.test');
select tests.ok(public.claim_partner_domain() = 0, 'a partnership past its end date does not join anyone');
reset role;
update public.partnerships set ends_on = current_date + 30 where id = current_setting('test.pt')::uuid;
select tests.authenticate_as('participant@stdp.test');
select tests.ok(public.claim_partner_domain() = 1, 'an active partnership in its term joins the person directly');
reset role;
select tests.ok((select count(*) = 1 and bool_and(status = 'approved' and joined_via = 'domain' and decided_by is null) from public.partnership_students), 'approved with no administrator decision');

-- ---- the list shows how each person joined, and the e-mail only to administrators
select tests.authenticate_as('orgadmin@stdp.test');
select tests.ok((select count(*) = 1 and bool_and(joined_via = 'domain' and student_email is not null) from public.partnership_students_list(current_setting('test.pt')::uuid)), 'an administrator sees how the person joined and the e-mail');
reset role;

-- ---- the partnership change carries on to the domain student (migration 20270147)
update public.partnerships set ends_on = current_date + 60 where id = current_setting('test.pt')::uuid;
select tests.ok((select valid_until = current_date + 60 from public.partnership_students), 'extending the partnership extends the domain student');

-- ---- nobody writes the new column or the table directly
select tests.authenticate_as('participant@stdp.test');
select tests.throws(format($$update public.partnerships set student_email_domains = array['stdp.test'] where id = '%s'$$, current_setting('test.pt')), 'nobody updates the domains column directly', '42501');
reset role;

rollback;
