-- =============================================================================
-- STDP Migration 0008 — Covering indexes for foreign keys
-- Phase 02 · Closes the Supabase performance advisory "unindexed foreign keys"
-- raised after Phase 01 (audit columns created_by / updated_by / … and others).
--
-- Adds a single-column index for every single-column foreign key in the public
-- schema that has no index starting with that column. Safe to re-run.
-- =============================================================================
do $$
declare
  r record;
begin
  for r in
    select cl.oid::regclass as tbl, cl.relname as tname, a.attname as col
    from pg_constraint c
    join pg_class cl on cl.oid = c.conrelid
    join pg_namespace n on n.oid = cl.relnamespace and n.nspname = 'public'
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.contype = 'f'
      and array_length(c.conkey, 1) = 1
      and not exists (
        select 1 from pg_index i
        where i.indrelid = c.conrelid
          and i.indisvalid
          and i.indpred is null
          and i.indkey[0] = c.conkey[1]
      )
  loop
    execute format('create index if not exists %I on %s (%I)',
                   left(r.tname || '_' || r.col || '_fk_idx', 63), r.tbl, r.col);
  end loop;
end;
$$;
