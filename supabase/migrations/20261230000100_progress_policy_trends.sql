-- M10 weighted progress, stalled-learner exceptions, reminders and trends — proposed design PD-10.4
-- (the Project Authority chose "use my proposals"; NOT an approved numbered decision).
--   * A programme MAY have a progress policy: weights (whole numbers adding to 100) for courses, assessments and
--     milestones. Without a policy the existing calculation is unchanged (courses and assessments equally, milestones shown only).
--     A dimension with nothing to count is left out and the other weights are scaled up, so progress never reads low
--     because a programme has no milestones. Nothing is estimated: each dimension is a count of recorded items.
--   * An enrolment with no recorded progress for 14 days is an EXCEPTION ("stalled"); administrators see the list, and the
--     administrator-run reminders can remind the learner (same 7-day cool-down).
--   * Progress snapshots are taken when an administrator runs them, so a trend shows only real recorded points.
--   NOT built (no data basis, or estimation): forecasting, streaks, learner-validated progress.
create table public.progress_policies (
  programme_id  uuid primary key references public.programmes (id) on delete restrict,
  w_courses     smallint not null check (w_courses between 0 and 100),
  w_assessments smallint not null check (w_assessments between 0 and 100),
  w_milestones  smallint not null check (w_milestones between 0 and 100),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  created_by    uuid references auth.users (id) on delete set null,
  updated_by    uuid references auth.users (id) on delete set null,
  check (w_courses + w_assessments + w_milestones = 100)
);
create index progress_policies_created_by_idx on public.progress_policies (created_by);
create index progress_policies_updated_by_idx on public.progress_policies (updated_by);
create trigger progress_policies_metadata before insert or update on public.progress_policies
  for each row execute function private.set_record_metadata();
create trigger progress_policies_audit after insert or update or delete on public.progress_policies
  for each row execute function private.audit_row_change();
alter table public.progress_policies enable row level security;
revoke all on public.progress_policies from anon, authenticated;
grant select on public.progress_policies to authenticated;
create policy progress_policies_select on public.progress_policies for select to authenticated using (true);

create table public.progress_snapshots (
  id           uuid primary key default gen_random_uuid(),
  enrolment_id uuid not null references public.enrolments (id) on delete restrict,
  programme_id uuid not null references public.programmes (id) on delete restrict,
  participant_id uuid not null references public.profiles (id) on delete restrict,
  organisation_id uuid not null references public.organisations (id) on delete restrict,
  taken_on     date not null default current_date,
  percent      smallint not null check (percent between 0 and 100),
  unique (enrolment_id, taken_on)
);
create index progress_snapshots_programme_idx on public.progress_snapshots (programme_id, taken_on);
create index progress_snapshots_participant_idx on public.progress_snapshots (participant_id);
create index progress_snapshots_org_idx on public.progress_snapshots (organisation_id);
alter table public.progress_snapshots enable row level security;
revoke all on public.progress_snapshots from anon, authenticated;
grant select on public.progress_snapshots to authenticated;
create policy progress_snapshots_select on public.progress_snapshots for select to authenticated
  using (participant_id = (select auth.uid()) or private.has_permission('learning.enrolments.manage', organisation_id));
create trigger progress_snapshots_immutable before update or delete on public.progress_snapshots
  for each row execute function private.append_only_guard();

-- Last time anything was recorded for an enrolment (course progress or assessment result), or when it was approved.
create or replace function private.last_progress_activity(p_enrolment_id uuid)
returns timestamptz
language sql stable security definer set search_path = '' as $$
  select greatest(
    (select e.decided_at from public.enrolments e where e.id = p_enrolment_id),
    (select max(cp.recorded_at) from public.course_progress cp where cp.enrolment_id = p_enrolment_id),
    (select max(r.recorded_at) from public.assessment_results r where r.enrolment_id = p_enrolment_id));
$$;
revoke execute on function private.last_progress_activity(uuid) from public, anon, authenticated;

