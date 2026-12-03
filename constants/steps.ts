/**
 * Today's step: one short coping skill a day for the first 7 days, shown on
 * the Today card after the user commits (docs/PLAYBOOK_APPLIED.md §2, F12).
 *
 * Rules for editing this list (same as constants/timeline.ts):
 * - Coping skills only. No claims about withdrawal timing, craving length or
 *   health effects: those live in the timeline, with their own sources.
 * - Plain words, written in our own voice. Every step names its source and
 *   carries a verbatim quote from it, checked against the live page on the
 *   date in `checkedOn`. A step without a checked source is dropped.
 * - `short` is the same step as one action of at most 8 words: it goes into
 *   the risk-window push, so it must make sense in the moment of a craving.
 * - Days 8-21 come later (PLAYBOOK_APPLIED §6, "Later").
 */

export interface DailyStep {
  /** 1-based day since the user started with the app. */
  day: number
  id: string
  title: string
  body: string
  /** At most 8 words; used in pushes. */
  short: string
  sourceName: string
  sourceUrl: string
  /** Verbatim from the source (curly quotes and dashes as on the page). */
  quote: string
  /** When the quote was checked on the live page (YYYY-MM-DD). */
  checkedOn: string
}

const SMOKEFREE_FIRST_DAY = {
  sourceName:
    'Smokefree.gov (US National Cancer Institute): Managing your first day without vaping',
  sourceUrl: 'https://smokefree.gov/quit-vaping-resources/manage-your-first-day-without-vaping',
}
const SMOKEFREE_CRAVINGS = {
  sourceName: 'Smokefree.gov (US National Cancer Institute): Dealing with vape cravings',
  sourceUrl: 'https://smokefree.gov/quit-vaping-resources/dealing-with-vape-cravings',
}
const SMOKEFREE_TRIGGERS = {
  sourceName: 'Smokefree.gov (US National Cancer Institute): Know your vaping triggers',
  sourceUrl: 'https://smokefree.gov/quit-vaping-resources/know-your-vaping-triggers',
}

export const STEPS: readonly DailyStep[] = [
  {
    day: 1,
    id: 'oneAtATime',
    title: 'One craving at a time',
    body: "Today has one job: don't vape. Don't think about forever. Take it one hour, or one craving, at a time. If one hits, tap I'm craving.",
    short: 'Just try to get through this one craving.',
    ...SMOKEFREE_FIRST_DAY,
    quote: 'It might help to take it one hour or craving at a time.',
    checkedOn: '2026-12-01',
  },
  {
    day: 2,
    id: 'busyHands',
    title: 'Busy hands, busy mouth',
    body: 'Pick something for your hands and mouth for the moments you used to vape: sugar-free gum, something crunchy, a pen to doodle with, a game on your phone.',
    short: 'Chew gum or grab something crunchy.',
    ...SMOKEFREE_TRIGGERS,
    quote:
      'Try chewing sugar-free gum, eating crunchy snacks like sunflower seeds or carrots, doodling, or playing a game on your phone.',
    checkedOn: '2026-12-01',
  },
  {
    day: 3,
    id: 'getMoving',
    title: 'Get moving',
    body: 'When a craving hits, move. A quick walk, or up and down the stairs a few times. It does not have to be a workout.',
    short: 'Take a quick walk or do the stairs.',
    ...SMOKEFREE_CRAVINGS,
    quote: 'Take a quick walk or go up and down the stairs a few times.',
    checkedOn: '2026-12-01',
  },
  {
    day: 4,
    id: 'slowBreaths',
    title: 'Ten slow breaths',
    body: 'Breathe in slowly through your nose and out slowly through your mouth. Count ten of them and let the craving pass.',
    short: 'Slow breath in, slow breath out. Ten times.',
    ...SMOKEFREE_CRAVINGS,
    quote:
      'Breathe in slowly through your nose and breathe out slowly through your mouth. Repeat this 10 times to help you relax until the craving passes.',
    checkedOn: '2026-12-01',
  },
  {
    day: 5,
    id: 'yourLine',
    title: 'Have your line ready',
    body: 'Someone will offer you one. Decide now what you will say, and keep it short: "No thanks, I don\'t vape." Say it out loud once, so it comes easily.',
    short: 'Offered a vape? "No thanks, I don\'t vape."',
    ...SMOKEFREE_TRIGGERS,
    quote:
      'Practice how you’ll respond if somebody offers you a vape. Keep it simple and direct – “No, thanks. I quit.”',
    checkedOn: '2026-12-01',
  },
  {
    day: 6,
    id: 'switchItUp',
    title: 'Switch it up',
    body: 'When a craving hits, stop what you are doing and do something different. Another room, another task, another route home.',
    short: 'Stop and do something different.',
    ...SMOKEFREE_CRAVINGS,
    quote: "When a craving hits, stop what you're doing and do something different.",
    checkedOn: '2026-12-01',
  },
  {
    day: 7,
    id: 'tellSomeone',
    title: 'Tell someone',
    body: "Text or talk to someone who is on your side. Tell them you don't vape anymore, and one way they can help, like checking in on you tonight.",
    short: "Text someone who's on your side.",
    ...SMOKEFREE_CRAVINGS,
    quote: 'Text or talk with the supportive people in your life.',
    checkedOn: '2026-12-01',
  },
]

/** The step for a 1-based day, or undefined past the written days. */
export function stepForDay(day: number): DailyStep | undefined {
  return STEPS.find((s) => s.day === day)
}

/**
 * A short in-the-moment action for a push on the given day. Past the written
 * days it rotates through them: a tip in a push may repeat, the Today card's
 * "today's step" does not.
 */
export function shortTipForDay(day: number): string {
  const i = (((Math.max(1, Math.floor(day)) - 1) % STEPS.length) + STEPS.length) % STEPS.length
  return STEPS[i].short
}
