-- =============================================================================
-- STDP Migration 0009 — Master-data policy tuning (Supabase advisor follow-up)
--   * auth.uid() is wrapped in a sub-select so it is evaluated once per query,
--     not once per row (advisor 0003 auth_rls_initplan).
--   * master_data_counters gets an explicit deny-all policy: the table is for
--     trusted functions only (advisor 0008 rls_enabled_no_policy).
-- =============================================================================
drop policy master_data_records_select on public.master_data_records;
create policy master_data_records_select on public.master_data_records
  for select to authenticated
  using (
    status in ('active', 'inactive', 'deprecated', 'merged')
    or (status = 'archived' and approved_at is not null)
    or created_by = (select auth.uid())
    or private.has_permission('masterdata.read', null)
  );

drop policy master_data_records_update on public.master_data_records;
create policy master_data_records_update on public.master_data_records
  for update to authenticated
  using (
    status not in ('merged', 'archived')
    and (
      private.has_platform_permission('masterdata.manage')
      or (status = 'proposed' and created_by = (select auth.uid()) and private.has_permission('masterdata.propose', null))
    )
  )
  with check (
    private.has_platform_permission('masterdata.manage')
    or (status = 'proposed' and created_by = (select auth.uid()) and private.has_permission('masterdata.propose', null))
  );

create policy master_data_counters_no_access on public.master_data_counters
  for all to authenticated
  using (false) with check (false);