create or replace function private.reminder_candidates()
returns table (kind text, subject_id uuid, user_id uuid, title text, link text)
language sql stable security definer set search_path = '' as $$
  with c as (
    select 'availability_stale'::text as kind, a.owner_id as subject_id, a.owner_id as user_id,
           'Please reconfirm your availability'::text as title, '/participant/passport'::text as link
    from public.participant_availability_status a where a.is_stale and a.status <> 'unavailable'
    union all
    select 'invoice_overdue', i.id, i.participant_id, 'Invoice ' || i.invoice_number || ' is overdue', '/participant/invoices'
    from public.invoices i
    where i.participant_id is not null and i.status in ('issued', 'part_paid') and i.due_on < current_date
    union all
    select 'certificate_expiring', c.id, c.participant_id, 'Your certificate ' || c.certificate_number || ' expires on ' || c.valid_until::text, '/participant/certification'
    from public.certificates c
    where c.status = 'issued' and c.valid_until is not null and c.valid_until between current_date and current_date + 30
    union all
    select 'enrolment_pending', e.id, m.user_id, 'An enrolment request has been waiting more than 3 days', '/admin/enrolments'
    from public.enrolments e
    join lateral (select distinct om.user_id
                  from public.organisation_memberships om
                  join public.membership_roles mr on mr.membership_id = om.id and mr.status = 'active'
                  join public.role_permissions rp on rp.role_id = mr.role_id
                  join public.permissions p on p.id = rp.permission_id and p.code = 'learning.enrolments.manage'
                  where om.status = 'active' and om.organisation_id = e.organisation_id) m on true
    where e.status = 'requested' and e.requested_at < now() - interval '3 days'
    union all
    select 'learning_stalled', e.id, e.participant_id, 'No learning progress has been recorded for 14 days', '/participant/learning'
    from public.enrolments e
    where e.status = 'active' and private.last_progress_activity(e.id) < now() - interval '14 days'
  )
  select c.* from c
  where not exists (select 1 from public.reminder_log l where l.kind = c.kind and l.subject_id = c.subject_id and l.user_id = c.user_id and l.sent_at > now() - interval '7 days');
$$;
revoke execute on function private.reminder_candidates() from public, anon, authenticated;

-- Weighted progress. percent now follows the programme's policy when there is one.
create or replace function private.progress_row(p_enrolment_id uuid)
returns table (
  enrolment_id uuid, programme_id uuid, participant_id uuid,
  courses_total integer, courses_done integer, assessments_total integer, assessments_passed integer,
  milestones_total integer, milestones_reached integer, percent integer
)
language sql stable security definer set search_path = '' as $$
  with e as (select * from public.enrolments where id = p_enrolment_id),
  c as (
    select count(*)::integer as total,
           count(*) filter (where exists (select 1 from public.course_progress cp where cp.enrolment_id = p_enrolment_id and cp.course_id = x.id and cp.status = 'completed'))::integer as done
    from public.courses x, e where x.programme_id = e.programme_id and x.status = 'active'
  ), a as (
    select count(*)::integer as total,
           count(*) filter (where exists (select 1 from public.assessment_results r where r.enrolment_id = p_enrolment_id and r.assessment_id = x.id and r.is_current and r.outcome = 'pass'))::integer as passed
    from public.assessments x, e where x.programme_id = e.programme_id and x.status = 'published'
  ), m as (
    select count(*)::integer as total,
           count(*) filter (where
             (x.kind = 'course' and exists (select 1 from public.course_progress cp where cp.enrolment_id = p_enrolment_id and cp.course_id = x.course_id and cp.status = 'completed'))
          or (x.kind = 'assessment' and exists (select 1 from public.assessment_results r where r.enrolment_id = p_enrolment_id and r.assessment_id = x.assessment_id and r.is_current and r.outcome = 'pass'))
          or (x.kind = 'manual' and exists (select 1 from public.milestone_achievements ma where ma.enrolment_id = p_enrolment_id and ma.milestone_id = x.id))
           )::integer as reached
    from public.programme_milestones x, e where x.programme_id = e.programme_id and x.status = 'active'
  ), w as (
    select pp.w_courses::numeric as wc, pp.w_assessments::numeric as wa, pp.w_milestones::numeric as wm
    from public.progress_policies pp, e where pp.programme_id = e.programme_id
  )
  select e.id, e.programme_id, e.participant_id, c.total, c.done, a.total, a.passed, m.total, m.reached,
         case
           when exists (select 1 from w) then (
             select case when s.den = 0 then 0 else round(100 * s.num / s.den)::integer end
             from (
               select
                 (case when c.total > 0 then w.wc * c.done / c.total else 0 end
                + case when a.total > 0 then w.wa * a.passed / a.total else 0 end
                + case when m.total > 0 then w.wm * m.reached / m.total else 0 end) as num,
                 (case when c.total > 0 then w.wc else 0 end
                + case when a.total > 0 then w.wa else 0 end
                + case when m.total > 0 then w.wm else 0 end) as den
               from w
             ) s)
           when c.total + a.total = 0 then 0
           else round(100.0 * (c.done + a.passed) / (c.total + a.total))::integer
         end
  from e, c, a, m;
