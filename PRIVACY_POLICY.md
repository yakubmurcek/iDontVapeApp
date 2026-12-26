# Privacy Policy

**Last updated: December 26, 2026**

## Introduction

**I Don't Vape** ("the app," "we," "our," or "us") helps you quit vaping by
tracking your vape-free time, money saved and cravings, and showing what
usually happens as you quit, with sources. This policy
explains exactly what information the app handles, where it lives, and the
choices you have.

The short version: **almost everything stays on your device.** We run no account
system and no server that stores your personal information. The only data that
leaves your device is (1) anonymous usage analytics (opt-in if you're in the
EEA/UK, opt-out everywhere else), (2) anonymous crash diagnostics (same opt-in/
opt-out model), (3) the information needed to process subscriptions, and (4) an
email, if you choose to write to us (section 13). Each is described in detail below. One timestamp (when this iPhone first set up the
app) is kept in the iPhone's Keychain so the free days are not restarted by
reinstalling; it stays after the app is deleted (section 1).

## 1. Information stored only on your device

The contents of the following are saved using your device's local storage and are
**never transmitted to us or to any server we control**. If analytics is on, we do
receive the fact that some entries were made, and when (section 2):

- **Your quit details** (collected during onboarding): when you last vaped,
  your weekly spend and currency.
- **Your progress:** your quit date, any slips you log, daily check-ins
  (how many cravings, your mood), cravings you got through and what helped,
  and a savings goal if you set one.
- **Your notes and triggers:** the triggers you tag and any short notes you
  write when logging a slip.
- **Your personalization:** your stated reason for quitting, your selected
  triggers, and the time of day your cravings usually hit.
- **Your app settings:** notification preferences, reminder times, and similar.

One item is kept in your iPhone's **Keychain** instead of the app's storage:
the date and time this iPhone first finished the app's setup. It is used only
to count the free days before a subscription is needed, so deleting and
reinstalling the app does not restart them. It contains nothing else and is
never sent to us. iOS gives apps no way to show or delete their Keychain items
after the app is gone; erasing the iPhone (Settings → General → Transfer or
Reset iPhone) removes it.

Some of this is **health-related information** (relating to nicotine use and
cessation). Your **notes and the detailed contents of your logs are never sent
off your device.** What analytics does receive about your quit is listed in
section 2, and you can turn it off.

## 2. Anonymous usage analytics (PostHog)

To understand how the app is used — which features help, where people get stuck,
and what motivates people to keep going — we collect **anonymous usage
analytics** using [PostHog](https://posthog.com) (processed on PostHog's US
infrastructure).

**What this includes:**

- Screens you view and features you use (e.g. opening the craving screen, viewing a
  citation, tapping share).
- **Health-related signals about your quit:** that you logged a slip, got through a
  craving, finished a check-in or committed to a day, and when; a range for your
  vape-free days (such as 4-7 or 8-30); and the exact number of vape-free days when
  you tap share.
- Paywall and subscription interactions (a paywall was shown or dismissed; a
  purchase was made, abandoned or failed, and for which plan; your subscription
  tier changed).
- App opens, backgrounding, and session length.
- Reminders that were scheduled or opened, and their time.
- Basic device and app details: device type, screen size, app version, language, and
  time zone.
- **Derived, non-identifying signals only** — for example counts (e.g. how many
  triggers you picked), durations, true/false flags, and your subscription tier.

**What this never includes:**

- Your name, email, phone number, or any account credentials (the app has no
  accounts or logins).
- The **content of your notes or your reason for quitting.**
- Your precise or approximate **location** (the time zone above names a region such as
  Europe/Prague, not where you are). We explicitly disable PostHog's
  IP-based geolocation, so we do not collect or store your location or IP-derived
  region.
- Advertising identifiers; we do not use your data for advertising.

**How it's identified:** events are tied only to a **random, app-generated
identifier**. We never link analytics to your real-world identity, and we do not
use autocapture or session/screen recording — only the specific events listed
above.

**Your consent and control:**

- If you are in the **European Economic Area (EEA) or the United Kingdom**,
  analytics is **off until you opt in** via an in-app prompt.
- **Everywhere else**, analytics is on by default and you can **opt out at any
  time** in **Settings → Privacy**.
- Which of those applies is decided from your device's language/region setting;
  we never use GPS or IP address to determine it.
- Turning analytics off stops usage events and resets the anonymous profile. A random
  installation identifier used by PostHog stays on your device until you delete the
  app.

## 3. Anonymous crash, error & performance diagnostics (Sentry)

