-- M09 public certificate verification — proposed design PD-09.5 (decision given by the Project Authority in chat:
-- name, programme, date and status may be shown publicly; nothing else).
-- Certificate numbers are sequential, so the public check uses a separate random code (printed in the QR link),
-- never the number: an outsider cannot list certificate holders by counting upwards.
alter table public.certificates add column verify_code text unique default replace(gen_random_uuid()::text, '-', '');
update public.certificates set verify_code = replace(gen_random_uuid()::text, '-', '') where verify_code is null;
alter table public.certificates alter column verify_code set not null;

create table public.public_verification_log (
  id          bigint generated always as identity primary key,
  checked_at  timestamptz not null default now(),
  found       boolean not null
);
alter table public.public_verification_log enable row level security;
revoke all on public.public_verification_log from anon, authenticated;
-- No policy: written only by the function below; visible only to the database owner.

create or replace function public.public_verify_certificate(p_code text)
returns table (holder_name text, programme_name text, issued_at timestamptz, valid_until date, is_valid boolean, status text)
language plpgsql volatile security definer set search_path = '' as $$
declare v_code text := lower(btrim(coalesce(p_code, '')));
begin
  if v_code !~ '^[0-9a-f]{32}$' then
    return;
  end if;
  -- Throttle: refuse when the whole system has seen more than 60 checks in the last minute.
  if (select count(*) from public.public_verification_log where checked_at > now() - interval '1 minute') > 60 then
    raise exception 'Too many checks; try again in a minute' using errcode = '54000';
  end if;
  insert into public.public_verification_log (found)
  values (exists (select 1 from public.certificates c where c.verify_code = v_code));
  return query
  select pr.full_name::text, p.name::text, c.issued_at, c.valid_until,
         (c.status = 'issued' and (c.valid_until is null or c.valid_until >= current_date)),
         c.status::text
  from public.certificates c
  join public.profiles pr on pr.id = c.participant_id
  join public.programmes p on p.id = c.programme_id
  where c.verify_code = v_code;
end;
$$;
revoke execute on function public.public_verify_certificate(text) from public;
grant execute on function public.public_verify_certificate(text) to anon, authenticated;
