-- Master data governance (decisions 10.85–10.88): lifecycle, stewards, aliases, merge
begin;

-- ---------------------------------------------------------------- catalogue
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select count(*) from public.master_data_types) = 9,
  'every signed-in person can read the nine approved master-data types (10.85)');
select tests.throws(
  format($$insert into public.master_data_records (type_id, name) values ('%s', 'Sneaky skill')$$,
         tests.md_type_id('skill')),
  'a participant cannot propose master data', '42501');
select tests.throws($$update public.master_data_types set name = 'x'$$,
  'the type catalogue is read-only through the API', '42501');
select tests.throws($$select * from public.master_data_counters$$,
  'identifier counters are not reachable through the API', '42501');
reset role;

-- ---------------------------------------------------------------- proposing
select tests.authenticate_as('orgadmin@stdp.test');
select tests.lives(
  format($$insert into public.master_data_records (type_id, name, description)
           values ('%s', '  Python   programming ', 'General-purpose language')$$, tests.md_type_id('skill')),
  'an organisation administrator can propose a master-data record');
select tests.ok(
  (select identifier from public.master_data_records where name = 'Python programming') = 'SKL-000001',
  'a permanent identifier is generated and the name is normalised');
select tests.ok(tests.md_status('Python programming') = 'proposed', 'new records start as Proposed (10.87)');
select tests.throws(
  format($$insert into public.master_data_records (type_id, name, status) values ('%s', 'Forced active', 'active')$$,
         tests.md_type_id('skill')),
  'status cannot be chosen on insert', '42501');
select tests.throws(
  $$update public.master_data_records set status = 'active' where name = 'Python programming'$$,
  'status cannot be changed by a direct update', '42501');
select tests.throws(
  $$update public.master_data_records set identifier = 'SKL-999999' where name = 'Python programming'$$,
  'the permanent identifier cannot be changed', '42501');
select tests.throws(
  format($$insert into public.master_data_records (type_id, name) values ('%s', 'python PROGRAMMING')$$,
         tests.md_type_id('skill')),
  'a duplicate name (case/spacing-insensitive) is refused (10.88)', '23505');
select tests.ok(
  (select count(*) from public.find_master_data_duplicates('skill', 'PYTHON  programming')) = 1,
  'duplicate detection finds the existing record');
select tests.throws(
  format($$insert into public.master_data_records (type_id, name, parent_id) values ('%s', 'Warehouse', '%s')$$,
         tests.md_type_id('job_role'), tests.md_id('Python programming')),
  'a flat type cannot have a parent', '23514');
reset role;

select tests.authenticate_as('participant@stdp.test');
select tests.ok((select count(*) from public.master_data_records) = 0,
  'a participant cannot see unreleased (proposed) records');
reset role;
select tests.authenticate_as('verifier@stdp.test');
select tests.ok((select count(*) from public.master_data_records where name = 'Python programming') = 1,
  'a reader (masterdata.read) can see unreleased records');
reset role;

-- ---------------------------------------------------------------- lifecycle
select tests.authenticate_as('orgadmin@stdp.test');
select tests.lives(
  format($$select public.master_data_transition('%s', 'under_review', null)$$, tests.md_id('Python programming')),
  'the proposer can submit a proposal for review');
select tests.throws(
  format($$select public.master_data_transition('%s', 'approved', null)$$, tests.md_id('Python programming')),
  'an organisation administrator cannot approve', '42501');
select tests.ok(
  tests.denied_or_no_rows($$update public.master_data_records set name = 'Python v2' where name = 'Python programming'$$),
  'a record under review cannot be edited by its proposer');
reset role;

select tests.authenticate_as('superadmin@stdp.test');
select tests.throws(
  format($$select public.master_data_transition('%s', 'active', null)$$, tests.md_id('Python programming')),
  'Under Review cannot jump straight to Active', '23514');
select tests.lives(
  format($$select public.master_data_transition('%s', 'approved', null)$$, tests.md_id('Python programming')),
  'a different person (platform approver) can approve');
