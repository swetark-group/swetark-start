-- Run ONCE per Supabase project by a database owner (SQL editor). NOT a migration: the extensions exist on Supabase, not on the
-- throw-away test databases. It switches on pg_cron and pg_net, creates a random shared secret inside Vault (nobody sees it), and
-- calls the Edge Function `run-jobs` every day at 20:30 UTC (02:00 India time).
-- Replace <PROJECT_URL> and <PUBLISHABLE_KEY> (the public "anon / publishable" key) before running. No secret key goes here.
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'cron_secret', 'Shared secret for the daily run-jobs call')
 where not exists (select 1 from vault.decrypted_secrets where name = 'cron_secret');

select cron.unschedule('stdp-run-jobs') where exists (select 1 from cron.job where jobname = 'stdp-run-jobs');
select cron.schedule('stdp-run-jobs', '30 20 * * *', $job$
  select net.http_post(
    url := '<PROJECT_URL>/functions/v1/run-jobs',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer <PUBLISHABLE_KEY>',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'cron_secret')),
    body := '{}'::jsonb);
$job$);
