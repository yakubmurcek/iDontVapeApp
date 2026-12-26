# App Store privacy labels: what is sent, and what to enter

Checked against the code on 2026-12-26 (`fix/pre-submission-audit`), not against live PostHog or Sentry data.
Apple's definitions: <https://developer.apple.com/app-store/app-privacy-details/>. Not legal advice.

`tests/privacyDoc.test.ts` fails when an event is sent that this page does not list.

## What to enter in App Store Connect → App Privacy

**"Do you or your third-party partners collect data from this app?"** Yes.

| Data type                               | Collected | Linked to the user | Used for tracking | Purpose           | Why                                                                                                           |
| --------------------------------------- | --------- | ------------------ | ----------------- | ----------------- | ------------------------------------------------------------------------------------------------------------- |
| Health & Fitness → **Health**           | **Yes**   | No                 | No                | Analytics         | PostHog is told that a slip, a beaten craving or a check-in was logged, and a vape-free day bucket (below)    |
| Usage Data → **Product Interaction**    | **Yes**   | No                 | No                | Analytics         | Screens, taps, app opens, session length                                                                      |
| Purchases → **Purchase History**        | **Yes**   | No                 | No                | Analytics         | The product bought on the wall; `plan` (premium or free) on every event                                       |
| Identifiers → **Device ID**             | **Yes**   | No                 | No                | Analytics         | PostHog's random install ID. Not a hardware or advertising ID; declared as "other device-level ID" to be safe |
| Diagnostics → **Crash Data**            | **Yes**   | No                 | No                | App Functionality | Sentry                                                                                                        |
| Diagnostics → **Performance Data**      | **Yes**   | No                 | No                | App Functionality | Sentry tracing (10% of traces), slow and frozen frames, stalls                                                |
| Diagnostics → **Other Diagnostic Data** | **Yes**   | No                 | No                | App Functionality | Sentry device and OS details, breadcrumbs, session health                                                     |

Everything else: **not collected**. Data used to track you: **none**.

### Why Health is declared

An earlier version of this page said craving and slip logs never leave the device. That was wrong. Their
**contents** stay on the device; the **fact that one was logged, and when,** goes to PostHog with a stable
random ID. In an app about stopping nicotine that is "user provided health or medical data" in Apple's words.
The only way to answer No is to stop sending those events (choice 2 below).

### Why "not linked"

There is no account, `identify()` is never called, and no name, email or advertising ID is sent. All events of
one install do share one random ID, so "not linked" holds only while nobody joins them to a person, for
example by matching a support email to an install.

### Not collected, and why

- **Contact Info, Emails, Customer Support**: "Write to Jakub" opens the user's own mail app; the app sends only that the button was tapped.
- **User Content**: slip notes, the reason for quitting, savings goal names and amounts are never put in an event.
- **Location**: IP geolocation is switched off on every event. The phone's time zone and language are sent (below); Apple's Coarse Location is about where a device is, so they are not declared as that, but the policy must name them.
- **User ID, Advertising Data, Contacts, Photos, Browsing or Search History, Financial Info**: never read or sent. Saving a share picture writes to Photos only; nothing is read.

## What PostHog receives (US servers, `utils/analytics.ts`)

Only with consent and a build that has `EXPO_PUBLIC_POSTHOG_API_KEY`. No autocapture, no session recording.

**On every event**

- Set by the app: `$geoip_disable`, `app_environment` (`utils/analytics.ts:131`); `onboarding_completed`,
  `notifications_enabled`, `has_motivation`, `has_quit_fund_goal`, `has_spend`, `trigger_count`,
  `days_clean_bucket` (0, 1-3, 4-7, 8-30, 31-90, 90+) (`utils/analyticsBootstrap.ts:38`);
  `plan` (`components/SubscriptionTracker.tsx:37`).
- Added by the SDK: a random `distinct_id`, `$session_id`, time, library name and version, screen size, device
  type, app name, version and build, bundle ID, **`$locale`, `$timezone`** (e.g. "Europe/Prague"),
  `$is_identified` (false), `$process_person_profile`, active feature flags. No phone model or iOS version
  (`expo-device` is not installed).
- As with any request, PostHog's server sees the IP address.

**Requests besides events**: at start the SDK asks PostHog for its remote config and feature flags. The flag
request carries `distinct_id` and `$device_id`. The latter **stays the same after an opt-out or a data reset**;
only deleting the app changes it. An opt-out itself triggers one more flag request.

