# iDontVapeApp

Expo / React Native app to quit vaping, iOS first. Check (same as CI): `pnpm lint && pnpm typecheck && pnpm test`.

- Text a user reads follows `docs/psychology.md` (voice and slip rules; no "quit" in the user's mouth, never "clinically proven", medicine is signposted, never dosed).
- Analytics (PostHog) and crash reports (Sentry) share one consent switch: off until opted in within the EEA/UK, on until opted out elsewhere (`utils/consent.ts`, `utils/analyticsBootstrap.ts`). Superwall is not behind it.
- Even with consent, events carry flags, counts and buckets, never the content of notes, the reason for quitting, triggers or tactics. `PRIVACY_POLICY.md` is the promise to users.
- In `docs/`, the schedules in `30-day-revenue-strategy.md`, `30_DAY_EXECUTION_PLAYBOOK.md` and `market-research-and-gtm-plan.md` are superseded by `REMAKE_PLAN.md`, and `IMPLEMENTATION_PLAN.md` describes screens and files that no longer exist.