select tests.lives(
  format($$select public.master_data_transition('%s', 'active', null)$$, tests.md_id('Python programming')),
  'an approved record can be released as Active');
select tests.ok(
  (select approved_by from public.master_data_records where name = 'Python programming') = auth.uid(),
  'the approver is recorded');
reset role;

select tests.authenticate_as('participant@stdp.test');
select tests.ok((select count(*) from public.master_data_records where name = 'Python programming') = 1,
  'an Active record is visible to every signed-in person');
reset role;

-- maker–checker (configurable)
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives(
  format($$insert into public.master_data_records (type_id, name) values ('%s', 'Data analysis')$$,
         tests.md_type_id('skill')),
  'a platform administrator can also propose');
select tests.lives(
  format($$select public.master_data_transition('%s', 'under_review', null)$$, tests.md_id('Data analysis')),
  'and submit it');
select tests.throws(
  format($$select public.master_data_transition('%s', 'approved', null)$$, tests.md_id('Data analysis')),
  'the proposer cannot approve their own proposal (separate approver)', '42501');
reset role;
update public.system_settings set value = 'false' where key = 'masterdata.require_separate_approver';
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives(
  format($$select public.master_data_transition('%s', 'approved', null)$$, tests.md_id('Data analysis')),
  'with the setting off, one person can approve their own proposal');
select tests.throws(
  format($$select public.master_data_transition('%s', 'archived', null)$$, tests.md_id('Data analysis')),
  'Approved cannot be archived directly', '23514');
select tests.lives(
  format($$select public.master_data_transition('%s', 'active', null)$$, tests.md_id('Data analysis')),
  'released');
reset role;
update public.system_settings set value = 'true' where key = 'masterdata.require_separate_approver';

-- ---------------------------------------------------------------- hierarchy
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives(
  format($$insert into public.master_data_records (type_id, name, parent_id) values ('%s', 'Python for data', '%s')$$,
         tests.md_type_id('skill'), tests.md_id('Python programming')),
  'a hierarchical type accepts a child record');
select tests.throws(
  format($$update public.master_data_records set parent_id = '%s' where name = 'Python programming'$$,
         tests.md_id('Python for data')),
  'a record cannot be placed under its own descendant', '23514');
select tests.throws(
  format($$insert into public.master_data_records (type_id, name, parent_id) values ('%s', 'Mismatch', '%s')$$,
         tests.md_type_id('industry'), tests.md_id('Python programming')),
  'a parent must be of the same type', '23514');
reset role;

-- ---------------------------------------------------------------- deprecation needs a reason
select tests.authenticate_as('superadmin@stdp.test');
select tests.throws(
  format($$select public.master_data_transition('%s', 'deprecated', 'no')$$, tests.md_id('Data analysis')),
  'deprecating requires a reason of at least 5 characters', '22023');
select tests.lives(
  format($$select public.master_data_transition('%s', 'deprecated', 'Superseded by a newer framework')$$,
         tests.md_id('Data analysis')),
  'an Active record can be Deprecated with a reason');
select tests.ok(
  exists (select 1 from public.audit_events
          where table_name = 'master_data_records'
            and record_id = tests.md_id('Data analysis')::text
            and new_data ->> 'status' = 'deprecated'
            and change_reason = 'Superseded by a newer framework'),
  'the reason is recorded in the audit trail');
select tests.ok(
  (select count(*) from public.master_data_status_history where record_id = tests.md_id('Data analysis')) = 5,
  'status history holds every step (created, review, approved, active, deprecated)');
reset role;

-- ---------------------------------------------------------------- aliases
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives(
  format($$insert into public.master_data_aliases (record_id, alias) values ('%s', 'Py')$$,
         tests.md_id('Python programming')),
  'a platform administrator can add an alias');
select tests.throws(
  format($$insert into public.master_data_aliases (record_id, alias) values ('%s', ' py ')$$,
         tests.md_id('Data analysis')),
  'an alias cannot be used twice in the same type', '23505');
