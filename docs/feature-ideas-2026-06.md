---
title: iDontVapeApp — 13 product feature ideas (2026-06-11 brainstorm)
captured: 2026-06-11
source: /loop brainstorm in iDontVapeApp session
tags: [product, brainstorm, ideas]
---

Brainstormed 13 forward-looking feature ideas for iDontVapeApp in one
session via `/loop tell me one idea about the project every 10 minutes`
(2026-06-11, 13 iterations, ~2h).

**Why it lives here, not in `~/Projects/ai-brain/`:** project work
goes in the project's `docs/`, not the cross-project brain. The
ai-brain restructure on 2026-06-11 made that rule explicit (commit
`1c35a0a`) — only _generic / cross-project_ learnings belong in the
brain. This is a single-project brainstorm, so it lives here.

## Category map

| #   | Category              | Idea                                |
| --- | --------------------- | ----------------------------------- |
| 1   | Active engagement     | Craving trigger log                 |
| 2   | Emotional motivation  | "Why are you quitting?" anchor card |
| 3   | Retention math        | Streak freeze (Duolingo-style)      |
| 4   | Passive re-engagement | Home screen widget                  |
| 5   | Clinical / data       | NRT (nicotine replacement) tracker  |
| 6   | Live intervention     | Craving first aid (90s guided)      |
| 7   | Content library       | Coping cards (swipe deck)           |
| 8   | Failure recovery      | Relapse repair (guided restart)     |
| 9   | Intelligence layer    | Predictive cravings (anticipate)    |
| 10  | Viral / share         | "Your year" Wrapped-style recap     |
| 11  | Cognitive reframing   | Success rate (vs day count)         |
| 12  | Onboarding moment     | Day 1 launch moment                 |
| 13  | Sensory / embodied    | "Notice today" taste+smell recovery |

## The 13 ideas (one-liners + the killer detail)

### 1. Craving trigger log

Button "I'm craving" → tag trigger (stress/social/after-meal/boredom) →
pattern chart. _Killer detail:_ the most-evidenced CBT technique for
tobacco cessation; turns the app from a counter into a tool.

### 2. "Why are you quitting?" anchor card

