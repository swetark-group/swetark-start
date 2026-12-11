# Supabase Edge Functions

None in Phase 01. Planned uses: privileged background jobs (orphan-upload clean-up, retention), upload malware scanning, integrations, AI assistants (Module 14).
Rules: functions using the service role must verify the caller's JWT and permissions explicitly, never return secrets, and be covered by tests.
