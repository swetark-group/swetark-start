-- Phase 72: forecasting (PD-15.8, proposed design: the Project Authority's request in chat).
-- A forecast here is a labelled ESTIMATE, not a recorded figure. The database only supplies the actual history it is built from:
-- one counted figure per complete calendar month, for one organisation and one measure, starting no earlier than the month the
-- organisation was created (months before that are not zero, they simply did not exist). The straight-line estimate itself is
-- worked out on screen, written out in words, and is never stored or presented as a result.
create or replace function public.kpi_monthly_history(p_org uuid, p_metric text, p_months integer)
returns table (month_start date, value numeric)
language plpgsql stable security definer set search_path = '' as $$
declare v_first date; v_last date;
begin
  if p_org is null or not coalesce(private.has_permission('management.read', p_org), false) then
    raise exception 'Not authorised' using errcode = '42501';
  end if;
  if p_metric is null or p_metric not in ('enrolments_started', 'certificates_issued', 'exams_passed', 'members_joined', 'enrolments_completed', 'sessions_attended') then
    raise exception 'Unknown measure' using errcode = '22023';
  end if;
  if p_months is null or p_months not between 3 and 24 then
    raise exception 'Choose between 3 and 24 months' using errcode = '22023';
  end if;
  select date_trunc('month', o.created_at)::date into v_first from public.organisations o where o.id = p_org;
  if v_first is null then
    raise exception 'Organisation not found' using errcode = 'P0002';
  end if;
  v_last := (date_trunc('month', current_date) - interval '1 month')::date;   -- the last COMPLETE month
  return query
  select m::date,
         private.kpi_measure_value(p_org, p_metric, m::date, (m + interval '1 month' - interval '1 day')::date)
    from generate_series(greatest(v_first, (v_last - make_interval(months => p_months - 1))::date), v_last, interval '1 month') m
   order by 1;
end;
$$;
revoke execute on function public.kpi_monthly_history(uuid, text, integer) from public, anon;
grant execute on function public.kpi_monthly_history(uuid, text, integer) to authenticated;
