-- Phase 83: complete profile before enrolling (PD-02.9, proposed)
begin;
reset role;
select set_config('test.me', tests.user_id('participant@stdp.test')::text, false);
update public.profiles set avatar_path = null, country_code = null, city = null, phone = null where id = current_setting('test.me')::uuid;

select tests.authenticate_as('participant@stdp.test');
select tests.ok(public.my_profile_missing() @> array['photo', 'country', 'city', 'mobile'], 'the missing fields are listed');
select tests.throws($$select public.complete_my_profile('A', '+91 90000 00000', 'IN', 'Pune', null)$$, 'a one-letter name is refused', '22023');
select tests.throws($$select public.complete_my_profile('Test Person', 'abc', 'IN', 'Pune', null)$$, 'a bad mobile number is refused', '22023');
select tests.throws($$select public.complete_my_profile('Test Person', '+91 90000 00000', 'India', 'Pune', null)$$, 'a country must be a two-letter code', '22023');
select tests.throws($$select public.complete_my_profile('Test Person', '+91 90000 00000', 'IN', '', null)$$, 'a city is required', '22023');
select tests.throws(format($$select public.complete_my_profile('Test Person', '+91 90000 00000', 'IN', 'Pune', '%s/x.png')$$, tests.user_id('verifier@stdp.test')), 'a photo from someone else''s folder is refused', '42501');
select tests.ok(cardinality(public.complete_my_profile('Test Person', '+91 90000 00000', 'in', 'Pune', current_setting('test.me') || '/me.png')) = 0, 'saving all the fields leaves nothing missing');
select tests.ok((select country_code = 'IN' and city = 'Pune' and phone = '+91 90000 00000' and full_name = 'Test Person' from public.profiles where id = current_setting('test.me')::uuid), 'the details are saved');
select tests.ok(cardinality(public.my_profile_missing()) = 0, 'the person is complete');
reset role;

-- a person who gives no photo stays incomplete; the enrolment and the UPI order are both refused
update public.profiles set avatar_path = null where id = current_setting('test.me')::uuid;
select tests.authenticate_as('superadmin@stdp.test');
insert into public.programmes (code, name, status) values ('PRG-PROF', 'Profile gate', 'published');
reset role;
select set_config('test.prog', (select id::text from public.programmes where code = 'PRG-PROF'), false);
select tests.authenticate_as('participant@stdp.test');
select tests.throws(format($$select public.request_enrolment('%s')$$, current_setting('test.prog')), 'no photo, no enrolment', '42501');
reset role;
update public.profiles set avatar_path = current_setting('test.me') || '/me.png' where id = current_setting('test.me')::uuid;
select tests.authenticate_as('participant@stdp.test');
select tests.lives(format($$select public.request_enrolment('%s')$$, current_setting('test.prog')), 'with the photo the person enrols');
reset role;

-- nobody can review profiles
select tests.authenticate_as('orgadmin@stdp.test');
select tests.throws(format($$select public.review_profile('%s', true, null)$$, current_setting('test.me')), 'review is closed to administrators too', '42501');
reset role;
rollback;
