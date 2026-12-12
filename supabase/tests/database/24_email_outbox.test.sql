-- M01 e-mail outbox — proposed design PD-01.2
begin;
-- a notification queues an e-mail copy
select tests.authenticate_as('orgadmin@stdp.test');
select tests.lives($$select public.invite_person((select id from public.organisations where name = 'STDP Participant Community'), 'someone.new@example.test', (select id from public.roles where code = 'participant'), null)$$, 'an invitation is created');
reset role;
select private.notify((select id from auth.users where email = 'participant@stdp.test'), 'test.kind', 'Hello', 'Body text', '/notifications');
select tests.ok((select count(*) from public.email_outbox where status = 'queued') >= 1, 'a notification queues an e-mail');
select tests.ok((select count(*) from public.email_outbox o join public.notifications n on n.id = o.notification_id where n.title = 'Hello') = 1, 'exactly one e-mail per notification');

-- opting out stops new copies
select tests.authenticate_as('participant@stdp.test');
select tests.lives($$select public.set_my_email_copy(false)$$, 'a person turns e-mail copies off');
select tests.ok((select copy_enabled from public.email_settings) = false, 'the setting is saved');
select tests.throws($$select * from public.email_queue_summary()$$, 'a participant cannot read the queue summary', '42501');
select tests.ok((select count(*) from public.email_outbox) = 0, 'a participant cannot read the outbox');
select tests.ok(not public.email_can_send(), 'a participant may not trigger sending');
reset role;
select private.notify((select id from auth.users where email = 'participant@stdp.test'), 'test.kind', 'Second', 'Body', '/notifications');
select tests.ok((select count(*) from public.notifications where title = 'Second') = 1, 'the in-app notification is still created');
select tests.ok((select count(*) from public.email_outbox o join public.notifications n on n.id = o.notification_id where n.title = 'Second') = 0, 'but no e-mail is queued after opting out');

-- an automation administrator can see the queue
select tests.authenticate_as('superadmin@stdp.test');
select tests.ok(public.email_can_send(), 'an automation administrator may trigger sending');
select tests.ok((select count(*) from public.email_queue_summary()) >= 1, 'the summary shows queued items');
select tests.throws($$update public.email_outbox set status = 'sent'$$, 'nobody can edit the outbox from the browser', '42501');
select tests.throws($$delete from public.email_outbox$$, 'nobody can delete from the outbox', '42501');
reset role;
rollback;
