-- Starter skill catalogue (the Project Authority's request in chat, 21 Dec 2026). Run ONCE per Supabase project by a database
-- owner (SQL editor); it is safe to run again (what exists is skipped). NOT a migration: master data is not pre-loaded by migrations
-- (decision 10.85), so it stays out of the test databases.
--
-- It uses the normal master-data lifecycle (10.87): every field and skill is created as a proposal (no proposer), then the Super
-- Administrator moves it through under review -> approved -> active with the real `master_data_transition` function, so the history
-- and audit trail show who approved it. Fields (parents) are released before the skills under them.
-- Skills are the names people claim in My Skill Passport; the field is the heading they sit under.
do $$
declare
  v_type uuid;
  v_admin uuid;
  v_row text;
  v_field text;
  v_skill text;
  v_parent uuid;
  v_id uuid;
  v_status public.master_data_status;
  v_ids uuid[] := '{}';
  v_made integer := 0;
  v_moved integer := 0;
  v_catalogue text[] := array[
    'Communication and language::Verbal communication|Written communication|Business writing|Public speaking|Presentation skills|Active listening|Negotiation|English speaking|Hindi|Gujarati|Report writing|Email etiquette',
    'Computer and office tools::Microsoft Excel|Microsoft PowerPoint|Microsoft Word|Microsoft Outlook|Google Workspace|Typing|Data entry|Document management',
    'Finance and accounting::Tally|Bookkeeping|GST filing|Income tax filing|Financial modelling|Budgeting and forecasting|Accounts payable and receivable|Auditing|Payroll accounting|Costing',
    'Data and analytics::SQL|Power BI|Tableau|Python for data|Data visualisation|Statistics|Data cleaning|Reporting and dashboards|Business analysis',
    'Information technology::Web development|Java|Python|JavaScript|Database administration|Cloud computing|Cybersecurity|Computer networking|Software testing|Technical support',
    'Sales and marketing::Sales|Lead generation|Digital marketing|Social media marketing|Search engine optimisation|Content writing|Email marketing|Market research|Customer relationship management|Brand management',
    'Management and leadership::Team management|Project management|Time management|Planning and organising|Decision making|Problem solving|Delegation|Conflict resolution|Change management|Strategic thinking',
    'Human resources::Recruitment|Onboarding|Payroll processing|Training and development|Employee relations|Performance management|HR policies and compliance|Interviewing',
    'Operations and supply chain::Inventory management|Logistics|Procurement|Warehouse operations|Quality control|Process improvement|Vendor management|Production planning',
    'Customer service::Customer handling|Complaint resolution|Telecalling|Call centre operations|Chat and email support|Customer retention|Service quality',
    'Engineering and technical::AutoCAD|Electrical maintenance|Mechanical maintenance|Machine operation|Technical drawing|Equipment troubleshooting|Industrial safety|Civil site supervision',
    'Healthcare::Patient care|First aid|Medical records|Medical coding|Pharmacy assistance|Infection control|Nursing assistance',
    'Education and training::Teaching|Curriculum design|Mentoring and coaching|Classroom management|Training delivery|Assessment and evaluation',
    'Creative and design::Graphic design|Canva|Adobe Photoshop|Video editing|Photography|UI and UX design|Copywriting|Animation',
    'Legal and compliance::Contract drafting|Regulatory compliance|Company law|Labour law|Legal research|Documentation and record keeping',
    'Hospitality and retail::Front office|Food safety|Housekeeping|Retail sales|Visual merchandising|Point of sale systems|Stock replenishment|Event coordination',
    'Personal effectiveness::Teamwork|Adaptability|Critical thinking|Creativity|Emotional intelligence|Work ethic|Self-motivation|Attention to detail|Interpersonal skills'
  ];
begin
  select id into v_type from public.master_data_types where code = 'skill';
  if v_type is null then raise exception 'The skill master-data type is missing'; end if;

  -- the Super Administrator who will approve (the first active holder of the super_admin role)
  select m.user_id into v_admin
    from public.organisation_memberships m
    join public.membership_roles mr on mr.membership_id = m.id and mr.status = 'active'
    join public.roles r on r.id = mr.role_id and r.code = 'super_admin'
   where m.status = 'active'
   order by m.created_at limit 1;
  if v_admin is null then raise exception 'No active Super Administrator found to approve the skills'; end if;

  -- 1. create the proposals (fields first, then skills), skipping what exists
  foreach v_row in array v_catalogue loop
    v_field := split_part(v_row, '::', 1);
    select id into v_parent from public.master_data_records
     where type_id = v_type and parent_id is null and name_key = private.normalise_name(v_field)
       and status not in ('merged', 'archived');
    if v_parent is null then
      insert into public.master_data_records (type_id, name, description)
      values (v_type, v_field, 'Field of work or study; the skills under it are claimed in the Skill Passport.')
      returning id into v_parent;
      v_made := v_made + 1;
    end if;
    v_ids := v_ids || v_parent;
    foreach v_skill in array string_to_array(split_part(v_row, '::', 2), '|') loop
      select id into v_id from public.master_data_records
       where type_id = v_type and parent_id = v_parent and name_key = private.normalise_name(v_skill)
         and status not in ('merged', 'archived');
      if v_id is null then
        insert into public.master_data_records (type_id, name, parent_id) values (v_type, v_skill, v_parent) returning id into v_id;
        v_made := v_made + 1;
      end if;
      v_ids := v_ids || v_id;
    end loop;
  end loop;

  -- 2. the Super Administrator approves and releases them through the real lifecycle (fields come first in the list)
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin::text, 'role', 'authenticated')::text, true);
  set local role authenticated;
  foreach v_id in array v_ids loop
    loop
      select status into v_status from public.master_data_records where id = v_id;
      exit when v_status not in ('proposed', 'under_review', 'approved');
      perform public.master_data_transition(
        v_id,
        case v_status when 'proposed' then 'under_review' when 'under_review' then 'approved' else 'active' end::public.master_data_status,
        'Starter skill catalogue approved by the Project Authority');
      v_moved := v_moved + 1;
    end loop;
  end loop;
  reset role;
  raise notice 'Starter skill catalogue: % records created, % lifecycle steps taken', v_made, v_moved;
end;
$$;
