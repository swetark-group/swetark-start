-- =============================================================================
-- STDP Migration 0016 — Assessment (M08) and Certification (M09), Phase 07
-- PROPOSED DESIGN PD-08.x / PD-09.x (Project Authority instruction of 12 Dec 2026).
--   PD-08.1 assessments belong to a programme; a pass mark decides pass/fail
--   PD-08.2 results are recorded by an assessor of the participant's organisation (never for themselves),
--           for an active enrolment; a correction supersedes the previous result, which is kept
--   PD-09.1 a certificate is issued only when every course is complete and every published assessment passed;
--           the issuer is never the holder; the skills and levels certified are snapshotted on the certificate
--   PD-09.2 certificates can be revoked with a reason; a revoked or expired certificate certifies nothing
--   PD-09.3 certified skills appear in the passport as provenance "swetark_certified" and count as verified
--           in competency gaps (closes the Phase 03 gap for decision 6.3)
--   PD-09.4 "current competency status" = highest valid certification + latest assessment (decision 6.3)
-- =============================================================================
insert into public.permissions (code, module_code, name, description, is_privileged) values
  ('assessment.manage',   'M08', 'Manage assessments',        'Create and publish assessments for programmes.', false),
  ('assessment.record',   'M08', 'Record assessment results', 'Record assessment results for participants of the organisation.', false),
  ('certification.read',  'M09', 'View certificates',         'View certificates issued in the organisation.', false),
  ('certification.manage','M09', 'Issue and revoke certificates', 'Issue certificates to eligible participants and revoke them with a reason.', false);
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id from (values
  ('super_admin','assessment.manage'), ('group_admin','assessment.manage'), ('programme_admin','assessment.manage'), ('learning_admin','assessment.manage'),
  ('super_admin','assessment.record'), ('group_admin','assessment.record'), ('learning_admin','assessment.record'), ('assessor','assessment.record'), ('examiner','assessment.record'),
  ('super_admin','certification.read'), ('group_admin','certification.read'), ('organisation_admin','certification.read'), ('certification_officer','certification.read'), ('verification_officer','certification.read'),
  ('super_admin','certification.manage'), ('group_admin','certification.manage'), ('certification_officer','certification.manage')
) as m(role_code, permission_code)
join public.roles r on r.code = m.role_code join public.permissions p on p.code = m.permission_code;

create type public.assessment_status as enum ('draft', 'published', 'retired');
create type public.assessment_outcome as enum ('pass', 'fail');
create type public.certificate_status as enum ('issued', 'revoked');

create table public.assessments (
  id           uuid primary key default gen_random_uuid(),
  programme_id uuid not null references public.programmes (id) on delete restrict,
  title        text not null check (char_length(btrim(title)) between 2 and 200),
  max_score    numeric(7, 2) not null default 100 check (max_score > 0),
  pass_mark    numeric(7, 2) not null default 50 check (pass_mark >= 0),
  status       public.assessment_status not null default 'draft',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  created_by   uuid references auth.users (id) on delete set null,
  updated_by   uuid references auth.users (id) on delete set null,
  check (pass_mark <= max_score)
);
create index assessments_programme_idx on public.assessments (programme_id);
create index assessments_created_by_idx on public.assessments (created_by);
create index assessments_updated_by_idx on public.assessments (updated_by);

create table public.assessment_results (
  id              uuid primary key default gen_random_uuid(),
  assessment_id   uuid not null references public.assessments (id) on delete restrict,
  enrolment_id    uuid not null references public.enrolments (id) on delete restrict,
  participant_id  uuid not null references public.profiles (id) on delete restrict,
  organisation_id uuid not null references public.organisations (id) on delete restrict,
  score           numeric(7, 2) not null check (score >= 0),
  outcome         public.assessment_outcome not null,
  assessor_id     uuid not null references auth.users (id) on delete restrict,
  notes           text check (notes is null or char_length(notes) <= 1000),
  is_current      boolean not null default true,
  recorded_at     timestamptz not null default now()
);
create unique index assessment_results_current_uk on public.assessment_results (assessment_id, enrolment_id) where is_current;
create index assessment_results_assessment_idx on public.assessment_results (assessment_id);
create index assessment_results_enrolment_idx on public.assessment_results (enrolment_id);
create index assessment_results_participant_idx on public.assessment_results (participant_id, recorded_at desc);
create index assessment_results_org_idx on public.assessment_results (organisation_id);
create index assessment_results_assessor_idx on public.assessment_results (assessor_id);

