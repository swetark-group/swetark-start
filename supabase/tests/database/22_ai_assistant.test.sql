-- AI study assistant guard rails (M14) — proposed design PD-14.1
begin;
select tests.authenticate_as('participant@stdp.test');
select tests.ok(public.ai_begin_request('claude', 50) is not null, 'a participant may start a request');
select tests.throws($$select public.ai_begin_request('gemini', 50)$$, 'an unknown assistant is refused', '22023');
select tests.throws($$select public.ai_begin_request('claude', 0)$$, 'an empty question is refused', '22023');
select tests.throws($$select public.ai_begin_request('chatgpt', 2001)$$, 'an over-long question is refused', '22023');
select tests.lives($$select public.ai_finish_request((select id from public.ai_requests limit 1), 'ok')$$, 'the outcome is recorded');
select tests.throws($$select public.ai_finish_request((select id from public.ai_requests limit 1), 'bogus')$$, 'an unknown outcome is refused', '22023');
select tests.throws($$insert into public.ai_requests (user_id, provider, question_chars) values (auth.uid(), 'claude', 5)$$, 'direct inserts are refused', '42501');
select tests.ok((select count(*) from public.ai_requests) = 1, 'a person sees only their own requests');
reset role;

-- daily cap
insert into public.ai_requests (user_id, provider, question_chars)
select u.id, 'claude', 10 from auth.users u, generate_series(1, 29) where u.email = 'participant@stdp.test';
select tests.authenticate_as('participant@stdp.test');
select tests.throws($$select public.ai_begin_request('claude', 10)$$, 'the 31st request in a day is refused', '54000');
reset role;

-- another person cannot see or finish someone else's request
select tests.authenticate_as('faculty@stdp.test');
select tests.ok((select count(*) from public.ai_requests) = 0, 'another user sees none of them');
reset role;

-- live exam switches the assistant off
delete from public.ai_requests;
select tests.authenticate_as('superadmin@stdp.test');
insert into public.programmes (code, name, status) values ('PRG-AI', 'AI programme', 'published');
insert into public.assessments (programme_id, title, pass_mark, max_score, duration_minutes)
  select id, 'AI exam', 50, 100, 30 from public.programmes where code = 'PRG-AI';
reset role;
select tests.authenticate_as('participant@stdp.test');
select public.request_enrolment((select id from public.programmes where code = 'PRG-AI'));
reset role;
select tests.authenticate_as('orgadmin@stdp.test');
select public.decide_enrolment((select id from public.enrolments limit 1), true, null);
reset role;
insert into public.exam_attempts (assessment_id, enrolment_id, participant_id, organisation_id, status, expires_at)
select a.id, e.id, e.participant_id, e.organisation_id, 'in_progress', now() + interval '30 minutes'
from public.enrolments e, public.assessments a where a.title = 'AI exam';
select tests.authenticate_as('participant@stdp.test');
select tests.throws($$select public.ai_begin_request('claude', 10)$$, 'the assistant is off during a live exam', 'P0001');
reset role;
update public.exam_attempts set expires_at = now() - interval '1 minute';
select tests.authenticate_as('participant@stdp.test');
select tests.ok(public.ai_begin_request('claude', 10) is not null, 'an expired attempt no longer blocks the assistant');
reset role;
rollback;
