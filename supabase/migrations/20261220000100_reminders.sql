-- =============================================================================
-- STDP Migration 0020 — Administrator-run reminders (automation), Phase 11
-- PROPOSED DESIGN PD-11.x (Project Authority instruction of 12 Dec 2026).
--   PD-11.1 reminders are IN-APP notifications (no e-mail provider is approved) and are run by an administrator
--           on demand - there is no pg_cron and no background job
--   PD-11.2 four kinds, each based on recorded facts: stale availability, overdue invoices, certificates expiring
--           within 30 days, enrolment requests waiting more than 3 days
--   PD-11.3 the same reminder is not repeated within 7 days; every run is logged
--   NOT built: AI assistants (M14, blocked - AI provider not approved), adaptive learning (M11, blocked - Section 9E
--   approval not evidenced), e-mail/SMS/WhatsApp reminders (no provider approved).
-- =============================================================================
insert into public.permissions (code, module_code, name, description, is_privileged) values
  ('automation.run', 'M16', 'Run reminders', 'Preview and run administrator-run reminders.', false);
insert into public.role_permissions (role_id, permission_id)
select r.id, p.id from (values ('super_admin','automation.run'), ('group_admin','automation.run')) as m(role_code, permission_code)
join public.roles r on r.code = m.role_code join public.permissions p on p.code = m.permission_code;

create table public.reminder_log (
  id         bigint generated always as identity primary key,
  kind       text not null check (kind in ('availability_stale', 'invoice_overdue', 'certificate_expiring', 'enrolment_pending')),
  subject_id uuid not null,
  user_id    uuid not null references public.profiles (id) on delete restrict,
  sent_at    timestamptz not null default now()
);
create index reminder_log_subject_idx on public.reminder_log (kind, subject_id, sent_at desc);
create index reminder_log_user_idx on public.reminder_log (user_id);

create table public.reminder_runs (
  id       bigint generated always as identity primary key,
  run_by   uuid not null references auth.users (id) on delete restrict,
  run_at   timestamptz not null default now(),
  counts   jsonb not null
);
create index reminder_runs_run_by_idx on public.reminder_runs (run_by);

revoke all on public.reminder_log, public.reminder_runs from anon, authenticated;
grant select on public.reminder_runs to authenticated;
alter table public.reminder_log enable row level security;
alter table public.reminder_runs enable row level security;
create policy reminder_runs_select on public.reminder_runs for select to authenticated
  using (private.has_permission('automation.run', null));
-- append-only
create or replace function private.append_only_guard() returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception '% is append-only', tg_table_name using errcode = '42501';
end;
$$;
create trigger reminder_runs_immutable before update or delete on public.reminder_runs
  for each row execute function private.append_only_guard();
create trigger reminder_log_immutable before update or delete on public.reminder_log
  for each row execute function private.append_only_guard();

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
  )
  select c.* from c
  where not exists (select 1 from public.reminder_log l where l.kind = c.kind and l.subject_id = c.subject_id and l.user_id = c.user_id and l.sent_at > now() - interval '7 days');
$$;
revoke execute on function private.reminder_candidates() from public, anon, authenticated;

create or replace function public.preview_reminders()
returns table (kind text, recipients integer)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.has_permission('automation.run', null) then
    raise exception 'Not authorised to run reminders' using errcode = '42501';
  end if;
  return query select c.kind, count(*)::integer from private.reminder_candidates() c group by c.kind order by c.kind;
end;
$$;

create or replace function public.run_reminders()
returns table (kind text, sent integer)
language plpgsql security definer set search_path = '' as $$
declare r record; v_counts jsonb := '{}'::jsonb;
begin
  if not private.has_permission('automation.run', null) then
    raise exception 'Not authorised to run reminders' using errcode = '42501';
  end if;
  for r in select * from private.reminder_candidates() loop
    perform private.notify(r.user_id, 'reminder.' || r.kind, r.title, null, r.link);
    insert into public.reminder_log (kind, subject_id, user_id) values (r.kind, r.subject_id, r.user_id);
    v_counts := jsonb_set(v_counts, array[r.kind], to_jsonb(coalesce((v_counts ->> r.kind)::integer, 0) + 1));
  end loop;
  insert into public.reminder_runs (run_by, counts) values (auth.uid(), v_counts);
  return query select k.key, k.value::integer from jsonb_each_text(v_counts) k order by k.key;
end;
$$;

do $$
declare f text;
begin
  foreach f in array array['public.preview_reminders()', 'public.run_reminders()'] loop
    execute format('revoke execute on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
end $$;