create sequence private.certificate_seq;

create table public.certificates (
  id              uuid primary key default gen_random_uuid(),
  certificate_number text not null unique,
  participant_id  uuid not null references public.profiles (id) on delete restrict,
  enrolment_id    uuid not null references public.enrolments (id) on delete restrict,
  programme_id    uuid not null references public.programmes (id) on delete restrict,
  organisation_id uuid not null references public.organisations (id) on delete restrict,
  status          public.certificate_status not null default 'issued',
  issued_by       uuid not null references auth.users (id) on delete restrict,
  issued_at       timestamptz not null default now(),
  valid_until     date,
  revoked_by      uuid references auth.users (id) on delete restrict,
  revoked_at      timestamptz,
  revoke_reason   text
);
create unique index certificates_enrolment_uk on public.certificates (enrolment_id) where status = 'issued';
create index certificates_enrolment_idx on public.certificates (enrolment_id);
create index certificates_participant_idx on public.certificates (participant_id);
create index certificates_programme_idx on public.certificates (programme_id);
create index certificates_org_idx on public.certificates (organisation_id);
create index certificates_issued_by_idx on public.certificates (issued_by);
create index certificates_revoked_by_idx on public.certificates (revoked_by);

create table public.certificate_skills (
  id             uuid primary key default gen_random_uuid(),
  certificate_id uuid not null references public.certificates (id) on delete restrict,
  skill_id       uuid not null references public.master_data_records (id) on delete restrict,
  level          smallint not null check (level between 1 and 5)
);
create index certificate_skills_certificate_idx on public.certificate_skills (certificate_id);
create index certificate_skills_skill_idx on public.certificate_skills (skill_id);

create trigger assessments_metadata before insert or update on public.assessments for each row execute function private.set_record_metadata();
create trigger assessments_audit after insert or update or delete on public.assessments for each row execute function private.audit_row_change();
create trigger assessment_results_audit after insert or update or delete on public.assessment_results for each row execute function private.audit_row_change();
create trigger certificates_audit after insert or update or delete on public.certificates for each row execute function private.audit_row_change();
create trigger certificate_skills_audit after insert or update or delete on public.certificate_skills for each row execute function private.audit_row_change();

-- ------------------------------------------------------------- RLS + grants
revoke all on public.assessments, public.assessment_results, public.certificates, public.certificate_skills from anon, authenticated;
grant select on public.assessments, public.assessment_results, public.certificates, public.certificate_skills to authenticated;
alter table public.assessments enable row level security;
alter table public.assessment_results enable row level security;
alter table public.certificates enable row level security;
alter table public.certificate_skills enable row level security;

create policy assessments_select on public.assessments for select to authenticated
  using ((status = 'published' and exists (select 1 from public.programmes p where p.id = programme_id))
         or private.has_permission('assessment.manage', null) or private.has_permission('assessment.record', null));
create policy assessments_insert on public.assessments for insert to authenticated
  with check (private.has_permission('assessment.manage', null));
create policy assessments_update on public.assessments for update to authenticated
  using (private.has_permission('assessment.manage', null)) with check (private.has_permission('assessment.manage', null));
grant insert (programme_id, title, max_score, pass_mark) on public.assessments to authenticated;
grant update (title, max_score, pass_mark, status) on public.assessments to authenticated;

create policy assessment_results_select on public.assessment_results for select to authenticated
  using ((participant_id = (select auth.uid()) and private.current_account_active())
         or private.has_permission('assessment.record', organisation_id)
         or private.has_permission('certification.manage', organisation_id));
create policy certificates_select on public.certificates for select to authenticated
  using ((participant_id = (select auth.uid()) and private.current_account_active())
         or private.has_permission('certification.read', organisation_id));
create policy certificate_skills_select on public.certificate_skills for select to authenticated
  using (exists (select 1 from public.certificates c where c.id = certificate_id));

