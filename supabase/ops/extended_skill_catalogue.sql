-- Extended skill catalogue (the Project Authority's request in chat, 25 Dec 2026): 785 more skills and 21 more fields.
-- Run ONCE per Supabase project by a database owner, after starter_skill_catalogue.sql; safe to run again (what exists is
-- skipped, including a skill already listed under another field). NOT a migration (decision 10.85). Same lifecycle as the
-- starter list: proposed, then moved to active by the Super Administrator through `master_data_transition`.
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
    'Communication and language::Technical writing|Proofreading|Editing|Storytelling|Meeting facilitation|Minute writing|Cross-cultural communication|Client communication|Persuasion|Debating|Translation|Interpretation|Transcription|Sign language|Marathi|Bengali|Tamil|Telugu|Kannada|Malayalam|Punjabi|Urdu|Odia|Assamese|Sanskrit|Arabic|French|German|Spanish|Japanese|Mandarin Chinese|Korean|Russian|Portuguese|Italian',
    'Computer and office tools::Advanced Excel|Excel macros and VBA|Pivot tables|Google Sheets|Google Docs|Google Slides|Microsoft Teams|Zoom meetings|Microsoft Access|Microsoft Project|SharePoint|Notion|Trello|Jira|Slack|Calendar management|Email management|File management|PDF tools|Video conferencing|Basic computer operation|Smartphone apps|Internet research|Speed typing|Keyboard shortcuts|Mail merge',
    'Finance and accounting::Financial accounting|Management accounting|Cost accounting|Financial reporting|Financial statement analysis|Indian Accounting Standards|IFRS|US GAAP|Bank reconciliation|General ledger|Fixed asset accounting|Consolidation of accounts|Month end closing|Cash flow management|Working capital management|Treasury management|Credit control|Accounting software|Zoho Books|QuickBooks|Xero|SAP FICO|Oracle Financials|Financial planning and analysis|Variance analysis|Business valuation|Due diligence|Mergers and acquisitions|Capital budgeting|Corporate finance|Project finance|Debt syndication|Fund accounting|Shared services accounting',
    'Taxation::Direct taxation|Indirect taxation|GST compliance|GST audit|TDS and TCS|Corporate tax|International taxation|Transfer pricing|Tax planning|Tax audit|Tax litigation support|Customs duty|Foreign Trade Policy|US taxation|UK taxation|VAT',
    'Audit and risk::Internal audit|Statutory audit|Concurrent audit|Stock audit|Forensic accounting|Fraud detection|Internal controls|Enterprise risk management|Credit risk analysis|Market risk analysis|Operational risk|Information systems audit|SOX compliance|Process audit|Risk assessment|Business continuity planning',
    'Banking and insurance::Retail banking|Corporate banking|Trade finance|Letters of credit|Bank guarantees|Loan processing|Credit appraisal|Credit underwriting|Loan recovery|Branch operations|Digital banking|UPI and digital payments|KYC verification|Anti-money laundering|NBFC operations|Microfinance|Life insurance|General insurance|Health insurance|Insurance underwriting|Claims processing|Actuarial analysis|Reinsurance|Cash handling',
    'Investments and wealth management::Equity research|Fundamental analysis|Technical analysis|Portfolio management|Wealth management|Mutual funds|Fixed income analysis|Derivatives|Commodity markets|Currency markets|Alternative investment funds|Private equity|Venture capital|Real estate investment trusts|Financial advisory|Retirement planning|Estate planning|Stock broking operations|Depository operations|Investment banking|IPO process|Fund raising|Investor relations|Family office services',
    'GIFT City and international finance::IFSC regulations|IFSCA compliance|GIFT City fund setup|Offshore banking|International financial services|FEMA compliance|Foreign exchange management|Cross-border payments|Global in-house centre operations|Global capability centre operations|Aircraft leasing|Ship leasing|Bullion exchange operations|International insurance|Fund administration|Transfer agency services|SEZ compliance|NRI services|Overseas direct investment|Global accounting services|FinTech regulation',
    'Data and analytics::Data analysis|Data modelling|Data warehousing|ETL development|Big data|Apache Spark|Hadoop|R programming|SAS|SPSS|Looker|Qlik Sense|Predictive analytics|Financial analytics|Marketing analytics|HR analytics|Data governance|Data quality management|Database querying|Excel dashboards|DAX|Power Query|Survey analysis|Forecasting techniques|Operations research|Econometrics|GIS mapping',
    'Artificial intelligence and automation::Machine learning|Deep learning|Natural language processing|Computer vision|Generative AI tools|Prompt writing|AI-assisted research|Robotic process automation|UiPath|Power Automate|Zapier|Chatbot design|AI governance|Data labelling|Model evaluation|Recommendation systems|MLOps|No-code app building',
    'Software development::Java programming|JavaScript programming|TypeScript|C programming|C++|C#|PHP|Ruby|Go|Rust|Swift|Kotlin|HTML and CSS|React|Angular|Vue|Node.js|Django|Spring Boot|.NET|Android app development|iOS app development|Flutter|React Native|REST APIs|GraphQL|Git version control|Unit testing|Test automation|Selenium|Software design|System architecture|Agile and Scrum|DevOps|WordPress|Shopify|Salesforce development|SAP ABAP|Embedded programming|Game development|Blockchain development',
    'Information technology::SQL Server|Oracle database|PostgreSQL|MySQL|MongoDB|Linux administration|Windows Server|IT helpdesk|Hardware repair|Laptop and desktop maintenance|Printer support|IT asset management|ITIL service management|SAP|Oracle ERP|ERP implementation|CRM administration|Website maintenance|Domain and hosting management|Backup and recovery|IT procurement|Systems analysis|Business systems analysis',
    'Cloud and infrastructure::Amazon Web Services|Microsoft Azure|Google Cloud|Docker|Kubernetes|Terraform|Continuous integration and delivery|Network administration|Routing and switching|Firewall configuration|Virtualisation|Server monitoring|Data centre operations|Site reliability engineering|Serverless computing|Storage administration',
    'Cybersecurity and privacy::Ethical hacking|Penetration testing|Vulnerability assessment|Security operations monitoring|Incident response|Identity and access management|Application security|Network security|Cloud security|Digital forensics|Data privacy|DPDP Act compliance|GDPR compliance|ISO 27001|Security awareness|Cryptography',
    'Sales and marketing::Field sales|Inside sales|Business development|B2B sales|B2C sales|Key account management|Sales forecasting|Channel sales|Insurance sales|Banking product sales|Real estate sales|Telesales|Cold calling|Proposal writing|Tender and bid management|Pricing|Product marketing|Performance marketing|Google Ads|Meta Ads|Marketing strategy|Campaign management|Influencer marketing|Affiliate marketing|E-commerce marketing|Marketplace management|Public relations|Event marketing|Referral marketing|Customer segmentation|Competitor analysis|Networking and relationship building',
    'Media and communication::Journalism|News writing|Blogging|Script writing|Voice-over|Anchoring|Podcast production|Radio production|Television production|Film production|Sound editing|Community management|YouTube channel management|Social media content creation|Media planning|Corporate communication|Publishing',
    'Creative and design::Adobe Illustrator|Adobe InDesign|Adobe Premiere Pro|Adobe After Effects|CorelDRAW|Figma|Wireframing|Typography|Branding and identity design|Logo design|Illustration|Drawing and sketching|Motion graphics|3D modelling|Interior design|Fashion design|Textile design|Jewellery design|Product design|Packaging design|Presentation design|Infographic design|Print production|Calligraphy|Music|Dance|Acting|Fine arts|Handicrafts',
    'Management and leadership::Leadership|People management|Goal setting|Performance coaching|Stakeholder management|Programme management|Portfolio and programme governance|Operations management|General management|Business planning|Business strategy|Financial management|Budget management|Meeting management|Risk-based decision making|Crisis management|Corporate governance|Management reporting|OKR and KPI management|Lean management|Six Sigma|PMP practices|Product management|Innovation management|Office administration|Executive assistance|Coordination',
    'Entrepreneurship and business::Business model design|Startup planning|Feasibility study|Business plan writing|Fund pitching|Franchise management|Small business management|Family business management|E-commerce operations|Dropshipping|Freelancing|Client acquisition|Partnership development|Import and export business|Market entry planning|Government scheme advisory|MSME registration|Company incorporation|Business consulting',
    'Human resources::Talent acquisition|Sourcing candidates|Screening resumes|Campus recruitment|Employer branding|HR operations|HR generalist work|Compensation and benefits|Payroll compliance|Attendance and leave management|HRMS software|Employee engagement|Organisation development|Succession planning|Learning needs analysis|Grievance handling|Workplace safety and POSH|Exit management|Workforce planning|Career counselling',
    'Operations and supply chain::Supply chain management|Demand planning|Materials management|Store keeping|Order processing|Dispatch coordination|Fleet management|Freight forwarding|Customs clearance|Shipping documentation|Import and export documentation|Cold chain management|Last mile delivery|Facility management|Contract management|Strategic sourcing|Kaizen|5S|SAP MM|SAP SD|Business process outsourcing|Back office operations|Service delivery management',
    'Manufacturing and production::CNC operation|CNC programming|Lathe operation|Welding|Fitting|Tool and die making|Injection moulding|Assembly line work|Production supervision|Quality assurance|ISO 9001|Total quality management|Metrology and inspection|Maintenance planning|Industrial automation|PLC programming|SCADA|Textile manufacturing|Chemical process operation|Food processing|Packaging operations|Root cause analysis',
    'Engineering and technical::Mechanical design|SolidWorks|CATIA|Revit|STAAD Pro|MATLAB|Electrical design|Electronics repair|Circuit design|PCB design|Instrumentation|HVAC|Plumbing design|Structural engineering|Surveying|Quantity surveying|Estimation and costing of works|Solar panel installation|Electric vehicle maintenance|Automobile servicing|Robotics|3D printing|Telecom engineering|Project engineering',
    'Skilled trades::Electrical wiring|Plumbing|Carpentry|Masonry|Painting and finishing|Tailoring|Embroidery|Mobile phone repair|AC and refrigeration repair|Two wheeler repair|Car repair|CCTV installation|Appliance repair|Gardening and landscaping|Tile and flooring work|Fabrication|Driving|Heavy vehicle driving|Forklift operation',
    'Construction and real estate::Construction management|Site engineering|Building estimation|Construction safety|Urban planning|Architecture|Property management|Real estate brokerage|Property valuation|RERA compliance|Land records and title checks|Facility maintenance|Tendering and contracts|Green building practices',
    'Customer service::Customer relationship building|Customer onboarding|Help desk support|Ticket management|Customer success management|Inbound call handling|Outbound calling|Escalation management|Client servicing|Customer feedback analysis|After sales service|Hospitality etiquette|Voice and accent|Non-voice process',
    'Legal and compliance::Corporate law|Commercial law|Tax law|Banking law|Securities law|SEBI compliance|RBI compliance|Company secretarial practice|Board and secretarial compliance|Intellectual property|Trademark filing|Patent drafting|Arbitration and mediation|Litigation support|Court procedure|Legal drafting|Conveyancing and property law|Consumer law|Cyber law|Environmental law|Criminal law|Civil law|Family law|Notary and registration work|Compliance monitoring|Policy drafting|Insolvency and Bankruptcy Code',
    'Healthcare::Clinical nursing|Emergency care|Medical laboratory technology|Radiology assistance|Physiotherapy|Dental assistance|Optometry assistance|Nutrition and dietetics|Counselling|Mental health first aid|Public health|Hospital administration|Medical billing|Medical transcription|Health insurance desk|Elderly care|Child care|Home care assistance|Dialysis assistance|Operation theatre assistance',
    'Pharma and life sciences::Pharmacy practice|Pharmacovigilance|Clinical research|Clinical data management|Regulatory affairs|Good manufacturing practice|Quality control laboratory work|Microbiology|Biotechnology|Analytical chemistry|Medical writing|Medical representative work|Bioinformatics',
    'Science and research::Research methodology|Academic writing|Literature review|Laboratory techniques|Experimental design|Field research|Questionnaire design|Data collection|Mathematics|Physics|Chemistry|Biology|Economics|Policy research|Patent search',
    'Education and training::Lesson planning|Online teaching|Private tutoring|Instructional design|E-learning content development|Learning management systems|Examination invigilation|Student counselling|Early childhood education|Special needs education|Corporate training|Soft skills training|Skill assessment|Education administration|Admissions counselling|Study abroad guidance',
    'Hospitality and retail::Cooking|Baking|Food and beverage service|Bartending|Kitchen management|Hotel operations|Guest relations|Reservation handling|Banquet operations|Catering|Store management|Merchandising|Cashiering|Retail inventory|Luxury retail|Franchise store operations|Laundry operations',
    'Travel and tourism::Tour planning|Ticketing|Visa assistance|Travel consulting|Tour guiding|Airport ground services|Cabin service|Travel desk management|Destination management|Passport assistance|Foreign exchange desk',
    'Beauty wellness and sports::Hair styling|Skin care|Makeup artistry|Nail art|Spa therapy|Yoga instruction|Fitness training|Sports coaching|Sports management|Meditation guidance|Wellness coaching',
    'Agriculture and food::Crop production|Organic farming|Horticulture|Dairy farming|Poultry farming|Fisheries|Irrigation management|Soil testing|Agri-business management|Farm machinery operation|Food quality testing|FSSAI compliance|Agricultural marketing|Forestry',
    'Environment and sustainability::Environmental management|Waste management|Water management|Renewable energy|Carbon accounting|ESG reporting|Sustainability consulting|Climate risk analysis|Environmental impact assessment|Energy auditing|Pollution control',
    'Public service and social work::Community outreach|Social work|NGO management|CSR programme management|Grant writing|Fundraising|Public administration|Public policy|Volunteer coordination|Disaster management|Election and civic services|Government tender work|Rural development',
    'Personal effectiveness::Communication confidence|Self-discipline|Goal orientation|Curiosity and learning agility|Resilience|Stress management|Accountability|Integrity and ethics|Initiative|Collaboration|Empathy|Patience|Logical reasoning|Numerical ability|Analytical thinking|Memory and concentration|Public etiquette|Personal financial management|Networking|Leadership presence'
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
       where type_id = v_type and parent_id is not null and name_key = private.normalise_name(v_skill)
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
        'Extended skill catalogue approved by the Project Authority');
      v_moved := v_moved + 1;
    end loop;
  end loop;
  reset role;
  raise notice 'Extended skill catalogue: % records created, % lifecycle steps taken', v_made, v_moved;
end;
$$;
