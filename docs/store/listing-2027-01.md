# App Store listing for the January 2027 resubmission

Status: draft, 2026-12-26. Nothing here has been entered in App Store Connect or sent to Apple.
Checked against `origin/release/1.0-resubmit` at `5e287ed`. If the final build comes from another branch,
re-read the "Every claim and where it lives" table before pasting.

It would replace the App Store part of `listing-and-paywall-2026-11.md`. The paywall copy there is not covered here.

## Do these before pasting

1. **Jakub picks the name.** The pick below adds ": Quit Vaping" to the store name. On 2026-06-26 he chose
   "I Don't Vape" alone, so this is his call.
2. **One line on the paywall is not true for long.** It says "A new craving tactic every day", but the app has seven
   daily steps (days 1-7, `constants/steps.ts`), and the paywall appears after day 3. Apple's rule 2.3.1 is about
   exactly this. Suggested: "A plan for what pulls you back". The line above it, "Ride out any craving in 15 minutes",
   reads as a promise. Suggested: "A 15 minute plan for cravings". Both are copy he approved, so he decides.
3. **The app promises an order it doesn't show.** Setup says of your reason "When a craving hits, this is the first
   thing you'll see", but the craving screen shows breathing first and the reason under it. The listing below says it
   the way the screen works.
4. **Publish the privacy page.** The live page is dated November 29 and still names Superwall, which the app no longer
   uses. The release branch has the December 23 version.
5. **Age rating.** The policy says "rated 12+". Apple's ratings are now 4+, 9+, 13+, 16+ and 18+. "Frequent alcohol,
   tobacco, or drug use or references" gives 18+, infrequent gives 13+ [A7]. Of the 11 apps read below, 9 are 18+ and
   2 are 13+. Answer the questions honestly and fix that line in the policy.

## Name and subtitle

### Option 1, my pick

Name (25/30):

```text
I Don't Vape: Quit Vaping
```

Subtitle (28/30):

```text
Get through the next craving
```

Why:

- Another app called "I Dont Vape" is first in both the US and the UK when you search "i don't vape". People who come
  from TikTok will search exactly that. The extra words say what this one is and help tell the two apart.
- Apple matches search on name, subtitle, keywords and primary category [A3]. "Quit vaping" is the main search, and
  4 of the first 8 results for it, in each country, have those words in their name.
- The subtitle says what the app is for. Most of the vaping apps listed below use theirs for tracking puffs or
  for "#1" and "Best". None of the subtitles seen on 2026-12-26 used this line.

### Option 2, name unchanged

Name (12/30):

```text
I Don't Vape
```

Subtitle (30/30):

```text
Quit vaping, help for cravings
```

Pick this if the shorter name matters more. The cost: next to the other app only an apostrophe separates the names.

### The name risk, in both options

Apple's rule 4.1(c) says you can't use another developer's product name in your app's name, and 4.1(a) warns against
minor changes to another app's name [A1]. The other app is small (2 US ratings, last update 2026-03-19), and App Store
Connect accepted our name, but no reviewer has ruled on it. Option 1 lowers the confusion. It does not remove the risk.
"Quit Vaping" alone is also the exact name of another app. Many apps use it as a plain description, as we do here.

## Keywords

Works with both options (99/100 bytes):

```text
stop,nicotine,tracker,counter,withdrawal,addiction,ecig,streak,money,saved,urge,habit,timer,relapse
```

No word repeats the name or subtitle of option 1 or 2. No brand names. Left out on purpose:

| Word | Why not |
| --- | --- |
| `free` | The app locks after 3 days. It would only be there to catch "free app" searches. The cost is weaker matching for "vape free". |
| `smoking`, `smoke` | The app has nothing for cigarettes. |
| `puff` | It doesn't count puffs. |
| `pod`, `disposable` | Nothing in the app is about a device type. |
| `lung`, `detox`, `heal` | They hint at a health result the app can't show. |
| Vape and pouch brands, other apps' names | Apple bans them [A2, A3]. The older marketing brief listed two. |

Search volume for these words is not known. Apple's popularity scores need an Apple Ads login.

## Promotional text

Pick, true all year (152/170):

```text
When a craving hits, tap once and get a plan for the next 15 minutes. Free for 3 days, no card needed. After that it's a monthly or yearly subscription.
```

For January 1-31 (161/170). It can be swapped any time without a new review [A4]:

```text
Quitting vaping this January? Start with the next craving. Tap once for a 15 minute plan. Free for 3 days, no card needed, then a monthly or yearly subscription.
```

## Description

2,128/4,000 characters.