-- assessors and certification officers need to see the enrolments they work on
drop policy enrolments_select on public.enrolments;
create policy enrolments_select on public.enrolments for select to authenticated
  using ((participant_id = (select auth.uid()) and private.current_account_active())
         or private.has_permission('learning.enrolments.manage', organisation_id)
         or private.has_permission('assessment.record', organisation_id)
         or private.has_permission('certification.manage', organisation_id));

-- ------------------------------------------------------------- RPCs
create or replace function public.record_assessment_result(p_assessment_id uuid, p_enrolment_id uuid, p_score numeric, p_notes text)
returns public.assessment_results
language plpgsql security definer set search_path = '' as $$
declare v_a public.assessments; v_e public.enrolments; v_row public.assessment_results;
begin
  select * into v_e from public.enrolments where id = p_enrolment_id;
  if v_e.id is null then raise exception 'Enrolment not found' using errcode = 'P0002'; end if;
  if not private.has_permission('assessment.record', v_e.organisation_id) then
    raise exception 'Not authorised to record results' using errcode = '42501';
  end if;
  if v_e.participant_id = auth.uid() then
    raise exception 'You cannot record your own assessment result' using errcode = '42501';
  end if;
  select * into v_a from public.assessments where id = p_assessment_id;
  if v_a.id is null or v_a.status <> 'published' or v_a.programme_id <> v_e.programme_id then
    raise exception 'That assessment is not published for this programme' using errcode = '23514';
  end if;
  if v_e.status <> 'active' then
    raise exception 'Results can only be recorded for an active enrolment' using errcode = '23514';
  end if;
  if p_score is null or p_score < 0 or p_score > v_a.max_score then
    raise exception 'The score must be between 0 and %', v_a.max_score using errcode = '22023';
  end if;
  update public.assessment_results set is_current = false
   where assessment_id = p_assessment_id and enrolment_id = p_enrolment_id and is_current;
  insert into public.assessment_results (assessment_id, enrolment_id, participant_id, organisation_id, score, outcome, assessor_id, notes)
  values (p_assessment_id, p_enrolment_id, v_e.participant_id, v_e.organisation_id, p_score,
          case when p_score >= v_a.pass_mark then 'pass'::public.assessment_outcome else 'fail'::public.assessment_outcome end,
          auth.uid(), nullif(btrim(p_notes), ''))
  returning * into v_row;
  perform private.notify(v_e.participant_id, 'assessment.recorded', 'Assessment result recorded: ' || v_a.title, null, '/participant/certification');
  return v_row;
end;
$$;

-- What stands between this enrolment and a certificate (empty when eligible).
create or replace function private.certificate_blockers(p_enrolment_id uuid)
returns text[] language plpgsql stable security definer set search_path = '' as $$
declare v_e public.enrolments; r text[] := '{}'; n integer;
begin
  select * into v_e from public.enrolments where id = p_enrolment_id;
  if v_e.id is null then return array['Enrolment not found']; end if;
  if v_e.status <> 'active' then r := r || 'The enrolment is not active'::text; end if;
  select count(*) into n from public.courses c
   where c.programme_id = v_e.programme_id and c.status = 'active'
     and not exists (select 1 from public.course_progress cp where cp.enrolment_id = v_e.id and cp.course_id = c.id and cp.status = 'completed');
  if n > 0 then r := r || (n || ' course(s) not completed')::text; end if;
  select count(*) into n from public.assessments a
   where a.programme_id = v_e.programme_id and a.status = 'published'
     and not exists (select 1 from public.assessment_results x where x.assessment_id = a.id and x.enrolment_id = v_e.id and x.is_current and x.outcome = 'pass');
  if n > 0 then r := r || (n || ' assessment(s) not passed')::text; end if;
  if not exists (select 1 from public.courses c where c.programme_id = v_e.programme_id and c.status = 'active')
     and not exists (select 1 from public.assessments a where a.programme_id = v_e.programme_id and a.status = 'published') then
    r := r || 'The programme has no courses or assessments to certify'::text;
  end if;
  return r;
end;
$$;
revoke execute on function private.certificate_blockers(uuid) from public, anon, authenticated;

