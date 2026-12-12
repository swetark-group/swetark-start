-- M07 partner workspace, nominations and joint programmes — proposed design PD-07.3
-- (the Project Authority chose "use my proposals"; these are NOT approved numbered decisions).
--   * A partner organisation's own users (permission partner.workspace.access) see their partnership and its linked programmes.
--   * They nominate a registered participant (by e-mail) to a programme linked to their ACTIVE partnership.
--   * A learning administrator accepts or declines. Accepting does NOT enrol anyone: the participant still requests
--     enrolment through the normal route and the normal approval and capacity rules apply.
--   * A programme linked to a partnership has a contribution (co-delivered, accredited or sponsored); a programme linked
--     to more than one partner, or with a stated contribution, is a joint programme.
--   * Partners see only the people they nominated, and only the nomination status, the enrolment status and whether a
--     certificate was issued. Never scores, documents or other profile data.
create type public.partner_contribution as enum ('co_delivered', 'accredited', 'sponsored');
create type public.nomination_status as enum ('nominated', 'accepted', 'declined', 'withdrawn');

alter table public.partnership_programmes add column contribution public.partner_contribution not null default 'co_delivered';
grant insert (contribution) on public.partnership_programmes to authenticated;
grant update (contribution) on public.partnership_programmes to authenticated;

create table public.partner_nominations (
  id              uuid primary key default gen_random_uuid(),
  partnership_id  uuid not null references public.partnerships (id) on delete restrict,
  programme_id    uuid not null references public.programmes (id) on delete restrict,
  participant_id  uuid not null references public.profiles (id) on delete restrict,
  organisation_id uuid not null references public.organisations (id) on delete restrict,
  nominated_by    uuid not null references auth.users (id) on delete restrict,
  status          public.nomination_status not null default 'nominated',
  decided_by      uuid references auth.users (id) on delete set null,
  decided_at      timestamptz,
  decision_reason text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  created_by      uuid references auth.users (id) on delete set null,
  updated_by      uuid references auth.users (id) on delete set null
);
create unique index partner_nominations_open_uk on public.partner_nominations (partnership_id, programme_id, participant_id)
  where status in ('nominated', 'accepted');
create index partner_nominations_partnership_idx on public.partner_nominations (partnership_id);
create index partner_nominations_programme_idx on public.partner_nominations (programme_id);
create index partner_nominations_participant_idx on public.partner_nominations (participant_id);
create index partner_nominations_org_idx on public.partner_nominations (organisation_id);
create index partner_nominations_nominated_by_idx on public.partner_nominations (nominated_by);
create index partner_nominations_decided_by_idx on public.partner_nominations (decided_by);
create index partner_nominations_created_by_idx on public.partner_nominations (created_by);
create index partner_nominations_updated_by_idx on public.partner_nominations (updated_by);
create trigger partner_nominations_metadata before insert or update on public.partner_nominations
  for each row execute function private.set_record_metadata();
create trigger partner_nominations_audit after insert or update or delete on public.partner_nominations
  for each row execute function private.audit_row_change();

-- Partner users can see their own partnership (and so, through its policy, its programme links).
drop policy partnerships_select on public.partnerships;
create policy partnerships_select on public.partnerships for select to authenticated
  using (private.has_permission('partnerships.read', organisation_id)
         or private.has_permission('partnerships.manage', null)
         or private.has_permission('partner.workspace.access', organisation_id));

alter table public.partner_nominations enable row level security;
revoke all on public.partner_nominations from anon, authenticated;
grant select on public.partner_nominations to authenticated;
create policy partner_nominations_select on public.partner_nominations for select to authenticated
  using (
    participant_id = (select auth.uid())
    or private.has_permission('learning.enrolments.manage', organisation_id)
    or exists (select 1 from public.partnerships p
               where p.id = partnership_id and private.has_permission('partner.workspace.access', p.organisation_id))
  );

create or replace function public.nominate_participant(p_partnership_id uuid, p_programme_id uuid, p_email text)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_p public.partnerships; v_part uuid; v_org uuid; v_name text; v_id uuid; v_prog text;
begin
  select * into v_p from public.partnerships where id = p_partnership_id;
  if v_p.id is null then raise exception 'Partnership not found' using errcode = 'P0002'; end if;
  if not private.has_permission('partner.workspace.access', v_p.organisation_id) then
    raise exception 'Not authorised to nominate for this partnership' using errcode = '42501';
  end if;
  if v_p.status <> 'active' then
    raise exception 'Only an active partnership can nominate' using errcode = '23514';
  end if;
  if not exists (select 1 from public.partnership_programmes pp join public.programmes g on g.id = pp.programme_id
                 where pp.partnership_id = v_p.id and pp.programme_id = p_programme_id and pp.status = 'active' and g.status = 'published') then
    raise exception 'That programme is not linked to this partnership or is not published' using errcode = '23514';
  end if;
  select id into v_part from public.profiles where lower(email) = lower(btrim(coalesce(p_email, ''))) and account_status = 'active';
  if v_part is null then
    raise exception 'No registered participant found with that e-mail' using errcode = 'P0002';
  end if;
  v_org := private.passport_organisation(v_part);
  if v_org is null then raise exception 'That person is not an active participant' using errcode = 'P0002'; end if;
  if v_part = auth.uid() then raise exception 'You cannot nominate yourself' using errcode = '42501'; end if;
  if exists (select 1 from public.partner_nominations n where n.partnership_id = v_p.id and n.programme_id = p_programme_id
             and n.participant_id = v_part and n.status in ('nominated', 'accepted')) then
    raise exception 'This person is already nominated for this programme' using errcode = '23505';
  end if;
  insert into public.partner_nominations (partnership_id, programme_id, participant_id, organisation_id, nominated_by)
  values (v_p.id, p_programme_id, v_part, v_org, auth.uid()) returning id into v_id;
  select full_name into v_name from public.profiles where id = v_part;
  select name into v_prog from public.programmes where id = p_programme_id;
  perform private.notify_org_managers(v_org, 'learning.enrolments.manage', 'nomination.created',
    'Partner nomination: ' || coalesce(v_name, 'a participant') || ' for ' || v_prog, '/admin/partnerships');
  return v_id;