select tests.ok(
  (select count(*) from public.find_master_data_duplicates('skill', 'PY')) = 1,
  'duplicate detection also matches aliases');
select tests.throws(
  $$delete from public.master_data_aliases$$, 'aliases cannot be deleted through the API', '42501');
select tests.lives(
  $$update public.master_data_aliases set status = 'inactive' where alias = 'Py'$$,
  'an alias can be retired instead');
select tests.lives(
  format($$insert into public.master_data_aliases (record_id, alias) values ('%s', 'Py')$$,
         tests.md_id('Data analysis')),
  'a retired alias can be reused');
reset role;

-- ---------------------------------------------------------------- merge
select tests.authenticate_as('orgadmin@stdp.test');
select tests.lives(
  format($$insert into public.master_data_records (type_id, name) values ('%s', 'Python programming language')$$,
         tests.md_type_id('skill')),
  'a near-duplicate is proposed');
select tests.lives(
  format($$insert into public.master_data_records (type_id, name, parent_id) values ('%s', 'Python scripting', '%s')$$,
         tests.md_type_id('skill'), tests.md_id('Python programming language')),
  'with a child record under it');
select tests.lives(
  format($$select public.master_data_transition('%s', 'under_review', null)$$, tests.md_id('Python programming language')),
  'and submitted');
reset role;

select tests.authenticate_as('superadmin@stdp.test');
select tests.lives(
  format($$select public.master_data_transition('%s', 'approved', null)$$, tests.md_id('Python programming language')),
  'approved');
select tests.lives(
  format($$select public.master_data_transition('%s', 'active', null)$$, tests.md_id('Python programming language')),
  'and released');
select tests.lives(
  format($$select public.master_data_transition('%s', 'under_review', null)$$, tests.md_id('Python for data')),
  'the earlier child record is submitted');
reset role;
select tests.authenticate_as('orgadmin@stdp.test');
select tests.throws(
  format($$select public.master_data_merge('%s', '%s', 'Duplicate of Python programming')$$,
         tests.md_id('Python programming language'), tests.md_id('Python programming')),
  'an organisation administrator cannot merge', '42501');
reset role;

select tests.authenticate_as('superadmin@stdp.test');
select tests.throws(
  format($$select public.master_data_merge('%s', '%s', 'dup')$$,
         tests.md_id('Python programming language'), tests.md_id('Python programming')),
  'a merge needs a reason of at least 5 characters', '22023');
select tests.throws(
  format($$select public.master_data_merge('%s', '%s', 'Cannot merge into itself')$$,
         tests.md_id('Python programming'), tests.md_id('Python programming')),
  'a record cannot be merged into itself', '23514');
select tests.throws(
  format($$select public.master_data_merge('%s', '%s', 'Target is not released yet')$$,
         tests.md_id('Python programming'), tests.md_id('Python for data')),
  'the surviving record must be Active', '23514');
reset role;
update public.system_settings set value = 'false' where key = 'masterdata.require_separate_approver';
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives(
  format($$select public.master_data_transition('%s', 'approved', null)$$, tests.md_id('Python for data')),
  'child record approved (separate-approver setting is off for this step)');
select tests.lives(
  format($$select public.master_data_transition('%s', 'active', null)$$, tests.md_id('Python for data')),
  'child record released (its parent is Active)');
reset role;
update public.system_settings set value = 'true' where key = 'masterdata.require_separate_approver';
select tests.authenticate_as('superadmin@stdp.test');
select tests.throws(
  format($$select public.master_data_merge('%s', '%s', 'Parent into its own child')$$,
         tests.md_id('Python programming'), tests.md_id('Python for data')),
  'a record cannot be merged into its own descendant', '23514');

select tests.lives(
  format($$select public.master_data_merge('%s', '%s', 'Duplicate of Python programming')$$,
         tests.md_id('Python programming language'), tests.md_id('Python programming')),
  'duplicates can be merged by a platform merger (10.88)');
select tests.ok(tests.md_status('Python programming language') = 'merged', 'the source is Merged, not deleted');
select tests.ok(
  (select merged_into_id from public.master_data_records where name = 'Python programming language')
    = tests.md_id('Python programming'),
  'the source points to the surviving record');