```text
When a craving hits, tap one button and get a plan for the next 15 minutes. That's what I Don't Vape is built around.

I'm Jakub. I used to vape, and the quit apps I tried felt generic, so I made the one I wanted.

WHEN A CRAVING HITS
A cloud breathes with you while 15 minutes count down. Under it is your own reason for quitting and things to try, like cold water or a walk. Tell it what helped and next time that's at the top.

A single craving usually passes in 3 to 5 minutes (the source is linked in the app). The countdown is longer to give you room.

IF YOU SLIP
Log it. Your current run starts again, but your earlier vape-free days still count, and so does the money you didn't spend on them.

AFTER THE FIRST WEEK
The daily tips end after day 7. This is what you keep using:
- The craving button, with what worked for you last time
- Your own plans for stress, drinking or friends who vape
- A chart that shows if your cravings are getting fewer
- What usually comes next, up to one year, with a source for every stage
- The money you didn't spend, and a goal to save toward

IS IT FOR ME?
It's made for people who want to stop vaping. It doesn't track cigarettes or nicotine pouches, count puffs or cut you down slowly.

WHAT IT COSTS
Free for the first 3 days, no card needed. Then it's $7.99 a month or $49.99 a year in the US (other countries see their own price in the app). Without a subscription the whole app locks after the 3 days, including the craving button. Nothing is charged unless you subscribe yourself.

Subscriptions renew automatically until you cancel in your Apple account settings. The free days count once per iPhone.

YOUR DATA
There's no account, and what you write stays on your phone; the app only sends anonymous usage and crash data, like that a slip was logged, and you can turn that off in Settings.

This is general wellness information, not medical advice. Talk to a doctor or pharmacist before you make decisions about your health or medicine.

Terms of Use: https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
Privacy Policy: https://idontvape.jakubmurcek.com/privacy
```

**About the price in it.** Apple's product page advice is to "avoid including specific prices in your app description"
[A2]. That is advice: rule 2.3.7 bans prices in names, subtitles, screenshots and previews and does not list the
description [A1]. It is in here because a reader left at the lock when no price was near it. A wrong price would break
rule 2.3.1, so compare both numbers with App Store Connect before pasting (last read there 2026-12-04) and change the
text whenever the price changes. To follow Apple's advice instead, use this sentence: "Then it's a monthly or yearly
subscription. Both prices are in Settings under See plans during the free days."

## What's new

**Skip this for 1.0.** Apple says the field "isn't available for the first version of the app" [A4], and 1.0 was never
released. If the form asks for it anyway, paste this (186/4,000):

```text
The first public version. A 15 minute plan for cravings, a clock for your vape-free time, the money you didn't spend, and a timeline of what usually happens after you stop, with sources.
```

For later updates, write what changed in that update. Rule 2.3.12 allows a generic line only for small fixes [A1].

## Screenshots

Six, in this order. The first one to three show in search results [A2], so those carry the message. No prices, awards,
reviews or user numbers in the pictures [A1]. Every one shows the app in use.

| # | Caption | Screen | Why it is here |
| --- | --- | --- | --- |
| 1 | A 15 minute plan for cravings | "I'm craving" with the breathing cloud and the countdown | The reason to have the app |
| 2 | Days since your last vape, money not spent | Today, with the day count and the amount not spent | What people expect from a quit app |
| 3 | A slip doesn't erase your days | The slip screen, "Stays" next to "Restarts" | 19 of 43 people who wrote after a slip showed shame or self-blame |
| 4 | When withdrawal usually peaks, and the study behind it | The "Withdrawal usually peaks" stage opened, source visible | Shows that nothing is made up |
| 5 | Decide now what you'll do instead | The plans, for example "When stress hits, I'll take a walk" | 69 of 145 posters aged 18-24 asked how to do it |
| 6 | See if cravings are getting fewer | The 14 day cravings chart | Something to look at in week two |

- Take them from the build that goes to Apple. The new look is on a different branch, so old pictures could be wrong.
- Use sample data that fits together, for example day 12 and money that matches the weekly amount. Caption 3 needs a
  total above zero. Caption 6 needs two weeks of check-ins.
- Size: 1320 x 2868, 1290 x 2796 or 1260 x 2736 for the large iPhone. JPG or PNG, no transparency, up to 10 [A6].
  1284 x 2778 also works if there is no large set. Apple's page names the medium iPhone as required but accepts scaled
  large ones. The app is iPhone only, so an iPad set should not be needed. The upload form has the last word.

The counts come from ai-brain `vaper-mindset` (2026-12-23) and `vaper-personas` (2026-12-22). They are people posting in
one English quitting forum, not all vapers.

## Notes for Apple's reviewer

2,445/4,000 bytes.

