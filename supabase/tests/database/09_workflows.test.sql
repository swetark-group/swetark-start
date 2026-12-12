-- Notifications, invitations and approval workflow (Phase 02)
begin;

-- ------------------------------------------------------------ invitations
select tests.authenticate_as('orgadmin@stdp.test');
select tests.lives(
  format($$select public.invite_person('%s', 'faculty@stdp.test', '%s', 'Welcome aboard')$$,
         tests.org_id('STDP-PARTICIPANTS'), tests.role_id('student')),
  'an organisation administrator can add an existing person with a non-privileged role');
select tests.ok(
  exists (select 1 from public.organisation_invitations
          where email = 'faculty@stdp.test' and status = 'accepted' and accepted_user_id = tests.user_id('faculty@stdp.test')),
  'the direct addition is recorded as an accepted invitation');
select tests.lives(
  format($$select public.invite_person('%s', 'newperson@stdp.test', '%s', null)$$,
         tests.org_id('STDP-PARTICIPANTS'), tests.role_id('student')),
  'an unknown e-mail address gets a pending invitation');
select tests.throws(
  format($$select public.invite_person('%s', 'NewPerson@stdp.test ', '%s', null)$$,
         tests.org_id('STDP-PARTICIPANTS'), tests.role_id('student')),
  'the same pending invitation cannot be created twice (case-insensitive)', '23505');
select tests.throws(
  format($$select public.invite_person('%s', 'someone@stdp.test', '%s', null)$$,
         tests.org_id('DEMO-UNIVERSITY'), tests.role_id('student')),
  'an administrator cannot invite into an organisation they do not administer', '42501');
select tests.throws(
  format($$select public.invite_person('%s', 'someone@stdp.test', '%s', null)$$,
         tests.org_id('STDP-PARTICIPANTS'), tests.role_id('organisation_admin')),
  'an organisation administrator cannot invite into a privileged role', '42501');
select tests.throws(
  format($$select public.invite_person('%s', 'someone@stdp.test', '%s', null)$$,
         tests.org_id('STDP-PARTICIPANTS'), tests.role_id('group_admin')),
  'platform roles can never be given by invitation', '42501');
select tests.throws(
  format($$select public.invite_person('%s', 'not-an-email', '%s', null)$$,
         tests.org_id('STDP-PARTICIPANTS'), tests.role_id('student')),
  'an invalid e-mail address is refused', '22023');
select tests.throws(
  format($$select public.invite_person('%s', 'orgadmin@stdp.test', '%s', null)$$,
         tests.org_id('STDP-PARTICIPANTS'), tests.role_id('student')),
  'nobody can invite themselves', '42501');
select tests.throws(
  format($$insert into public.organisation_invitations (organisation_id, email, role_id)
           values ('%s', 'direct@stdp.test', '%s')$$, tests.org_id('STDP-PARTICIPANTS'), tests.role_id('student')),
  'invitations cannot be written directly through the API', '42501');
reset role;

select tests.authenticate_as('superadmin@stdp.test');
select tests.lives(
  format($$select public.invite_person('%s', 'future.admin@stdp.test', '%s', null)$$,
         tests.org_id('STDP-PARTICIPANTS'), tests.role_id('organisation_admin')),
  'a platform administrator can invite into a privileged organisation role');
reset role;

select tests.authenticate_as('participant@stdp.test');
select tests.throws(
  format($$select public.invite_person('%s', 'x@stdp.test', '%s', null)$$,
         tests.org_id('STDP-PARTICIPANTS'), tests.role_id('student')),
  'a participant cannot invite', '42501');
select tests.ok((select count(*) from public.organisation_invitations) = 0, 'a participant cannot read invitations');
reset role;

select tests.authenticate_as('orgadmin@stdp.test');
select tests.throws(
  format($$select public.revoke_invitation('%s', 'no')$$,
         (select id from public.organisation_invitations where email = 'newperson@stdp.test' and status = 'pending')),
  'revoking needs a reason of at least 5 characters', '22023');
select tests.throws(
  format($$select public.revoke_invitation('%s', 'Already applied so cannot revoke')$$,
         (select id from public.organisation_invitations where email = 'faculty@stdp.test')),
  'an accepted invitation cannot be revoked', '23514');
select tests.throws(
  format($$select public.revoke_invitation('%s', 'Not allowed to revoke privileged')$$,
         (select id from public.organisation_invitations where email = 'future.admin@stdp.test')),
  'an organisation administrator cannot revoke a privileged invitation', '42501');
reset role;