select tests.ok(
  exists (select 1 from public.master_data_aliases
          where record_id = tests.md_id('Python programming') and alias = 'Python programming language' and status = 'active'),
  'the old name is kept as an alias of the surviving record');
select tests.ok(
  (select parent_id from public.master_data_records where name = 'Python scripting') = tests.md_id('Python programming'),
  'child records follow the surviving record');
select tests.ok(
  (select id from public.resolve_master_data_record(tests.md_identifier('Python programming language')))
    = tests.md_id('Python programming'),
  'the old permanent identifier still resolves to the surviving record (historical mapping)');
select tests.throws(
  format($$select public.master_data_merge('%s', '%s', 'Merging twice is not allowed')$$,
         tests.md_id('Python programming language'), tests.md_id('Python programming')),
  'an already merged record cannot be merged again', '23514');
reset role;

select tests.throws(
  $$update public.master_data_records set description = 'edit' where name = 'Python programming language'$$,
  'a merged record is read-only even for privileged database paths', '42501');

-- ---------------------------------------------------------------- rejected proposals stay private
select tests.authenticate_as('orgadmin@stdp.test');
select tests.lives(
  format($$insert into public.master_data_records (type_id, name) values ('%s', 'Rejected idea')$$, tests.md_type_id('skill')),
  'a proposal is raised');
select tests.lives(
  format($$select public.master_data_transition('%s', 'under_review', null)$$, tests.md_id('Rejected idea')),
  'and submitted');
reset role;
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives(
  format($$select public.master_data_transition('%s', 'archived', 'Not in scope of the programme')$$, tests.md_id('Rejected idea')),
  'a reviewer can reject it');
reset role;
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select count(*) from public.master_data_records where name = 'Rejected idea') = 0,
  'a rejected, never-approved proposal is not visible to participants');
reset role;

-- ---------------------------------------------------------------- database-level guards (all write paths)
select tests.lives(
  format($$insert into public.master_data_records (type_id, name) values ('%s', 'Scratch skill')$$, tests.md_type_id('skill')),
  'a scratch proposal is created directly in the database');
select tests.throws(
  $$update public.master_data_records set status = 'active' where name = 'Scratch skill'$$,
  'the database refuses Proposed → Active on every write path', '23514');
select tests.throws(
  $$update public.master_data_status_history set reason = 'tampered'$$,
  'status history is append-only', '42501');
select tests.throws(
  $$delete from public.master_data_records where name = 'Scratch skill'$$,
  'records referenced by history cannot be hard-deleted', '23503');

-- ---------------------------------------------------------------- stewards (10.86)
select tests.authenticate_as('superadmin@stdp.test');
select tests.lives(
  format($$insert into public.master_data_stewards (type_id, user_id, steward_role)
           values ('%s', '%s', 'owner')$$, tests.md_type_id('skill'), tests.user_id('orgadmin@stdp.test')),
  'a platform administrator can assign a steward');
select tests.throws(
  format($$update public.master_data_stewards set steward_role = 'approver' where user_id = '%s'$$,
         tests.user_id('orgadmin@stdp.test')),
  'a steward assignment cannot be re-pointed (only ended)', '42501');
select tests.lives(
  format($$update public.master_data_stewards set status = 'inactive' where user_id = '%s'$$,
         tests.user_id('orgadmin@stdp.test')),
  'a steward assignment can be ended while history is kept');
reset role;
select tests.authenticate_as('participant@stdp.test');
select tests.ok((select count(*) from public.master_data_stewards) = 0, 'participants cannot see stewards');
reset role;
select tests.authenticate_as('orgadmin@stdp.test');
select tests.throws(
  format($$insert into public.master_data_stewards (type_id, user_id, steward_role)
           values ('%s', '%s', 'owner')$$, tests.md_type_id('skill'), tests.user_id('orgadmin@stdp.test')),
  'an organisation administrator cannot assign stewards', '42501');
reset role;

rollback;