**Events**

| Event                         | Properties                                                                                   | Sent from                                                                                       |
| ----------------------------- | -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| **`relapse_logged`**          | `has_trigger`, `has_journal`                                                                 | `store/userStore.ts:133`                                                                        |
| **`craving_resisted`**        | `seconds`, `used_tactic`, `has_trigger`                                                      | `app/(main)/sos.tsx:98`                                                                         |
| **`sos_opened`**              | none                                                                                         | `app/(main)/sos.tsx:84`                                                                         |
| **`check_in_logged`**         | `edited`                                                                                     | `app/(main)/checkin.tsx:137`                                                                    |
| **`day_closed`**              | `day` (programme day)                                                                        | `app/(main)/checkin.tsx:139`                                                                    |
| **`commit_made`**             | `source` (`slip` means one was just logged), `day`, `has_plan`                               | `app/onboarding/commit.tsx:133`, `app/(main)/slip.tsx:105`, `components/today/TodayCard.tsx:58` |
| **`share_progress_tapped`**   | `days` (exact vape-free days)                                                                | `app/(main)/progress.tsx:63`                                                                    |
| **`onboarding_completed`**    | `trigger_count`, `has_motivation`, `has_spend`, `backdated`, `has_risk_window`, `plan_count` | `store/userStore.ts:114`                                                                        |
| `app_installed`               | none                                                                                         | `utils/analyticsBootstrap.ts:66`                                                                |
| `app_opened`                  | `source`                                                                                     | `app/_layout.tsx:50`, `:64`                                                                     |
| `app_backgrounded`            | `session_seconds`                                                                            | `app/_layout.tsx:73`                                                                            |
| `screen_viewed`               | `screen` (path, so also `/slip` and `/sos`)                                                  | `app/_layout.tsx:84`                                                                            |
| `analytics_opted_in`          | none                                                                                         | `utils/analyticsBootstrap.ts:122`                                                               |
| `onboarding_started`          | none                                                                                         | `app/onboarding/index.tsx:8`                                                                    |
| `onboarding_step_viewed`      | `step`, `index`                                                                              | `components/onboarding/StepScreen.tsx:96`                                                       |
| `onboarding_step_completed`   | `step`, `index`                                                                              | `components/onboarding/StepScreen.tsx:175`                                                      |
| `onboarding_step_skipped`     | `step`, `index`                                                                              | `components/onboarding/StepScreen.tsx:193`                                                      |
| `help_opened`                 | `region` (US, UK, other)                                                                     | `app/(main)/help.tsx:29`                                                                        |
| `help_action_tapped`          | `item`                                                                                       | `app/(main)/help.tsx:33`                                                                        |
| `help_source_opened`          | `item`                                                                                       | `components/today/StageCard.tsx:104`                                                            |
| `citation_opened`             | `stage_id` or `step_id`                                                                      | `components/today/StageCard.tsx:105`, `components/today/TodayCard.tsx:213`                      |
| `support_email_tapped`        | `source`                                                                                     | `utils/support.ts:19`                                                                           |
| `logs_viewed`                 | `count` (entries in the log)                                                                 | `app/(main)/logs.tsx:77`                                                                        |
| `quit_fund_goal_set`          | none                                                                                         | `app/(main)/progress.tsx:80`                                                                    |
| `notifications_enabled`       | `source`                                                                                     | `app/onboarding/commit.tsx:142`, `app/(main)/checkin.tsx:166`, `app/(main)/settings.tsx:106`    |
| `notifications_disabled`      | `source`                                                                                     | `app/(main)/settings.tsx:84`                                                                    |
| `notification_sent`           | `type`, `template`, `fire_hour`, `fire_minute`, `fire_weekday`, `fired_at`                   | `utils/notifications.ts:172`                                                                    |
| `notification_opened`         | `type`, `screen`, `template`, `fire_hour`, `fire_weekday`                                    | `app/_layout.tsx:144`                                                                           |
| `paywall_triggered`           | `placement`, `trigger`, `paywall_name`                                                       | `hooks/usePaywallGate.ts:91`, `app/(main)/plans.tsx:34`                                         |
| `paywall_shown`               | `placement`, `trigger`, `paywall_name`                                                       | `hooks/usePaywallGate.ts:92`, `app/(main)/plans.tsx:35`                                         |
| `paywall_dismissed`           | `placement`, `trigger`, `paywall_name`                                                       | `components/paywall/Paywall.tsx:189`                                                            |
| `paywall_converted`           | the same, `product_id`                                                                       | `store/subscriptionStore.ts:186`                                                                |
| `purchase_abandoned`          | the same, `product_id`                                                                       | `store/subscriptionStore.ts:199`                                                                |
| `purchase_failed`             | the same, `error` (a code)                                                                   | `store/subscriptionStore.ts:204`                                                                |
| `purchase_restored`           | `source`                                                                                     | `hooks/useRestorePurchases.ts:21`                                                               |
| `subscription_status_changed` | `plan`, `previous_plan`                                                                      | `components/SubscriptionTracker.tsx:41`                                                         |
| `app_data_reset`              | none                                                                                         | `utils/appReset.ts:24`                                                                          |