$$;
revoke execute on function private.progress_row(uuid) from public, anon, authenticated;

create or replace function public.set_progress_policy(p_programme_id uuid, p_courses integer, p_assessments integer, p_milestones integer)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_permission('learning.manage', null) then
    raise exception 'Not authorised to manage programmes' using errcode = '42501';
  end if;
  if p_courses is null or p_assessments is null or p_milestones is null
     or p_courses not between 0 and 100 or p_assessments not between 0 and 100 or p_milestones not between 0 and 100
     or p_courses + p_assessments + p_milestones <> 100 then
    raise exception 'Weights must be whole numbers from 0 to 100 that add up to 100' using errcode = '22023';
  end if;
  if not exists (select 1 from public.programmes where id = p_programme_id) then
    raise exception 'Programme not found' using errcode = 'P0002';
  end if;
  insert into public.progress_policies (programme_id, w_courses, w_assessments, w_milestones)
  values (p_programme_id, p_courses, p_assessments, p_milestones)
  on conflict (programme_id) do update set w_courses = excluded.w_courses, w_assessments = excluded.w_assessments, w_milestones = excluded.w_milestones;
end;
$$;

create or replace function public.clear_progress_policy(p_programme_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.has_permission('learning.manage', null) then
    raise exception 'Not authorised to manage programmes' using errcode = '42501';
  end if;
  delete from public.progress_policies where programme_id = p_programme_id;
end;
$$;

-- Exceptions: active learners with nothing recorded for 14 days.
create or replace function public.programme_exceptions(p_programme_id uuid)
returns table (enrolment_id uuid, participant_id uuid, last_activity timestamptz, days_quiet integer)
language sql stable security definer set search_path = '' as $$
  select e.id, e.participant_id, private.last_progress_activity(e.id),
         (current_date - (private.last_progress_activity(e.id))::date)::integer
  from public.enrolments e
  where e.programme_id = p_programme_id and e.status = 'active'
    and private.has_permission('learning.enrolments.manage', e.organisation_id)
    and private.last_progress_activity(e.id) < now() - interval '14 days'
  order by 3;
$$;

-- Snapshots: administrator-run, one per enrolment per day, append-only.
create or replace function public.take_progress_snapshot()
returns integer
language plpgsql security definer set search_path = '' as $$
declare v_n integer;
begin
  if not private.has_permission('automation.run', null) then
    raise exception 'Not authorised to run snapshots' using errcode = '42501';
  end if;
  insert into public.progress_snapshots (enrolment_id, programme_id, participant_id, organisation_id, percent)
  select e.id, e.programme_id, e.participant_id, e.organisation_id, p.percent
  from public.enrolments e, lateral private.progress_row(e.id) p
  where e.status in ('active', 'completed')
  on conflict (enrolment_id, taken_on) do nothing;
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

-- Cohort trend: average recorded progress per snapshot day (administrators), and the caller's own history.
create or replace function public.programme_trend(p_programme_id uuid)
returns table (taken_on date, learners integer, average_percent numeric)
language sql stable security definer set search_path = '' as $$
  select s.taken_on, count(*)::integer, round(avg(s.percent), 1)
  from public.progress_snapshots s
  where s.programme_id = p_programme_id and private.has_permission('learning.enrolments.manage', s.organisation_id)
  group by s.taken_on order by s.taken_on;
$$;
create or replace function public.my_progress_history()
returns table (programme_id uuid, taken_on date, percent smallint)
language sql stable security definer set search_path = '' as $$
  select s.programme_id, s.taken_on, s.percent from public.progress_snapshots s
  where s.participant_id = auth.uid() order by s.taken_on;
$$;

revoke execute on function public.set_progress_policy(uuid, integer, integer, integer), public.clear_progress_policy(uuid),
  public.programme_exceptions(uuid), public.take_progress_snapshot(), public.programme_trend(uuid), public.my_progress_history() from public, anon;
grant execute on function public.set_progress_policy(uuid, integer, integer, integer), public.clear_progress_policy(uuid),
  public.programme_exceptions(uuid), public.take_progress_snapshot(), public.programme_trend(uuid), public.my_progress_history() to authenticated;