end;
$$;

create or replace function public.decide_nomination(p_nomination_id uuid, p_accept boolean, p_reason text)
returns void
language plpgsql security definer set search_path = '' as $$
declare v_n public.partner_nominations; v_prog text;
begin
  select * into v_n from public.partner_nominations where id = p_nomination_id for update;
  if v_n.id is null then raise exception 'Nomination not found' using errcode = 'P0002'; end if;
  if not private.has_permission('learning.enrolments.manage', v_n.organisation_id) then
    raise exception 'Not authorised to decide nominations' using errcode = '42501';
  end if;
  if v_n.participant_id = auth.uid() then
    raise exception 'You cannot decide your own nomination' using errcode = '42501';
  end if;
  if v_n.status <> 'nominated' then raise exception 'Only open nominations can be decided' using errcode = '23514'; end if;
  if not p_accept and char_length(btrim(coalesce(p_reason, ''))) < 5 then
    raise exception 'A reason of at least 5 characters is required to decline' using errcode = '22023';
  end if;
  update public.partner_nominations
     set status = case when p_accept then 'accepted'::public.nomination_status else 'declined'::public.nomination_status end,
         decided_by = auth.uid(), decided_at = now(), decision_reason = nullif(btrim(p_reason), '')
   where id = v_n.id;
  select name into v_prog from public.programmes where id = v_n.programme_id;
  if p_accept then
    perform private.notify(v_n.participant_id, 'nomination.accepted', 'You were nominated for ' || v_prog,
      'Request enrolment on the Learning page to take part.', '/participant/learning');
  else
    perform private.notify(v_n.participant_id, 'nomination.declined', 'A nomination for ' || v_prog || ' was not accepted',
      nullif(btrim(p_reason), ''), '/participant/learning');
  end if;
  perform private.notify(v_n.nominated_by, case when p_accept then 'nomination.accepted' else 'nomination.declined' end,
    'Your nomination for ' || v_prog || ' was ' || case when p_accept then 'accepted' else 'declined' end,
    nullif(btrim(p_reason), ''), '/partner');
end;
$$;

create or replace function public.withdraw_nomination(p_nomination_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare v_n public.partner_nominations;
begin
  select * into v_n from public.partner_nominations where id = p_nomination_id for update;
  if v_n.id is null then raise exception 'Nomination not found' using errcode = 'P0002'; end if;
  if v_n.nominated_by <> auth.uid() then
    raise exception 'Only the person who nominated can withdraw' using errcode = '42501';
  end if;
  if v_n.status not in ('nominated', 'accepted') then
    raise exception 'This nomination is already closed' using errcode = '23514';
  end if;
  update public.partner_nominations set status = 'withdrawn', decided_at = coalesce(decided_at, now()) where id = v_n.id;
end;
$$;

-- What a partner may see about the people they nominated: their name, enrolment status and whether a certificate was issued. Nothing else.
create or replace function public.partner_nomination_outcomes()
returns table (nomination_id uuid, participant_name text, enrolment_status text, certified boolean)
language sql stable security definer set search_path = '' as $$
  select n.id,
         (select pr.full_name::text from public.profiles pr where pr.id = n.participant_id),
         (select e.status::text from public.enrolments e where e.participant_id = n.participant_id and e.programme_id = n.programme_id
           order by e.created_at desc limit 1),
         exists (select 1 from public.certificates c where c.participant_id = n.participant_id and c.programme_id = n.programme_id and c.status = 'issued')
  from public.partner_nominations n
  join public.partnerships p on p.id = n.partnership_id
  where private.has_permission('partner.workspace.access', p.organisation_id);
$$;

revoke execute on function public.nominate_participant(uuid, uuid, text), public.decide_nomination(uuid, boolean, text),
  public.withdraw_nomination(uuid), public.partner_nomination_outcomes() from public, anon;
grant execute on function public.nominate_participant(uuid, uuid, text), public.decide_nomination(uuid, boolean, text),
  public.withdraw_nomination(uuid), public.partner_nomination_outcomes() to authenticated;
