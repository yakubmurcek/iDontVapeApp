# Tester recruitment, November 2026 (draft, not sent)

Goal: 10 people who vape or are quitting, on TestFlight, opening the app on day 2 and day 7.
Replaces the August copy in `testflight-tester-recruitment.md`, which promised "real NHS
timelines" for numbers that are a formula (see `docs/REMAKE_PLAN.md` §2).

## Why not just post in r/QuitVaping

Checked 2026-11-29 with `reddit rules r/QuitVaping` and the sub's newest posts:

- Rule 4 bans advertising, rule 8 bans AI-written posts.
- "I (ex-vaper) made a free (for now) quit app" (2026-11-28) was removed by the mod team
  17 minutes after posting: "No promotion/advertising is allowed without moderator approval."
- A free Android app survived (9 points) by not linking in the post and answering
  "which app is this?" in the comments.
- Three indie quit apps posted there in the five days before this check.

So: ask the mods first (step 1). Post only with their yes (step 2).

## Step 1: modmail to r/QuitVaping (needs Jakub's OK to send)

Send from his Reddit account via "Message the mods" on the sub's sidebar.

> **Subject:** Asking before I post: looking for 10 beta testers
>
> Hi, can I post one call for beta testers? I'd rather ask than get removed.
>
> I'm one person building an iPhone app for quitting vaping, called I Don't Vape. I need about
> 10 people who are quitting right now to use it for two weeks and tell me what's useless.
> It's a TestFlight beta, so it costs testers nothing. It will be paid after launch and the
> post says so.
>
> Happy to send you the text first, and to leave the link out of the post if you prefer.
> If it's a no, no worries.
>
> Jakub

## Step 2: the post (only after the mods say yes)

**Title:** Looking for 10 people quitting right now to test my quit app for two weeks (free beta, iPhone)

> I vaped for years and it left me with a sharp chest pain that still hasn't gone away. Every
> quit app I tried felt generic, so I'm one guy building the one I wanted.
>
> It's called I Don't Vape. Right now it counts your vape-free time and walks you through a
> craving with breathing and a 15 minute timer. No account, your logs stay on your phone
> (anonymous usage stats, which you can switch off in Settings).
>
> I'm rebuilding most of it right now and I want people who are actually quitting to tell me
> what helps and what's useless. What I need:
>
> - you're quitting now or about to start
> - you have an iPhone
> - you open it most days for two weeks and tell me honestly what you think
>
> It's a beta on TestFlight, Apple's testing app, so it's free while you test. You'll still see
> a subscribe screen: TestFlight doesn't charge you, and after about a week it asks again.
> After launch it will cost $7.99 a month or $49.99 a year, I'm not going to hide that.
>
> Comment or DM me and I'll send the TestFlight link. (I asked the mods before posting.)

## Cold read, 2026-11-29

A stranger's read of the first version: no app name or what it does, "every app felt like a
timer with a paywall" read as a generic dev line next to "it will be paid", the chest pain
before the ask read as a hook to the mods, "Mods OK'd this post" read as borrowed authority,
and they asked about price, data and test length. All fixed above. A second check against
`docs/REMAKE_PLAN.md` removed "money" (a fixed $0.02 per puff, not their spend) and the body
recovery claim (smoking-sourced; the sub's rule 3 bans medical advice), and qualified "logs
stay on your phone" (PostHog is on by default outside the EEA/UK).

## Before sending

- [ ] Jakub confirms the chest-pain line and "vaped for years" are his words to use
      (source: the founder note in `app/onboarding/welcome.tsx`; years not stated anywhere).
- [ ] TestFlight external group with a public link exists and passed Beta App Review.
- [x] Cold read done (2026-11-29, fixes above).

## Tracking

TestFlight renews a test subscription daily, up to six times, then lets it lapse
([Apple](https://developer.apple.com/help/app-store-connect/test-a-beta-version/subscription-renewal-rate-in-testflight)),
so every tester hits the wall again around day 8. Count a missing day-7 or day-14 open next
to that date before reading it as churn.

Per person: where they came from, link sent, installed, opened on day 2, opened on day 7,
one line of what they said.