Bold rows are the ones that say something about the quit itself.

## What Sentry receives (EU servers, `utils/crashReporting.ts:77`)

Started only after consent. Errors and native crashes with stack trace; breadcrumbs (screens, console lines,
web request addresses); device model, iOS version, app version, language, time zone; a random installation ID;
10% of navigation traces with frame and stall timing; session health. `sendDefaultPii` is off; no screenshots,
no replay, no profiling. After an opt-out JavaScript events stop at once, but the native crash handler and
session reports of the running app stop only when it is next restarted.

## Nobody else

Superwall is gone and RevenueCat was never added: no code or package of either is in this build. Purchases go
through Apple's StoreKit on the device (`expo-iap`), with no server of ours. Opened web links and the user's
own mail app are outside the app.

## Privacy manifest (`PrivacyInfo.xcprivacy`)

`app.config.ts` sets no `ios.privacyManifests`, so the app's own manifest declares no collected data types;
SDKs bring their own where they have one. The JavaScript PostHog package has none, so Xcode's privacy report
will not show what PostHog receives. The report does not fill in App Store Connect: enter the table above.
Once choice 2 is made, the same types can be declared under `ios.privacyManifests`.

## Choices for Jakub

1. **Ask everyone before analytics, not only the EEA and UK.** Guideline 5.1.1(ii): apps "must secure user
   consent for the collection, even if such data is considered to be anonymous". Elsewhere it is on before
   the user is told. Recommended: show the existing prompt in every region. Cost: less data from the US.
2. **Stop sending the health-related events** (`relapse_logged`, `craving_resisted`, `sos_opened`,
   `check_in_logged`, `day_closed`, `commit_made`, `days_clean_bucket`, `days`, and `/slip` and `/sos` in
   `screen_viewed`). Then Health becomes No. Cost: no view of whether the core features get used. Keeping
   them is allowed when declared and consented to.
3. **A way to change the privacy switch while locked.** After day 3 without a plan Settings cannot be opened,
   so neither analytics can be turned off nor data deleted in the app. 5.1.1(ii) asks for "an easily
   accessible" way to withdraw. Recommended: a small "Privacy and data" link on the locked screen.
4. **An opt-out should survive "Reset all data".** Outside the EEA and UK a reset forgets a No, and analytics
   is on again from the next start.
5. **Texts that say more than is true** (his wording, so not changed here):
   - `PRIVACY_POLICY.md` section 1 says slips, check-ins and cravings are "never transmitted". True of their
     contents only. Suggested: "What you write and choose in them stays on your device. If analytics is on, we
     receive that an entry was made and when."
   - Section 2 should name the time zone and language, the vape-free day range and the exact days when
     sharing; "resets the anonymous profile" should say that PostHog's random install ID stays until the app
     is deleted.
   - Section 10 says "rated 12+". Apple's ratings are now 4+, 9+, 13+, 16+ and 18+: use the one App Store Connect shows.
   - `components/AnalyticsConsentPrompt.tsx`: "Your check-ins, notes and your why never leave your device".
     Suggested: "What you write and answer never leaves your device."
   - `docs/store/listing-and-paywall-2026-11.md`: "Your data stays on this phone" needs the same care.

## Before submitting

- Publish the policy (`scripts/deploy-legal-site.sh`). On 2026-12-25 the live page was still the
  2026-11-29 version and named Superwall. `scripts/check-legal-links.sh` checks this.
- Policy: <https://idontvape.jakubmurcek.com/privacy>, support: <https://idontvape.jakubmurcek.com/>,
  in-app link: `constants/links.ts`.