create or replace function public.certificate_blockers(p_enrolment_id uuid)
returns text[] language plpgsql stable security definer set search_path = '' as $$
declare v_e public.enrolments;
begin
  select * into v_e from public.enrolments where id = p_enrolment_id;
  if v_e.id is null or not private.has_permission('certification.manage', v_e.organisation_id) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  return private.certificate_blockers(p_enrolment_id);
end;
$$;

create or replace function public.issue_certificate(p_enrolment_id uuid, p_valid_until date)
returns public.certificates
language plpgsql security definer set search_path = '' as $$
declare v_e public.enrolments; v_blockers text[]; v_row public.certificates; v_name text;
begin
  select * into v_e from public.enrolments where id = p_enrolment_id for update;
  if v_e.id is null then raise exception 'Enrolment not found' using errcode = 'P0002'; end if;
  if not private.has_permission('certification.manage', v_e.organisation_id) then
    raise exception 'Not authorised to issue certificates' using errcode = '42501';
  end if;
  if v_e.participant_id = auth.uid() then
    raise exception 'You cannot issue your own certificate' using errcode = '42501';
  end if;
  v_blockers := private.certificate_blockers(p_enrolment_id);
  if array_length(v_blockers, 1) > 0 then
    raise exception 'Not eligible: %', array_to_string(v_blockers, '; ') using errcode = '23514';
  end if;
  if p_valid_until is not null and p_valid_until <= current_date then
    raise exception 'The expiry date must be in the future' using errcode = '22023';
  end if;
  insert into public.certificates (certificate_number, participant_id, enrolment_id, programme_id, organisation_id, issued_by, valid_until)
  values ('STDP-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('private.certificate_seq')::text, 6, '0'),
          v_e.participant_id, v_e.id, v_e.programme_id, v_e.organisation_id, auth.uid(), p_valid_until)
  returning * into v_row;
  insert into public.certificate_skills (certificate_id, skill_id, level)
  select v_row.id, ps.skill_id, ps.level from public.programme_skills ps where ps.programme_id = v_e.programme_id and ps.status = 'active';
  update public.enrolments set status = 'completed', completed_at = now() where id = v_e.id;
  select name into v_name from public.programmes where id = v_e.programme_id;
  perform private.notify(v_e.participant_id, 'certificate.issued', 'Certificate issued: ' || v_name, v_row.certificate_number, '/participant/certification');
  return v_row;
end;
$$;

