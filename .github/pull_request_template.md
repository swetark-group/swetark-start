## Summary

<!-- What changed and why. Reference the module (M01–M16) and any approved decision IDs. -->

## Checklist

- [ ] No approved business decision was reopened, removed or simplified without authorisation
- [ ] `npm run verify` passes locally (lint, typecheck, unit tests, build, secret scan)
- [ ] `npm run test:db` passes (if migrations/RLS changed)
- [ ] New tables have RLS enabled, least-privilege grants and tests in `supabase/tests/database/`
- [ ] No secrets, real personal data or operational documents committed
- [ ] `HANDOFF.md`, `CHANGELOG.md` and `docs/development/MODULE_DEVELOPMENT_REGISTER.md` updated
- [ ] Module status is honest (a screen or menu item is not "complete")