-- Applying invitations needs a CONFIRMED e-mail address.
insert into auth.users (instance_id, id, aud, role, email, raw_user_meta_data, created_at, updated_at)
values ('00000000-0000-0000-0000-000000000000', '44444444-4444-4444-8444-444444444444', 'authenticated',
        'authenticated', 'newperson@stdp.test', '{}', now(), now());
select tests.ok(
  not exists (select 1 from public.membership_roles mr
              join public.organisation_memberships m on m.id = mr.membership_id
              where m.user_id = '44444444-4444-4444-8444-444444444444' and mr.role_id = tests.role_id('student')),
  'an unconfirmed e-mail address does not receive the invited role');
update auth.users set email_confirmed_at = now() where id = '44444444-4444-4444-8444-444444444444';
select tests.ok(
  exists (select 1 from public.membership_roles mr
          join public.organisation_memberships m on m.id = mr.membership_id
          where m.user_id = '44444444-4444-4444-8444-444444444444' and mr.role_id = tests.role_id('student')
            and mr.status = 'active' and m.organisation_id = tests.org_id('STDP-PARTICIPANTS')),
  'once the e-mail is confirmed the invited role is applied');
select tests.ok(
  (select status from public.organisation_invitations where email = 'newperson@stdp.test') = 'accepted',
  'and the invitation is marked accepted');
select tests.ok(
  exists (select 1 from public.notifications where user_id = '44444444-4444-4444-8444-444444444444' and kind = 'invitation.accepted'),
  'and the person is notified');

-- expired invitations are not applied
select tests.authenticate_as('orgadmin@stdp.test');
select tests.lives(
  format($$select public.invite_person('%s', 'late@stdp.test', '%s', null)$$,
         tests.org_id('STDP-PARTICIPANTS'), tests.role_id('student')),
  'another pending invitation is created');
reset role;
update public.organisation_invitations set expires_at = now() - interval '1 day' where email = 'late@stdp.test';
insert into auth.users (instance_id, id, aud, role, email, email_confirmed_at, raw_user_meta_data, created_at, updated_at)
values ('00000000-0000-0000-0000-000000000000', '55555555-5555-4555-8555-555555555555', 'authenticated',
        'authenticated', 'late@stdp.test', now(), '{}', now(), now());
select tests.ok(
  (select status from public.organisation_invitations where email = 'late@stdp.test') = 'expired',
  'an expired invitation is marked expired and not applied');

-- ------------------------------------------------------------ notifications
select tests.authenticate_as('faculty@stdp.test');
select tests.ok((select count(*) from public.notifications where kind = 'invitation.added') = 1,
  'the person who was added directly received a notification');
select tests.ok((select count(*) from public.notifications where user_id <> auth.uid()) = 0,
  'people see only their own notifications');
select tests.throws($$update public.notifications set title = 'forged'$$,
  'notification content cannot be edited', '42501');
select tests.throws(
  format($$insert into public.notifications (user_id, kind, title) values ('%s', 'x.y', 'forged')$$, auth.uid()),
  'notifications cannot be created through the API', '42501');
select tests.lives($$update public.notifications set read_at = now()$$, 'a notification can be marked read');
select tests.ok(public.mark_all_notifications_read() = 0, 'mark-all-read returns the number it changed');
reset role;
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select count(*) from public.notifications) = 0, 'another person sees none of those notifications');
reset role;

-- master-data lifecycle notifies the right people
select tests.authenticate_as('orgadmin@stdp.test');
select tests.lives(
  format($$insert into public.master_data_records (type_id, name) values ('%s', 'Notification skill')$$,
         tests.md_type_id('skill')),
  'a proposal is created');
select tests.lives(
  format($$select public.master_data_transition('%s', 'under_review', null)$$, tests.md_id('Notification skill')),
  'and submitted');
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select tests.ok(
  exists (select 1 from public.notifications where kind = 'masterdata.review_requested' and title like '%Notification skill%'),
  'approvers are told a review is waiting');
select tests.lives(
  format($$select public.master_data_transition('%s', 'approved', null)$$, tests.md_id('Notification skill')),
  'the proposal is approved');
reset role;
select tests.authenticate_as('orgadmin@stdp.test');
select tests.ok(
  exists (select 1 from public.notifications where kind = 'masterdata.status_changed' and title like '%Notification skill%approved%'),
  'the proposer is told about the decision');
reset role;

-- ------------------------------------------------------------ approvals
select tests.authenticate_as('orgadmin@stdp.test');
select tests.lives(
  format($$select public.request_role_assignment('%s', '%s', 'Needs to administer the organisation while I am away')$$,
         tests.membership_id('participant@stdp.test', 'STDP-PARTICIPANTS'), tests.role_id('organisation_admin')),
  'an organisation administrator can request a privileged role');
