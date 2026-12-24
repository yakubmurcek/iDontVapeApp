# App Store privacy labels — fill-in guide

This maps **I Don't Vape**'s actual data practices to Apple's App Privacy
("nutrition label") questionnaire in **App Store Connect → App Privacy**. Use it
to answer the questionnaire accurately. It mirrors `PRIVACY_POLICY.md`; keep the
two in sync.

> _Not legal advice. Apple's definitions change — verify against the current
> questionnaire wording before submitting._

## Key principle: only declare data that **leaves the device**

Apple requires you to declare data your app (or its third-party SDKs)
**collects**, meaning **transmitted off the device**. Data that is **only stored
on the device and never sent anywhere is NOT "collected"** and must **not** be
declared.

This is decisive for us: all the sensitive stuff — vaping history, quit/relapse
dates, craving & relapse logs, **journal notes**, motivation, settings — lives
**only in on-device storage** and is never transmitted. So **Health & Fitness
data is NOT declared.**

What actually leaves the device is limited to: anonymous analytics (PostHog),
anonymous crash diagnostics (Sentry), and purchase/subscription handling
(Apple's StoreKit; the paywall is native since 2026-12-14, Superwall is gone).

## Answers to the questionnaire

**"Do you or your third-party partners collect data from this app?" → Yes**
(because of analytics + crash diagnostics + purchases).

### Data types to declare

| Apple data type                      | Declare? | Linked to identity? | Used for tracking? | Purposes                     | Source                                                               |
| ------------------------------------ | -------- | ------------------- | ------------------ | ---------------------------- | -------------------------------------------------------------------- |
| **Usage Data → Product Interaction** | **Yes**  | **Not Linked**      | **No**             | Analytics, App Functionality | PostHog (screens viewed, features used, paywall/subscription events) |
| **Purchases → Purchase History**     | **Yes**  | **Not Linked**      | **No**             | Analytics                    | PostHog (which plan was bought, as a paywall funnel event)           |
| **Diagnostics → Crash Data**         | **Yes**  | **Not Linked**      | **No**             | App Functionality            | Sentry (crash/error reports, stack traces)                           |
| **Diagnostics → Performance Data**   | **Yes**  | **Not Linked**      | **No**             | App Functionality            | Sentry (tracing: navigation timing)                                  |

### Data types to **NOT** declare (and why)

- **Health & Fitness** — vaping/nicotine history and recovery data: **on-device
  only**, never transmitted.
- **User Content** (journal/notes/logs): **on-device only**, never transmitted.
- **Contact Info** (name, email, phone): not collected by the app, which has no accounts.
  "Write to Jakub" opens the user's own mail app; an email they choose to send is outside the
  app's data collection. Re-check this against Apple's optional-disclosure rules at submission.
- **Location**: not collected. We explicitly disable PostHog IP geolocation
  (`$geoip_disable`), so no coarse/precise location or region is gathered.
- _(Diagnostics is now declared above — Sentry captures anonymous crash/error
  reports and basic performance tracing. It collects **no** IP address, **no**
  screenshots, and **no** session recordings, and is governed by the same
  opt-in/opt-out consent switch as analytics.)_

### "Data used to track you" → **None**

We do not use data to track you across other companies' apps or websites, do not
use advertising identifiers, and do not share data with data brokers. Answer
**"No"** to tracking for every declared type.

## Why "Not Linked to You"

Apple defines "linked" as tied to a user's identity (account, name, etc.).
Our analytics uses a **random, app-generated identifier** with **no account and
no `identify()` call tying it to a real person**, so all declared data is
**Not Linked to You**.

## Consent note

For EEA/UK users, analytics **and crash diagnostics** are **opt-in** (in-app
prompt); elsewhere they are **opt-out** (Settings → Privacy). Both are gated by
the same consent switch. This consent model is implemented in the app and
described in `PRIVACY_POLICY.md`.

## Cross-references

- Canonical policy text: `PRIVACY_POLICY.md`, rendered by
  `scripts/build-legal-page.sh` and served by the Cloudflare worker `idontvape-legal`
  (re-publish with `scripts/deploy-legal-site.sh` after editing). Earlier hosts:
  GitHub Pages (dead when the repo went private, 2026-08-23), then Vercel Hobby
  (its terms allow only non-commercial use; left 2026-11-30).
- Live policy URL: <https://idontvape.jakubmurcek.com/privacy>; support URL:
  <https://idontvape.jakubmurcek.com/>
- In-app link constant: `constants/links.ts` → `PRIVACY_POLICY_URL` (shown in
  Settings → Privacy and the analytics consent prompt).