```text
I Don't Vape helps people stop vaping. There is no account or login. It does not sell or promote any tobacco or vape product.

CHANGES SINCE THE REJECTION OF FEBRUARY 10, 2026 (GUIDELINE 3.1.2)
The app has been rebuilt and the subscription screen is new. For each plan it shows the length (Monthly or Yearly) and the full price from StoreKit. The billed amount and the renewal terms are next to the purchase button. Restore, Terms (Apple's standard EULA) and Privacy are on the same screen. The same two links are in the app description.

HOW TO SEE THE SUBSCRIPTION SCREEN WITHOUT WAITING
1. Open the app, tap Start and answer the short setup questions (some can be skipped).
2. On the home screen tap the gear icon at the top right.
3. Scroll to Subscription and tap See plans.
The products are subscription_monthly_1 and subscription_annual_1.

HOW THE FREE DAYS WORK
Every feature is free for 72 hours after setup. This is not an App Store introductory offer: no payment method is asked for and nothing is charged automatically. The first screen says the app is free for 3 days and shows the price after that. After 72 hours the same subscription screen appears and the app stays locked until the user subscribes or restores. Closing it returns to the locked home screen, where See plans opens it again. The start time is kept in the Keychain so reinstalling does not restart the free days.

WHAT TO TRY
- I'm craving (home screen): paced breathing, a 15 minute countdown, the user's own reason and coping ideas.
- I slipped (bottom of the home screen): the current run restarts, earlier vape-free days still count.
- Progress (chart icon): cravings chart, money, savings goal, and a timeline. Tap a stage to see its text and source.
- Settings > Extra help: outside support and medicine to ask a professional about, with sources. The list depends on the device region (US, UK, other).

HEALTH INFORMATION
The app measures nothing and does not diagnose or treat. The timeline gives typical times from published studies and health services, each with a link. The text says they are not promises. Settings says the app is not medical advice and to talk to a doctor about worrying symptoms.

NOTIFICATIONS AND DATA
Reminders are optional and scheduled on the device. Reasons, notes and answers stay on the device. Anonymous analytics (PostHog) and crash reports (Sentry) are opt-in in the EEA and UK and can be turned off in Settings elsewhere.
```

Check on the iPhone before sending: walk the three steps to "See plans" once in the final build. This text follows the
code and was not tried on a phone. The reviewer in February used an iPad, so look at that screen on an iPad size too.

## What changes from the current draft

| Field | Now (2026-11 draft) | New | Why |
| --- | --- | --- | --- |
| Name | I Don't Vape | I Don't Vape: Quit Vaping | A same-name app is first for this search |
| Subtitle | Quit vaping, beat cravings | Get through the next craving | A US app already uses "Quit vaping & beat cravings", another "Stop Nicotine. Beat Cravings." |
| Keywords | 4 words already in name or subtitle, plus `free`, `smoke`, `pod` | No repeats, only things the app does | Repeats waste space [A3], the rest was not accurate |
| Promo text | "First 3 days free." | Also says it is a subscription after that | People are angriest about price: 70 of 145 low reviews of vape apps, without Puff Count |
| First line | "Quitting vaping is mostly about getting through the next craving." | What you tap and what you get | Apple: the first sentence is the one people read without tapping more [A2] |
| Craving screen | "You see your own reason for quitting first" | Breathing first, reason under it | The old line is wrong for this build |
| Slips | "your total vape-free days and money saved stay" | "earlier vape-free days still count" | A slip takes that day off the total |
| Price | "asks you to subscribe" | US price, then "the whole app locks", including the craving button | The old line hid the part people would be angry about |
| Data | "Your data stays on this phone (deleting the app deletes it)" | Says what stays and what is sent | Anonymous events are sent, and one Keychain date stays after deleting |
| Who made it | Nothing | Two lines from Jakub, both already in the app or confirmed by him | Reviews with a friendly maker tone averaged 4.84 stars (32 reviews; a link, not a cause) |
| Who it's for | Nothing | Only vaping: no cigarettes, pouches, puff counting or cutting down | Most rivals do that, so people would expect it |

## Every claim and where it lives

Paths are in the release branch.

