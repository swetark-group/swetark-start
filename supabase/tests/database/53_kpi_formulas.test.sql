-- Phase 71: free-form KPI formulas — proposed design PD-15.7
begin;
select tests.authenticate_as('superadmin@stdp.test');
select set_config('test.org', (select id::text from public.organisations order by created_at limit 1), false);

select tests.lives(format($$select public.save_kpi_formula('%s', 'Members plus ten', 'members_joined', 'add', null, 10, false)$$, current_setting('test.org')), 'an administrator saves a formula with a number');
select tests.lives(format($$select public.save_kpi_formula('%s', 'Pass rate', 'exams_passed', 'divide', 'enrolments_started', null, true)$$, current_setting('test.org')), 'an administrator saves a formula with two measures');
select tests.lives(format($$select public.save_kpi_formula('%s', 'Never defined', 'members_joined', 'divide', 'certificates_issued', null, false)$$, current_setting('test.org')), 'a formula that divides by a measure that may be zero is allowed');

-- values are counted from recorded data: they match the scorecard figure for the same measure and period
select public.set_kpi_target(current_setting('test.org')::uuid, 'members_joined', 1000, current_date - 30, current_date + 30, 'check');
select tests.ok((select f.left_value = k.actual and f.result = k.actual + 10 and f.expression = 'People joined + 10'
                   from public.kpi_formula_values(current_date - 30, current_date + 30) f, public.kpi_progress() k
                  where f.name = 'Members plus ten' and k.metric_code = 'members_joined'), 'the formula uses the same count as the scorecard');
select tests.ok((select expression = 'Exam results passed ÷ Enrolments started × 100' and as_percent from public.kpi_formula_values(current_date - 30, current_date + 30) where name = 'Pass rate'), 'the working is written out');
select tests.ok((select (result is null) = (right_value = 0) from public.kpi_formula_values(current_date - 30, current_date + 30) where name = 'Pass rate'), 'a division by zero gives no result');
select tests.ok((select result is null from public.kpi_formula_values('2000-01-01', '2000-01-02') where name = 'Never defined'), 'no result when dividing by zero in a period with nothing recorded');

-- validation
select tests.throws(format($$select public.save_kpi_formula('%s', 'ab', 'members_joined', 'add', null, 1, false)$$, current_setting('test.org')), 'a name needs 3 characters', '22023');
select tests.throws(format($$select public.save_kpi_formula('%s', 'Bad measure', 'bogus', 'add', null, 1, false)$$, current_setting('test.org')), 'an unknown measure is refused', '22023');
select tests.throws(format($$select public.save_kpi_formula('%s', 'Bad operation', 'members_joined', 'power', null, 1, false)$$, current_setting('test.org')), 'an unknown operation is refused', '22023');
select tests.throws(format($$select public.save_kpi_formula('%s', 'Both given', 'members_joined', 'add', 'exams_passed', 1, false)$$, current_setting('test.org')), 'a measure and a number together are refused', '22023');
select tests.throws(format($$select public.save_kpi_formula('%s', 'Neither given', 'members_joined', 'add', null, null, false)$$, current_setting('test.org')), 'neither a measure nor a number is refused', '22023');
select tests.throws(format($$select public.save_kpi_formula('%s', 'Pass rate', 'exams_passed', 'divide', 'enrolments_started', null, true)$$, current_setting('test.org')), 'a second active formula with the same name is refused', '23505');
select tests.throws($$select * from public.kpi_formula_values(current_date, current_date - 1)$$, 'an end before the start is refused', '22023');

-- removing a formula
select tests.lives(format($$select public.retire_kpi_formula((select id from public.kpi_formulas where organisation_id = '%s' and name = 'Never defined'))$$, current_setting('test.org')), 'a formula can be removed');
select tests.ok(not exists (select 1 from public.kpi_formula_values(current_date - 30, current_date + 30) where name = 'Never defined'), 'a removed formula is no longer shown');
select tests.lives(format($$select public.save_kpi_formula('%s', 'Never defined', 'members_joined', 'add', null, 1, false)$$, current_setting('test.org')), 'a removed formula''s name can be used again');
reset role;

-- a participant can neither define nor see formulas
select tests.authenticate_as('participant@stdp.test');
select tests.throws(format($$select public.save_kpi_formula('%s', 'Sneaky', 'members_joined', 'add', null, 1, false)$$, current_setting('test.org')), 'a participant cannot define a formula', '42501');
select tests.throws($$select * from public.kpi_formula_values(current_date - 30, current_date)$$, 'a participant cannot read formula values', '42501');
select tests.ok((select count(*) = 0 from public.kpi_formulas), 'a participant cannot read the formulas table');
reset role;
rollback;
