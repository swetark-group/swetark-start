-- Starter industries and job roles (the Project Authority's request in chat, 21 Dec 2026). Run ONCE per Supabase project by a database
-- owner (SQL editor); safe to run again (what exists is skipped). NOT a migration: master data is not pre-loaded by migrations
-- (decision 10.85). It fills the Industries and Job roles lists in My Skill Passport -> Employment preferences, which were empty.
--
-- Same method as starter_skill_catalogue.sql: each name is created as a proposal, then the Super Administrator moves it through
-- under review -> approved -> active with the real `master_data_transition` function (history and audit show who approved it).
do $$
declare
  v_admin uuid;
  v_type uuid;
  v_name text;
  v_id uuid;
  v_status public.master_data_status;
  v_ids uuid[] := '{}';
  v_made integer := 0;
  v_moved integer := 0;
  v_set record;
  v_sets jsonb := jsonb_build_array(
    jsonb_build_object('type', 'industry', 'names', jsonb_build_array(
      'Information technology and software', 'Banking and financial services', 'Insurance', 'Manufacturing',
      'Retail and e-commerce', 'Healthcare and pharmaceuticals', 'Education and training', 'Hospitality and tourism',
      'Logistics and supply chain', 'Construction and real estate', 'Telecommunications', 'Media and entertainment',
      'Automobile', 'Agriculture and food processing', 'Energy and utilities', 'FMCG', 'Textiles and apparel',
      'Government and public sector', 'Non-profit and social sector', 'Legal services', 'Consulting and professional services',
      'Marketing and advertising', 'Human resources and staffing', 'Engineering services', 'Chemicals',
      'Aviation', 'BPO and customer support', 'Start-ups')),
    jsonb_build_object('type', 'job_role', 'names', jsonb_build_array(
      'Accountant', 'Accounts Executive', 'Administrative Assistant', 'Business Analyst', 'Business Development Executive',
      'Customer Support Executive', 'Content Writer', 'Data Analyst', 'Data Entry Operator', 'Digital Marketing Executive',
      'Financial Analyst', 'Graphic Designer', 'HR Executive', 'Recruiter', 'Software Developer', 'Web Developer',
      'Software Tester', 'Network Engineer', 'Sales Executive', 'Sales Manager', 'Operations Executive', 'Operations Manager',
      'Project Manager', 'Team Leader', 'Office Manager', 'Receptionist', 'Teacher', 'Trainer', 'Telecaller', 'Store Manager',
      'Supply Chain Executive', 'Procurement Executive', 'Quality Analyst', 'Production Supervisor', 'Mechanical Engineer',
      'Electrical Engineer', 'Civil Engineer', 'Nurse', 'Medical Coder', 'Compliance Officer', 'Auditor', 'Tax Consultant',
      'Company Secretary', 'Legal Assistant', 'Marketing Manager', 'Social Media Manager', 'UI and UX Designer', 'Video Editor'))
  );
begin
  select m.user_id into v_admin
    from public.organisation_memberships m
    join public.membership_roles mr on mr.membership_id = m.id and mr.status = 'active'
    join public.roles r on r.id = mr.role_id and r.code = 'super_admin'
   where m.status = 'active'
   order by m.created_at limit 1;
  if v_admin is null then raise exception 'No active Super Administrator found to approve the records'; end if;

  -- 1. create the proposals, skipping what exists
  for v_set in select e->>'type' as type_code, e->'names' as names from jsonb_array_elements(v_sets) e loop
    select id into v_type from public.master_data_types where code = v_set.type_code;
    if v_type is null then raise exception 'Master-data type % is missing', v_set.type_code; end if;
    for v_name in select jsonb_array_elements_text(v_set.names) loop
      select id into v_id from public.master_data_records
       where type_id = v_type and parent_id is null and name_key = private.normalise_name(v_name)
         and status not in ('merged', 'archived');
      if v_id is null then
        insert into public.master_data_records (type_id, name) values (v_type, v_name) returning id into v_id;
        v_made := v_made + 1;
      end if;
      v_ids := v_ids || v_id;
    end loop;
  end loop;

  -- 2. the Super Administrator approves and releases them through the real lifecycle
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated')::text, true);
  set local role authenticated;
  foreach v_id in array v_ids loop
    loop
      select status into v_status from public.master_data_records where id = v_id;
      exit when v_status not in ('proposed', 'under_review', 'approved');
      perform public.master_data_transition(
        v_id,
        case v_status when 'proposed' then 'under_review' when 'under_review' then 'approved' else 'active' end::public.master_data_status,
        'Starter industries and job roles approved by the Project Authority');
      v_moved := v_moved + 1;
    end loop;
  end loop;
  reset role;
  raise notice 'Starter industries and job roles: % records created, % lifecycle steps taken', v_made, v_moved;
end;
$$;