| Claim | Source |
| --- | --- |
| 15 minutes, breathing, reason under it, what helped goes to the top | `app/(main)/sos.tsx`, `components/sos/Breather.tsx` |
| 3 to 5 minutes, source linked in the app | `constants/timeline.ts`, first stage (HSE, Ireland); shown in `app/(main)/sos.tsx` |
| Plans per trigger | `app/onboarding/triggers.tsx`, `utils/plans.ts` |
| Slip keeps earlier days and their money | `app/(main)/slip.tsx`, `utils/quit.ts` |
| Up to one year, a source on every stage | `constants/timeline.ts`, `app/(main)/progress.tsx` |
| Cravings chart, savings goal | `app/(main)/checkin.tsx`, `app/(main)/progress.tsx` |
| Tips end after day 7 | `constants/steps.ts` |
| 72 hours, once per iPhone, whole app locks | `utils/quit.ts`, `utils/freeWindowAnchor.ts`, `utils/paywallGate.ts` |
| No cigarettes, pouches, puff count or cutting down | No such screen or setting in `app/`; setup asks only about vaping |
| $7.99 and $49.99 in the US | App Store Connect, read 2026-12-04 (ai-brain `round3-for-idontvape.md`). The app itself reads prices from Apple |
| See plans in the free days (fallback sentence, reviewer notes) | `app/(main)/settings.tsx`, `app/(main)/plans.tsx` |
| What is stored and sent | `PRIVACY_POLICY.md`, `utils/analyticsBootstrap.ts`, `utils/consent.ts` |
| Jakub stopped vaping, other apps felt generic | Confirmed by him 2026-12-24 (ai-brain `quit-vaping-timing/strategy.md`), `app/onboarding/welcome.tsx` |

Refused, because they are not true, not provable or not allowed:

