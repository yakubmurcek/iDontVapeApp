# Psychology rules for the app's voice and flows

What the 2026-12-02 research run found, cut down to the rules the app follows.
Full reports, sources and evidence levels: `ai-brain/knowledge/reference/research/2026-12-02-quit-psychology-and-app-efficacy/`
(claude.ai synthesis `a-claudeai.md`, app efficacy and user voice `b3-do-apps-work-and-user-voice.md`)
and the per-paper notes in `ai-brain/knowledge/reference/research/quit-identity/{identity,addiction}/`.

## Voice

| Rule                                                                                 | Why                                                                                                                                                              | Evidence                                                                                               |
| ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Speak as a behaviour rule: "I don't vape", "Today, I don't vape."                    | An identity framed as a rule the user keeps choosing. Non-smoker identity predicts staying stopped.                                                              | Cohorts (Meijer 2015, Tombor 2015); correlational                                                      |
| Never "I quit", "I'm trying to quit", "quitting" in the user's mouth                 | "Quit" frames a loss and an attempt that can fail. The owner's call (2026-12-02), consistent with the research.                                                  | Owner decision; "I don't" vs "I can't" rests on one small unreplicated study (Patrick & Hagtvedt 2012) |
| Don't lead with the status claim "I'm not a vaper"                                   | A status can be disproved by one slip (abstinence violation effect). Many young users never called themselves "vapers". People say "vape-free", not "non-vaper". | Reddit/App Store reading (b3), AVE literature; anecdote + theory                                       |
| Tie the identity to concrete gains (breath, money, mornings), not to the label alone | A one-off "declare who you are" exercise did not strengthen quitter identity.                                                                                    | RCT, null (Meijer 2018)                                                                                |
| Never say "clinically proven"                                                        | No stand-alone quit app has beaten minimal support in a Cochrane review. Say "built on techniques tested in research".                                           | Cochrane 2019, apps RR 1.00                                                                            |

## Slips

- A slip is an event, not who they are: "A slip, not a switch. You're still someone who doesn't vape."
- Name what they already did ("12 vape-free days. You know how to do this."): across repeated lapses, a drop in confidence predicted the next lapse; guilt's effect was mixed (Kirchner, Shiffman & Wileyto 2012, EMA, n=203 smokers).
- End with a next step, an if-then plan for the trigger that set it off. Totals never go down, money saved included: they rest for up to a day, then grow again (owner's call, 2026-12-27).
- The slip is still said, softly: "You slipped today. It happens." on Today and Progress, that day and the next.
- Kind, non-shaming tone: supported, cheap, not a cure on its own (Biber & Ellis 2017 review).

## Techniques with the best evidence an app can deliver

- **If-then plans** ("When stress hits, I'll take a walk"): meta-analysis OR 1.70 for quitting smoking (McWilliams 2019, 12 studies). Made before the hard moment, refreshed after slips.
- **Acceptance / urge surfing** ("notice it, let it rise and fall"): iCanQuit ACT app beat a guideline app, 28.2% vs 21.1% at 12 months (Bricker 2020 RCT, cigarettes).
- **Text-style daily contact**: Cochrane RR 1.54 (automated SMS; push notifications not tested); This is Quitting (vaping texts) 24.1% vs 18.6% at 7 months.
- **Medication** may help people stop vaping (varenicline vs placebo, low-certainty evidence: Cochrane 2025): signpost it, never dose it. US: never name cytisinicline (not FDA-approved).

## Timing

Relapse is front-loaded: in a patch trial, 86% of the placebo group still smoking at 6 months had started again in weeks 1-2 (Kenford 1994, cigarettes). Days 1-14 get the most support.

## Applied

- Identity voice and slip copy (this file's Voice and Slips rules).
- "Extra help": free lines and medicine to ask about, by region (`constants/help.ts`).
- Urge surfing: "Ride the urge" in "I'm craving" (`app/(main)/sos.tsx`), basic version.
- If-then plans per trigger (`utils/plans.ts`): made in onboarding for the first three triggers, shown in "I'm craving" when that trigger is picked, refreshed after a slip, editable in Settings. Trigger chips use vapers' own words (drinking, friends who vape, a break or the drive, waking up, hands want something).

## Not yet applied (open)

- Extra support in days 1-14 (Timing above). Proposed 14-day push calendar and build order: research page section 7, https://claude.ai/artifact/F4FmdJnAp3RDDdNyppLQij (awaiting owner OK on wording).
- "Extra help" exists (Settings, "I'm craving"), but after the free hours the hard paywall covers every screen, it included. Freeing the craving, slip and help screens is part of the pricing decision.
- Pricing: 72 free hours end before the hardest week (owner's call, money).
- Superwall paywall headline "Keep your quit going" (dashboard copy, not in this repo).
