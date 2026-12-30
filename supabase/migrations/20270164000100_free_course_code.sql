-- Phase 90 — A course code may be anything the administrator wants, and can be changed later.
-- Asked for by the Project Authority on 30 Dec 2026. Before: capitals, digits and hyphens only, starting with a
-- letter, and fixed once created. Now: 1 to 30 characters, no leading or trailing spaces or line breaks, still
-- unique whatever the capitals.

alter table public.programmes drop constraint programmes_code_check;
alter table public.programmes add constraint programmes_code_check
  check (code = btrim(code) and char_length(code) between 1 and 30 and code !~ '[[:cntrl:]]');
create unique index programmes_code_any_case_key on public.programmes (lower(code));

-- Row-level security (programmes_update) still decides who may change a course.
grant update (code) on public.programmes to authenticated;