- "See yourself heal", Bio-Twin, lung or healing percentages. That feature is gone.
- "Proven", "clinically backed", "doctor approved", success rates, how many people quit with it.
- "Best", "#1", user counts, quotes or star ratings. The app has no users yet.
- "Free app", "free trial" (it is not Apple's trial), "100% private", "nothing leaves your phone".
- "New tactic every day", "get through every craving", "quit in 30 days".
- Countdown offers or "only this week".
- The chest pain story from the welcome screen. It is his to tell in the app or a video. In a store listing it reads as a
  health claim about vaping that nobody can check.

## The App Store on 2026-12-26

Read 00:22-00:35 UTC from public pages, no login. Ratings are per country. All of these download free; prices are
in-app purchases as Apple's page lists them. Apple shows at most ten and often not the period.

| App | Subtitle | US rating (count) | UK rating (count) | Prices US | Prices UK | Age |
| --- | --- | --- | --- | --- | --- | --- |
| [I Dont Vape](https://apps.apple.com/us/app/id6756881057) (the same-name app) | Track and Quit Vaping/Nicotine | 5.0 (2) | none | week $7.99, month $17.99, year $92.99 | £7.99, £17.99, £99.99 | 13+ |
| [Quit Vaping](https://apps.apple.com/us/app/id1479615245) | #1 App to Quit Vaping/E-Cigs | 4.9 (11,714) | 4.8 (1,514) | month $19.99, 6 months $64.99, year $99.99 | £19.99, £63.99, £97.99 | 18+ |
| [Escape the Vape - Quit Vaping](https://apps.apple.com/us/app/id1482436533) | Stop Vaping, Free Tracker | 4.9 (1,985) | 4.8 (293) | month $6.99, year $19.99, lifetime $24.99-49.99 | £6.99, £19.99, £24.99-59.99 | 13+ |
| [Puff Count: Quit Vaping Now](https://apps.apple.com/us/app/id1488580640) | Track Puffs and Quit Vaping | 4.3 (2,690) | 4.4 (1,194) | $3.99-9.99, 3 months $39.99, year $59.99-89.99 | £3.99-59.99, period not shown | 18+ |
| [Exhale - Quit Vaping Now](https://apps.apple.com/us/app/id6756926563) | Best App to Quit Vaping/E-Cigs | 4.6 (343) | 4.4 (167) | week $4.99, month $9.99-12.99, year $24.99-49.99 | the same in £ | 18+ |
| [VapeFree: Quit Gently!](https://apps.apple.com/us/app/id6736518149) | Track Puffs and Quit Vaping | 4.5 (294) | 4.3 (42) | $9.99-39.99, period not shown | £7.49-29.99 | 18+ |
| [Smoke Free](https://apps.apple.com/us/app/id577767592) | We can help you stop for good (US), Quit smoking your way (UK) | 4.8 (57,302) | 4.7 (26,597) | $0.99-209.99 | not read | 18+ |
| [I Am Sober](https://apps.apple.com/us/app/id672904239) | Sobriety tracker for recovery | 4.9 (194,342) | 4.8 (31,674) | month $9.99, year $29.99-39.99 | not read | 18+ |
| [QuitPuff: Vape Tracker](https://apps.apple.com/us/app/id6749516483) | Daily puff counter & quit vape | 1.0 (1) | 5.0 (2) | month $0.99, year $9.99 | not read | 18+ |
| [Quit Nicotine: NicClear](https://apps.apple.com/gb/app/id6738918845) | Stop snus, vaping, smoking (UK) | 4.3 (28) | 4.8 (32) | not read | week £2.99, month £9.99, lifetime £6.99-11.99 | 18+ |
| [NHS Quit Smoking](https://apps.apple.com/gb/app/id687298065) | Smokefree | not read | 4.6 (9,679) | not read | no purchases listed | 18+ |

Our prices were $7.99 a month and $49.99 a year in the US, and £7.99 and £49.99 in the UK, when last read from App Store
Connect on 2026-12-04. The iPhone test on 2026-12-22 showed 199 Kč and 1 290 Kč.

### Who comes first

Order on Apple's public website search (`https://apps.apple.com/us/iphone/search?term=quit%20vaping`, same with `/gb/`),
one look, not logged in. The App Store app on a phone can show a different order and adds ads.

| Search | US, first five | UK, first five |
| --- | --- | --- |
| i don't vape | I Dont Vape, Exhale, Quit Vaping, Crush The Crave, PuffDown | I Dont Vape, I Don't Smoke, Instagram, Puffin, Vape Quittr |
| quit vaping | Quit Vaping, I Am Sober, Escape the Vape, VapeFree, Exhale | Quit Vaping, Escape the Vape, NHS Quit Smoking, Smoke Free, Exhale |
| stop vaping | Quit Vaping, VapeFree, Escape the Vape, Smoke Free, UnVape | Quit Vaping, Escape the Vape, Smoke Free, NHS Quit Smoking, VapeFree |
| quit nicotine | I Am Sober, Pouched, Quit Vaping, Days Since, Smoke Free | NicClear, NHS Quit Smoking, Quit Snus, Smoke Free, I Am Sober |
| vape tracker | Quit Vaping, Puff Count, QuitPuff, Quit Vaping Slowly, ByePuff | Puff Count, QuitPuff, I Am Sober, Quit Vaping, ByePuff |

Apple's iTunes Search API (`https://itunes.apple.com/search?term=...&country=us&entity=software&limit=10`, ten requests)
also returned the same-name app first for "i don't vape" in both countries. **The API's order is not the App Store
rank.** It was used for ratings and dates.

## Apple's rules used here

All read 2026-12-26.

- **A1** [App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/): 1.4.1, 1.4.3, 2.3.1-2.3.12,
  3.1.2, 4.1. Name up to 30 characters. No prices in names, subtitles, screenshots or previews. No unverifiable claims
  in subtitles. New features described specifically in the review notes.
- **A2** [Product page](https://developer.apple.com/app-store/product-page/): name 30, subtitle 30, promotional text 170,
  up to 10 screenshots, no specific prices in the description, no competing app names in keywords.
- **A3** [Search](https://developer.apple.com/app-store/search/): keywords 100 characters, commas without spaces, no
  repeats of name, subtitle or category, no plurals of a word already there. Promotional text does not affect ranking.
- **A4** [Version fields](https://developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information):
  description 4,000 characters, keywords 100 bytes and each longer than two characters, promotional text 170, what's new
  4,000 and not for a first version, review notes 4,000 bytes.
- **A5** [Subscriptions](https://developer.apple.com/app-store/subscriptions/): Terms and Privacy links in the app and in
  the metadata, the billed amount as the most prominent price.
- **A6** [Screenshot sizes](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/).
- **A7** [Age ratings](https://developer.apple.com/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions/).

## Cold read 2026-12-26

A stranger's read of the first version, one reader, so a hint and not proof. They preferred option 1's subtitle and
liked caption 3 best. They would have left at "the whole app locks" because no price was near it. Changed after it: the
price sits next to the lock, the description is shorter and says what is left to use after day 7, captions 2 and 4 are
specific, the data part is one sentence, and it says it's only for vaping.

**Open question for Jakub: should "I'm craving" stay free after the 3 days?** Today it locks with everything else, as he
decided on 2026-12-04. Locking the one button people need in a bad moment is what put this reader off. Keeping it free
could cost subscriptions. There is no data either way yet. If he changes it, the app changes first, then this text.

## Not checked

- What is in App Store Connect right now. "Now" in the table above is the repo draft. The name, subtitle and keywords
  matched it on 2026-12-04.
- The exact text of the February rejection. Apple shows it only after login. Our notes say guideline 3.1.2.
- The app on a phone or in screenshots. Claims were read in the code.
- How many people search each word, and how the real App Store app orders results.
- Whether Option 1 brings more downloads. There is no data yet.
- A second cold read of the revised texts.
