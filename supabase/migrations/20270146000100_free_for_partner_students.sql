-- Free for students who come through ANY partner university (proposed design PD-07.5, extended at the Project Authority's request of 21 Dec 2026;
-- NOT an approved numbered decision).
--   * A course can be marked "free for partner students". An approved partner student (see 20270145) of ANY active partnership, within its
--     term, gets that course free, without the course having to be linked to each partnership one by one. A new partner is covered at once.
--   * The earlier rule still works: a programme linked to a partnership is free for that partnership's approved students.
--   * Nobody can make themselves a partner student: an administrator approves each one.

alter table public.programmes add column free_for_partners boolean not null default false;
grant insert (free_for_partners) on public.programmes to authenticated;
grant update (free_for_partners) on public.programmes to authenticated;

create or replace function private.course_free_reason(p_user uuid, p_programme uuid)
returns text language sql stable security definer set search_path = '' as $$
  select case
    when exists (select 1 from public.programmes g where g.id = p_programme and g.free_for_students) and private.is_student(p_user)
      then 'student'
    when exists (
      select 1 from public.partnership_students s
        join public.partnerships pt on pt.id = s.partnership_id and pt.status = 'active'
             and (pt.starts_on is null or pt.starts_on <= current_date) and (pt.ends_on is null or pt.ends_on >= current_date)
       where s.user_id = p_user and s.status = 'approved' and (s.valid_until is null or s.valid_until >= current_date)
         and (exists (select 1 from public.programmes g where g.id = p_programme and g.free_for_partners)
              or exists (select 1 from public.partnership_programmes pp
                          where pp.partnership_id = pt.id and pp.status = 'active' and pp.programme_id = p_programme)))
      then 'partner'
  end;
$$;
revoke execute on function private.course_free_reason(uuid, uuid) from public, anon, authenticated;

create or replace function public.my_free_programmes()
returns table (programme_id uuid, reason text, partner_name text)
language sql stable security definer set search_path = '' as $$
  select g.id, r.reason,
         case when r.reason = 'partner' then (
           select o.name::text from public.partnership_students s
             join public.partnerships pt on pt.id = s.partnership_id and pt.status = 'active'
                  and (pt.starts_on is null or pt.starts_on <= current_date) and (pt.ends_on is null or pt.ends_on >= current_date)
             join public.organisations o on o.id = pt.organisation_id
            where s.user_id = auth.uid() and s.status = 'approved' and (s.valid_until is null or s.valid_until >= current_date)
              and (g.free_for_partners
                   or exists (select 1 from public.partnership_programmes pp
                               where pp.partnership_id = pt.id and pp.status = 'active' and pp.programme_id = g.id))
            order by s.created_at limit 1) end
    from public.programmes g
    cross join lateral (select private.course_free_reason(auth.uid(), g.id) as reason) r
   where g.status = 'published' and r.reason is not null and auth.uid() is not null;
$$;
revoke execute on function public.my_free_programmes() from public, anon;
grant execute on function public.my_free_programmes() to authenticated;
