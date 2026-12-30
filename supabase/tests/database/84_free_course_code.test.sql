-- Any course code, changeable, unique whatever the capitals
begin;

select tests.authenticate_as('superadmin@stdp.test');
select tests.lives($$insert into public.programmes (code, name) values ('1-gift & IFSC/2027', 'Free code course')$$,
                   'spaces, symbols, small letters and a leading digit are accepted');
select tests.throws($$insert into public.programmes (code, name) values ('1-GIFT & ifsc/2027', 'Another course')$$,
                    'the same code in other capitals is refused', '23505');
select tests.throws($$insert into public.programmes (code, name) values ('', 'Empty code')$$, 'an empty code is refused', '23514');
select tests.throws($$insert into public.programmes (code, name) values (repeat('A', 31), 'Long code')$$, 'at most 30 characters', '23514');
select tests.throws($$insert into public.programmes (code, name) values (' A1 ', 'Spaced code')$$, 'no spaces around the code', '23514');
select tests.lives($$update public.programmes set code = 'NEW CODE' where name = 'Free code course'$$, 'the code can be changed');
reset role;

select tests.authenticate_as('participant@stdp.test');
update public.programmes set code = 'HACK' where name = 'Free code course';
reset role;
select tests.ok((select code = 'NEW CODE' from public.programmes where name = 'Free code course'), 'a participant cannot change a code');

rollback;