To find and fix bugs, crashes, and slowness, we collect **anonymous crash,
error, and performance diagnostics** using [Sentry](https://sentry.io/privacy/).
This data is processed on Sentry's **European (EU) infrastructure.**

**What this includes:**

- **Crash and error reports:** the type of error, a technical stack trace, and a
  short trail of the in-app events leading up to it (for example, the screens you
  moved through).
- **Performance and timing diagnostics:** anonymous traces such as
  screen-navigation timing and slow- or frozen-frame rates, collected at a low
  sampling rate to help us keep the app fast.
- **Device and app context:** device model, operating-system version, app
  version, device language/region settings, and time zone.
- **A random installation identifier**, which is not linked to your identity.

**What this never includes:**

- Your name, email, or any account credentials (the app has no accounts).
- The **content of your notes or your reason for quitting.**
- Your **IP address** — we disable Sentry's collection of it — and we capture
  **no screenshots and no session recordings.**

**Your consent and control:** these diagnostics are governed by the **same
privacy switch** as usage analytics — off until you opt in within the EEA/UK,
on by default elsewhere, and switched off at any time in **Settings → Privacy.**
If you switch it off while the app is running, the system-level crash reporter stops
the next time the app starts.

## 4. Purchases and subscriptions (Apple)

- Subscriptions are sold through **Apple's App Store** (StoreKit). The app
  checks whether you are subscribed by asking Apple on your device; no other
  company is involved in showing the plans or managing your subscription.
- Payments are handled by **Apple** through the App Store under
  [Apple's Privacy Policy](https://www.apple.com/legal/privacy/). We never
  receive or store your payment card details.

## 5. Push notifications

If you enable notifications, reminders (such as daily check-ins and
streak-at-risk nudges) are **scheduled locally on your device.** We do not run a
server that sends you push messages.

## 6. Legal bases for processing

**If you're in the EEA/UK:**

- **Anonymous analytics:** your **consent** (which you can withdraw at any time
  in Settings → Privacy).
- **Anonymous crash diagnostics:** your **consent** (which you can withdraw at
  any time in Settings → Privacy).

**Everywhere else**, analytics and crash diagnostics are on by default and
processed under our **legitimate interest** in operating, debugging, and
improving a free app — you can **opt out at any time** in Settings → Privacy.

- **Subscription processing (all regions):** performance of a **contract** and
  our **legitimate interest** in operating and improving the app.
- **Emails you send us (all regions):** our **legitimate interest** in answering
  you. You decide what to write. If you tell us about your health, we use it only
  to answer you, with your **consent**, which you can withdraw by asking us to
  delete the conversation.

## 7. Your rights

Depending on where you live (including under the **GDPR** in the EEA/UK and the
**CCPA/CPRA** in California), you may have the right to access, correct, delete,
port, or object to the processing of your personal data, and to withdraw consent.

Because of how the app is built, you can exercise these directly:

- **Local data:** delete the app or use **Settings → Reset all data** to
  permanently erase your quit data, logs and notes from the device. The single
  setup timestamp in the Keychain (section 1) stays, because iOS keeps Keychain
  items after an app is deleted; it holds no other information.
- **Analytics & crash diagnostics:** turn these off in **Settings → Privacy** to
  stop collection and reset the anonymous profile.

Please note: because analytics is **anonymous and not linked to your identity**,
we generally cannot locate or single out the events associated with a specific
person, so some identity-based requests (e.g. "export everything about me") may
not be technically possible for that anonymous data. We do not sell your personal
information.

## 8. Data retention

- **On-device data** remains until you delete it, reset the app's data, or
  uninstall the app. The setup timestamp in the Keychain remains on the iPhone
  after uninstalling.
- **Analytics events** are retained by PostHog for our analysis and may be
  deleted in bulk; they contain no information identifying you.
- **Crash diagnostics** are retained by Sentry for a limited period for
  debugging and then deleted; they contain no information identifying you.
- **Emails you send us** are kept for up to 12 months after the last message, or
  until you ask us to delete them.

## 9. Data security

Your on-device data (including your notes and your reason for quitting) is
kept in the app's private, sandboxed storage and protected by your operating
system's device-level encryption. On modern devices this encryption is tied to
your device lock — your passcode, and Face ID or Touch ID where you've enabled
them — so it is most effective when a passcode is set; we recommend keeping one
set. The app does not add a separate in-app passcode or biometric lock, so
anyone who can unlock your device can open the app. Data transmitted for
analytics, crash diagnostics, and purchases is sent over encrypted (HTTPS)
connections.

## 10. Children's privacy

The app addresses nicotine cessation and is **not directed to children under 13.** We do not knowingly collect personal
information from children under 13. If you believe a child has provided us
information, contact us and we will address it.

## 11. International users

The app is available in multiple regions. If you use analytics, anonymous event
data is processed on PostHog's infrastructure in the **United States**; anonymous
crash diagnostics are processed on Sentry's infrastructure in the **European
Union.** By opting in (or, outside the EEA/UK, by not opting out), you understand
that this anonymous data may be processed in those locations.

## 12. Changes to this policy

We may update this policy from time to time. Material changes will be reflected by
updating the "Last updated" date above and, where appropriate, through an in-app
notice.

## 13. Contact

"Write to Jakub" in the app opens your own email app. If you send the email, we
receive your email address and whatever you choose to write, and use it only to
answer you. The app adds its version and your iOS version to the message, which
you can delete before sending, and nothing else. Ask us at any time to delete the
conversation.

Questions about this policy or your privacy?

**Jakub Murcek**
Email: **jakubmurcek@icloud.com**

---

© 2026 I Don't Vape. All rights reserved.