Persistent home-screen card with personal reason + optional photo.
_Killer detail:_ Self-Determination Theory — identified motivation
beats introjected; the card re-surfaces during cravings (#6) and on
the Day 1 moment (#12) so it's always in the right place at the right
time.

### 3. Streak freeze (Duolingo-style)

1 free freeze day per 30-day window. _Killer detail:_ hard reset is
the #1 deletion moment; directly hardens the QuitFund streak math;
Duolingo publicly shared +~5% LTV from this.

### 4. Home screen widget

iOS WidgetKit + Android App Widget: `Day 47 · $312 saved · ❤️ 14% lung
recovery`. _Killer detail:_ widget = "Day 47" seen 50×/day without an
open; data already in state (packaging problem, not data problem);
taps deep-link to the cravings log (#1).

### 5. NRT (nicotine replacement) tracker

Opt-in: track patch/gum/lozenge/vape/nothing alongside cravings.
_Killer detail:_ NRT ~doubles quit success rates (Cochrane 2018);
most apps skip it (differentiator); _depends on the citation modal
fix #26_ — modal becomes the "why this works" link.

### 6. Craving first aid — 90-second guided intervention

Log craving → 90s box breathing (4-4-4-4) → tap-through on "Why"
photo → hold-to-finish → "Logged ✅". _Killer detail:_ the highest-
leverage moment in the app is currently just data-entry; pairs with
#2 anchor and #7 coping cards; free preview of one pattern, full
library behind Pro.

### 7. Coping cards — swipeable strategy deck

4-5 cards per craving, swipe right to save. Saved cards surface next
time same trigger hits. _Killer detail:_ removes decision paralysis
at the moment of need; personalized over time; tiny build.

### 8. Relapse repair — guided restart

On a slip, run 60s "what happened?" flow (when/trigger/what you'd
try/longest streak). _Killer detail:_ the hard reset is the #1
deletion moment; "longest streak" preserves history as a _challenge_;
"what would you try" is forward-looking cognitive reappraisal
(Marlatt & Gordon 1985); saved answers surface as suggestions in #7.

### 9. Predictive cravings

After 2-3 weeks of trigger data: "Last 4 Thursdays you've had a
'stress' craving around 6pm. Try a coping card now?" _Killer detail:_
turns app from tracker → coach (category shift); creates new PostHog
event (`prevented_craving`); quiet by design — _"the app learns when
not to ping" is the moat._

### 10. "Your year" Wrapped-style recap

End-of-year (and per-milestone) animated recap: "1,247 cravings said
no · $1,840 saved · 4.2 days of life back · most-used coping card:
cold water." _Killer detail:_ makes private struggle publicly
shareable = free acquisition; anticipation event re-engages dormant
users; hard to copy because the story is _personal_.

### 11. "Success rate" instead of "day count"

Lead with: "47 cravings, 41 chose differently. **87% success rate.**"
_Killer detail:_ most apps are day counters; this is a success-rate
tracker (category distinction); pairs with #8 — a slip is one data
point, not a reset; BF Skinner variable reinforcement.

### 12. "Day 1" launch moment

When Day 1 starts: confetti, science timeline (20min → heart rate
drops → 12hr → CO normalizes → ...), "Why" anchor surfaces here.
One-time, never recurs. _Killer detail:_ the most-remembered moment
of any quit journey; natural Pro trial trigger when motivation at
peak.

### 13. "Notice today" — sensory micro-celebration

48-72hr in, daily prompt: "Day 4. Your taste buds are healing. Eat
something flavorful and _notice it_." Builds a "firsts" log.
_Killer detail:_ somatic win no other quit app surfaces; _depends
on the citation modal fix #26_ — bug-fix becomes load-bearing
for the science link.

## Build order (the closed loop)

Substrate (must exist first): **#1 trigger log** + **#7 coping cards**

- **#6 first aid**.

Then:

1. #1 trigger log
2. #7 coping cards
3. #6 first aid (closes the moment-of-need loop)
4. #9 predictive (intelligence on top of #1)
5. #8 relapse repair (failure path)
6. #11 success rate (reframe existing day counter using #1 data)
7. #2 why anchor (elevate to persistent)
8. #12 Day 1 moment (uses #2 + #6 + #11 in one screen)
9. #13 "notice today" (sensory content layer)
10. #3 streak freeze (uses #8 to decide when freeze is offered)
11. #4 widget (re-packaging of existing state)
12. #5 NRT (new input; needs citation modal fix)
13. #10 "Your year" (aggregates everything)

**Pivotal blocker:** the citation modal bug #26 is load-bearing for
both #5 and #13. Fixing it unlocks 2 of 13 ideas. It's also currently
the only open "modals cut off" issue (the other one was a false
positive, fixed via PR #28).

## Parking lot (cut from the brainstorm for variety)

iOS Live Activity + Dynamic Island · App Intents / Siri ("Hey Siri,
log a craving") · HealthKit write · Apple Watch complication · Quit
buddy (1:1 accountability, no feed) · Taper mode · Vape-free geofence
("heads up, you're near a bar") · Subscription milestone gift · QR
code milestone share · A11y / VoiceOver audit · Localization ·
Boredom-buster mini-game · Haptic milestone reward · Onboarding exit
recovery · Quit-date snooze · "Time saved" reframe (life-years,
heartbeats) · Craving intensity 1-10 slider · Mood + sleep self-report
with correlation · Power-user stats dashboard · First-7-days
"bootcamp" intensive (overlaps with the notifications branch in
[[audit-fixes-pending]]).

## Cross-references

- `audit-fixes-pending` (project memory) — 3 audit fix branches
  awaiting merge; notifications branch overlaps with several
  notification/heavy-touchpoint ideas
- `modal-cutoff-issues` (project memory) — #26 citation modal bug;
  load-bearing for #5 NRT and #13 "notice today"
- `analytics-architecture` (project memory) — PostHog event taxonomy:
  #5 NRT adds new properties; #9 predictive adds `prevented_craving`;
  #11 success rate needs a new aggregation
- `superwall-status` (project memory) — Pro paywall moments (#6 full
  library, #9 predictive, #12 Day 1 trial trigger) all need Superwall
  to ship first