select tests.throws(
  format($$select public.request_role_assignment('%s', '%s', 'Needs to administer the organisation while I am away')$$,
         tests.membership_id('participant@stdp.test', 'STDP-PARTICIPANTS'), tests.role_id('organisation_admin')),
  'the same request cannot be pending twice', '23505');
select tests.throws(
  format($$select public.request_role_assignment('%s', '%s', 'A non-privileged role needs no approval')$$,
         tests.membership_id('participant@stdp.test', 'STDP-PARTICIPANTS'), tests.role_id('student')),
  'non-privileged roles do not need an approval request', '23514');
select tests.throws(
  format($$select public.request_role_assignment('%s', '%s', 'Requesting a role for myself is not allowed')$$,
         tests.membership_id('orgadmin@stdp.test', 'STDP-PARTICIPANTS'), tests.role_id('commercial_admin')),
  'nobody can request a role for themselves', '42501');
select tests.throws(
  format($$select public.request_role_assignment('%s', '%s', 'This person is in another organisation')$$,
         tests.membership_id('uniadmin@stdp.test', 'DEMO-UNIVERSITY'), tests.role_id('commercial_admin')),
  'a request is limited to organisations the requester administers', '42501');
select tests.throws(
  format($$select public.decide_approval('%s', true, 'I approve my own request, please')$$,
         (select id from public.approval_requests where status = 'pending')),
  'an organisation administrator cannot decide requests', '42501');
select tests.throws($$update public.approval_requests set status = 'approved'$$,
  'approval status cannot be changed directly', '42501');
select tests.ok((select count(*) from public.approval_requests) = 1, 'the requester can see their request');
reset role;

select tests.authenticate_as('participant@stdp.test');
select tests.ok((select count(*) from public.approval_requests) = 0, 'a participant sees no approval requests');
reset role;

select tests.authenticate_as('superadmin@stdp.test');
select tests.ok((select count(*) from public.notifications where kind = 'approval.requested') = 1,
  'approvers are notified of the request');
select tests.throws(
  format($$select public.decide_approval('%s', true, 'no')$$, (select id from public.approval_requests where status = 'pending')),
  'a decision needs a reason of at least 5 characters', '22023');
select tests.lives(
  format($$select public.decide_approval('%s', true, 'Approved: covers leave cover for two weeks')$$,
         (select id from public.approval_requests where status = 'pending')),
  'a platform approver can approve');
select tests.ok(
  exists (select 1 from public.membership_roles mr
          where mr.membership_id = tests.membership_id('participant@stdp.test', 'STDP-PARTICIPANTS')
            and mr.role_id = tests.role_id('organisation_admin') and mr.status = 'active'),
  'approval grants the requested role');
select tests.throws(
  format($$select public.decide_approval('%s', false, 'Trying to change a decision')$$,
         (select id from public.approval_requests where status = 'approved')),
  'a decided request cannot be decided again', '23514');

-- rejection leaves no role; an approver cannot decide their own request
select tests.lives(
  format($$select public.request_role_assignment('%s', '%s', 'Please let this person manage finance matters')$$,
         tests.membership_id('faculty@stdp.test', 'STDP-PARTICIPANTS'), tests.role_id('finance_officer')),
  'a platform administrator can also raise a request');
select tests.throws(
  format($$select public.decide_approval('%s', true, 'Approving my own request now')$$,
         (select id from public.approval_requests where status = 'pending')),
  'nobody can decide their own request', '42501');
select tests.lives(
  format($$select public.cancel_approval('%s')$$, (select id from public.approval_requests where status = 'pending')),
  'the requester can cancel a pending request');
reset role;

select tests.authenticate_as('orgadmin@stdp.test');
select tests.lives(
  format($$select public.request_role_assignment('%s', '%s', 'Request that will be rejected for the test')$$,
         tests.membership_id('faculty@stdp.test', 'STDP-PARTICIPANTS'), tests.role_id('commercial_admin')),
  'another request is raised');
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives(
  format($$select public.decide_approval('%s', false, 'Rejected: not needed for this role')$$,
         (select id from public.approval_requests where status = 'pending')),
  'a platform approver can reject');
select tests.ok(
  not exists (select 1 from public.membership_roles mr
              where mr.membership_id = tests.membership_id('faculty@stdp.test', 'STDP-PARTICIPANTS')
                and mr.role_id = tests.role_id('commercial_admin')),
  'a rejected request grants nothing');
reset role;
select tests.authenticate_as('orgadmin@stdp.test');
select tests.ok(
  exists (select 1 from public.notifications where kind = 'approval.decided'),
  'the requester is told about the decision');
reset role;

rollback;