create or replace function public.revoke_certificate(p_certificate_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = '' as $$
declare v_c public.certificates;
begin
  select * into v_c from public.certificates where id = p_certificate_id for update;
  if v_c.id is null then raise exception 'Certificate not found' using errcode = 'P0002'; end if;
  if not private.has_permission('certification.manage', v_c.organisation_id) then
    raise exception 'Not authorised to revoke certificates' using errcode = '42501';
  end if;
  if v_c.status <> 'issued' then raise exception 'Only an issued certificate can be revoked' using errcode = '23514'; end if;
  if char_length(btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'A reason of at least 5 characters is required' using errcode = '22023';
  end if;
  update public.certificates set status = 'revoked', revoked_by = auth.uid(), revoked_at = now(), revoke_reason = btrim(p_reason) where id = p_certificate_id;
  perform private.notify(v_c.participant_id, 'certificate.revoked', 'A certificate was revoked', btrim(p_reason), '/participant/certification');
end;
$$;

-- Any signed-in account may confirm whether a certificate number is valid. No personal data is returned.
create or replace function public.verify_certificate(p_number text)
returns table (certificate_number text, programme_name text, issued_at timestamptz, valid_until date, is_valid boolean, status text)
language sql stable security definer set search_path = '' as $$
  select c.certificate_number, p.name::text, c.issued_at, c.valid_until,
         (c.status = 'issued' and (c.valid_until is null or c.valid_until >= current_date)),
         c.status::text
  from public.certificates c join public.programmes p on p.id = c.programme_id
  where auth.uid() is not null and c.certificate_number = upper(btrim(p_number));
$$;

-- Valid certified skills of the caller (issued, not expired).
create or replace function private.valid_certified_skills(p_user uuid)
returns table (skill_id uuid, level smallint)
language sql stable security definer set search_path = '' as $$
  select cs.skill_id, max(cs.level)::smallint
  from public.certificates c join public.certificate_skills cs on cs.certificate_id = c.id
  where c.participant_id = p_user and c.status = 'issued' and (c.valid_until is null or c.valid_until >= current_date)
  group by cs.skill_id;
$$;
revoke execute on function private.valid_certified_skills(uuid) from public, anon;
grant execute on function private.valid_certified_skills(uuid) to authenticated;

-- Passport provenance (PD-09.3): a claim is "swetark_certified" when a valid certificate certifies the skill at
-- or above the claimed level; otherwise as before.
create or replace view public.passport_skills_classified with (security_invoker = true) as
select s.*,
  case
    when exists (select 1 from private.valid_certified_skills(s.owner_id) k
                 where k.skill_id = s.skill_id and k.level >= coalesce(s.claimed_level, 1)) then 'swetark_certified'
    when exists (
      select 1 from public.passport_current_verifications v
      where v.skill_row_id = s.id and v.field_name = 'claim' and v.outcome = 'verified'
        and v.level in ('document_verified', 'institution_verified', 'employer_verified')
    ) then 'externally_verified'
    else 'self_declared'
  end as provenance
from public.passport_skills s;

create or replace function public.my_competency_gaps(p_framework_id uuid)
returns table (
  requirement_id uuid, skill_id uuid, skill_name text, required_level smallint, weight smallint,
  claimed_level smallint, provenance text, gap_status text
)
language sql stable security definer set search_path = '' as $$
  select q.id, q.skill_id, r.name::text, q.required_level, q.weight,
    greatest(s.claimed_level, k.level)::smallint,
    case when k.level >= q.required_level then 'swetark_certified' else s.provenance::text end,
    case
      when k.level >= q.required_level then 'met_verified'
      when s.id is null then 'missing'
      when coalesce(s.claimed_level, 0) < q.required_level then 'below'
      when s.provenance in ('externally_verified', 'swetark_certified') then 'met_verified'
      else 'met_self_declared'
    end
  from public.competency_requirements q
  join public.master_data_records r on r.id = q.skill_id
  left join public.passport_skills_classified s
         on s.skill_id = q.skill_id and s.owner_id = auth.uid() and s.status = 'current'
  left join private.valid_certified_skills(auth.uid()) k on k.skill_id = q.skill_id
  where q.framework_id = p_framework_id and q.status = 'active'
  order by q.weight desc, r.name;
$$;

-- Current competency status (decision 6.3 / PD-09.4)
create or replace function public.my_competency_status()
returns table (
  highest_certificate_number text, highest_programme text, highest_level smallint, valid_certificates integer,
  latest_assessment text, latest_outcome text, latest_assessed_at timestamptz
)
language sql stable security definer set search_path = '' as $$
  with cert as (
    select c.certificate_number, p.name::text as programme, coalesce(max(cs.level), 0)::smallint as top_level, c.issued_at
    from public.certificates c
    join public.programmes p on p.id = c.programme_id
    left join public.certificate_skills cs on cs.certificate_id = c.id
    where c.participant_id = auth.uid() and c.status = 'issued' and (c.valid_until is null or c.valid_until >= current_date)
    group by c.id, p.name
  ), best as (select * from cert order by top_level desc, issued_at desc limit 1),
  last_a as (
    select a.title::text as title, r.outcome::text as outcome, r.recorded_at
    from public.assessment_results r join public.assessments a on a.id = r.assessment_id
    where r.participant_id = auth.uid() and r.is_current order by r.recorded_at desc limit 1
  )
  select (select certificate_number from best), (select programme from best), (select top_level from best),
         (select count(*)::integer from cert),
         (select title from last_a), (select outcome from last_a), (select recorded_at from last_a)
  where auth.uid() is not null;
$$;

do $$
declare f text;
begin
  foreach f in array array['public.record_assessment_result(uuid, uuid, numeric, text)', 'public.certificate_blockers(uuid)',
    'public.issue_certificate(uuid, date)', 'public.revoke_certificate(uuid, text)', 'public.verify_certificate(text)',
    'public.my_competency_gaps(uuid)', 'public.my_competency_status()'] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
