/**
 * What happens after the last vape, stage by stage. Every entry has a public
 * source and a verbatim quote from it, checked against the live page on
 * 2026-11-29 (research notes: docs/REMAKE_PLAN.md section 7).
 *
 * Rules for editing this list:
 * - Only claims measured in people who vape, or about nicotine itself
 *   (`applies_to: 'nicotine-general'`). Smoking-only claims (carbon monoxide,
 *   lung cancer risk, the WHO smoking timeline) stay out: a vape burns nothing.
 * - Plain words, no percentages of "healing". `hours` counts from the start of
 *   the current run.
 * - Dropped on purpose: a "less stressed at 3 months" survey line (no time
 *   frame or method in the source) and a lung-inflammation blood marker (one
 *   study of 30 people, a lab marker nobody feels).
 */

export type StageKind = 'body' | 'mind'

export interface TimelineStage {
  id: string
  /** Hours after the last vape when this usually happens. */
  hours: number
  title: string
  body: string
  kind: StageKind
  sourceName: string
  sourceUrl: string
  /** Verbatim from the source. */
  quote: string
  appliesTo: 'vaping-specific' | 'nicotine-general'
  /** Short lock-screen copy when the full title and body are too long for a push. */
  push?: { title: string; body: string }
}

export const TIMELINE: readonly TimelineStage[] = [
  {
    id: 'cravingsComeAndGo',
    hours: 0.5,
    title: 'Cravings come and go',
    body: 'The first urges can show up within about half an hour. For most people a single craving passes in a few minutes, even when it feels strong.',
    kind: 'mind',
    sourceName: "HSE (Ireland's health service): Cravings and withdrawal",
    sourceUrl: 'https://www2.hse.ie/living-well/quit-smoking/get-help-to-quit/cravings-withdrawal/',
    quote: 'Individual cravings usually pass in 3 to 5 minutes.',
    appliesTo: 'nicotine-general',
  },
  {
    id: 'heartKickFades',
    hours: 1,
    title: "Nicotine's heart kick fades",
    body: 'Vaping nicotine briefly raises heart rate and blood pressure. In a lab study of regular vapers, that rise lasted about 30 to 60 minutes after vaping.',
    kind: 'body',
    sourceName: 'Chaumont et al. 2020, Am J Physiol Lung Cell Mol Physiol (randomized trial)',
    sourceUrl: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7052663/',
    quote: 'acute nicotine-vaping increased SBP, DBP, and HR for 40, 30, and 60 min postexposure',
    appliesTo: 'vaping-specific',
  },
  {
    id: 'halfNicotineGone',
    hours: 2,
    title: 'Half the nicotine gone',
    body: 'Your body clears nicotine fast. About half of it is gone from your blood roughly two hours after your last puff.',
    kind: 'body',
    sourceName: 'Benowitz 2009, Pharmacology of nicotine (NIH PMC)',
    sourceUrl: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC2946180/',
    quote: 'The half-life of nicotine averages ~2 h',
    appliesTo: 'nicotine-general',
  },
  {
    id: 'earlyWithdrawal',
    hours: 3,
    title: 'Withdrawal may begin',
    body: 'Research on people who vape shows early withdrawal, like stronger urges and restlessness, can start within two to three hours. It is a sign your body is adjusting.',
    kind: 'mind',
    sourceName: 'Felicione et al. 2022, Nicotine & Tobacco Research',
    sourceUrl: 'https://pubmed.ncbi.nlm.nih.gov/34893880/',
    quote:
      'Never-smoking ECIG users experienced aversive withdrawal symptoms within 2-3 h of abstinence.',
    appliesTo: 'vaping-specific',
  },
  {
    id: 'withdrawalPeak',
    hours: 48,
    title: 'Withdrawal usually peaks',
    body: 'In a study of daily vapers who stopped, withdrawal was strongest on days one and two, then slowly eased. For many people who vape it is somewhat milder than quitting cigarettes.',
    kind: 'mind',
    sourceName: 'Hughes et al. 2020, Nicotine & Tobacco Research (pre-post clinical trial)',
    sourceUrl: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7171279/',
    quote: 'peaked on days 1 or 2',
    appliesTo: 'vaping-specific',
  },
  {
    id: 'cotinineClearing',
    hours: 72,
    title: 'Nicotine by-products clearing',
    body: 'Cotinine, what nicotine breaks down into, halves about every 16 to 20 hours, so for most people it is mostly gone within a few days. Heavy users can stay above normal levels for up to a week.',
    kind: 'body',
    sourceName: 'Benowitz 2009, Pharmacology of nicotine (NIH PMC); Harvard Health',
    sourceUrl: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC2946180/',
    quote: 'the half-life of cotinine averages ~16 h',
    appliesTo: 'nicotine-general',
  },
  {
    id: 'restingHeartRate',
    hours: 144,
    title: 'Resting heart rate dips',
    body: 'Daily vapers who stopped for six days had a lower resting heart rate, about 6 to 7 beats per minute on average. Some people also gain a little weight at this stage.',
    kind: 'body',
    sourceName: 'Hughes et al. 2020, Nicotine & Tobacco Research (pre-post clinical trial)',
    sourceUrl: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7171279/',
    quote: 'Weight increased and heart rate decreased with abstinence.',
    appliesTo: 'vaping-specific',
    push: { title: 'Your heart, day 6', body: 'Resting heart rate often starts to ease.' },
  },
  {
    id: 'sleepSettles',
    hours: 504,
    title: 'Sleep usually settles',
    body: 'Trouble sleeping is a common part of nicotine withdrawal. For most people it eases after two to three weeks.',
    kind: 'mind',
    sourceName: "HSE (Ireland's health service): Cravings and withdrawal",
    sourceUrl: 'https://www2.hse.ie/living-well/quit-smoking/get-help-to-quit/cravings-withdrawal/',
    quote: 'Sleep problems after you quit usually stop after 2 to 3 weeks.',
    appliesTo: 'nicotine-general',
  },
  {
    id: 'moodSteadies',
    hours: 672,
    title: 'Mood usually steadies',
    body: 'Irritability, low mood and anxiety from withdrawal usually get better within about four weeks for most people.',
    kind: 'mind',
    sourceName: "HSE (Ireland's health service): Cravings and withdrawal",
    sourceUrl: 'https://www2.hse.ie/living-well/quit-smoking/get-help-to-quit/cravings-withdrawal/',
    quote: 'Low mood, irritability and anxiety usually get better within about 4 weeks.',
    appliesTo: 'nicotine-general',
  },
  {
    id: 'cravingsFewer',
    hours: 1008,
    title: 'Cravings get rarer',
    body: 'For most people, cravings become weaker and less frequent around four to six weeks after quitting nicotine.',
    kind: 'mind',
    sourceName: "HSE (Ireland's health service): Cravings and withdrawal",
    sourceUrl: 'https://www2.hse.ie/living-well/quit-smoking/get-help-to-quit/cravings-withdrawal/',
    quote: 'They usually improve 4 to 6 weeks after you stop smoking.',
    appliesTo: 'nicotine-general',
  },
  {
    id: 'receptorsRebalance',
    hours: 2016,
    title: 'Nicotine receptors rebalance',
    body: 'Nicotine makes the brain grow extra nicotine receptors. In a brain-scan study, their levels were back to those of non-users by 6 to 12 weeks after quitting.',
    kind: 'body',
    sourceName: 'Cosgrove et al. 2009, Archives of General Psychiatry (NIH PMC)',
    sourceUrl: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC2796827/',
    quote: 'normalizes to nonsmoker levels by 6-12 weeks of abstinence',
    appliesTo: 'nicotine-general',
  },
  {
    id: 'cravingsRare',
    hours: 8760,
    title: 'Cravings rare, not gone',
    body: 'Months or even years later, an occasional mild craving can still show up. That is normal and does not mean you are back at the start.',
    kind: 'mind',
    sourceName: 'National Cancer Institute: Handling nicotine withdrawal and triggers',
    sourceUrl:
      'https://www.cancer.gov/about-cancer/causes-prevention/risk/tobacco/withdrawal-fact-sheet',
    quote: 'you may have occasional mild cravings months or years after you quit',
    appliesTo: 'nicotine-general',
  },
]

/** The latest stage already reached, if any. */
export function currentStage(runHours: number): TimelineStage | undefined {
  let found: TimelineStage | undefined
  for (const stage of TIMELINE) if (stage.hours <= runHours) found = stage
  return found
}

/** The next stage still ahead, if any. */
export function nextStage(runHours: number): TimelineStage | undefined {
  return TIMELINE.find((stage) => stage.hours > runHours)
}

/** "30 min", "3 hours", "2 days", "3 weeks", "1 year". Rounded before the unit is picked: never "60 min" or "1 hours". */
export function formatStageTime(hours: number): string {
  const minutes = Math.max(1, Math.round(hours * 60))
  if (minutes < 60) return `${minutes} min`
  const wholeHours = Math.round(hours)
  if (wholeHours < 48) return wholeHours === 1 ? '1 hour' : `${wholeHours} hours`
  const days = Math.round(hours / 24)
  if (days < 14) return `${days} days`
  if (days < 300) return `${Math.round(days / 7)} weeks`
  const years = Math.round(days / 365)
  return years === 1 ? '1 year' : `${years} years`
}

/** The line over a stage. Only the latest one reached is "now"; older ones say when they came. */
export function stageLabel(stage: TimelineStage, runHours: number): string {
  if (stage.hours > runHours) return `Coming up at ${formatStageTime(stage.hours)}`
  if (currentStage(runHours)?.id !== stage.id) return `Reached at ${formatStageTime(stage.hours)}`
  return stage.kind === 'body' ? 'Now in your body' : 'Now in your head'
}
