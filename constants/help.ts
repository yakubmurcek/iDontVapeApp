/**
 * "Extra help": free services and medicine to ask about, by region
 * (docs/psychology.md: in vaping trials medication may help, low-certainty
 * evidence; text programmes helped young people who vape).
 *
 * Rules for editing this list (same as constants/steps.ts):
 * - Every item names its source and carries a verbatim quote from it,
 *   checked against the live page on the date in `checkedOn`.
 * - Point people to a person (doctor, pharmacist, coach). Never a dose,
 *   never "proven", never a medicine that is not licensed in that region:
 *   cytisinicline is licensed in the UK but not in the US (the FDA declined
 *   it on 2026-06-22; resubmission planned for late 2026).
 * - Phone numbers and text keywords change: re-check them before a release
 *   that is more than a few months after `checkedOn`.
 */
import { getDeviceRegionCode } from '@/utils/region'

export type HelpRegion = 'US' | 'UK' | 'other'

export interface HelpSource {
  id: string
  sourceName: string
  sourceUrl: string
  /** Verbatim from the source. */
  quote: string
  /** More verbatim lines from the same page, for claims the main quote does not cover. */
  alsoQuotes?: readonly string[]
  /** When the quotes were checked on the live page (YYYY-MM-DD). */
  checkedOn: string
}

export interface HelpAction {
  /** Button text. */
  label: string
  /** tel: or sms: */
  url: string
}

export interface HelpItem extends HelpSource {
  title: string
  body: string
  /** tel: or sms: only; at most three per item. */
  actions?: readonly HelpAction[]
}

const CDC_QUITLINE = {
  sourceName: 'CDC: Five reasons why calling a quitline can be key to your success',
  sourceUrl: 'https://www.cdc.gov/tobacco/campaign/tips/quit-smoking/quitline/index.html',
}
const TRUTH_DITCHVAPE = {
  sourceName: 'Truth Initiative: Quitting e-cigarettes',
  sourceUrl:
    'https://truthinitiative.org/research-resources/quitting-smoking-vaping/quitting-e-cigarettes',
}
const COCHRANE_VAPING = {
  sourceName: 'Cochrane review: Interventions for quitting vaping (2025)',
  sourceUrl:
    'https://www.cochrane.org/evidence/CD016058_what-are-effects-treatments-help-people-stop-vaping-nicotine',
}
const NHS_SERVICES = {
  sourceName: 'NHS: NHS stop smoking services help you quit',
  sourceUrl: 'https://www.nhs.uk/live-well/quit-smoking/nhs-stop-smoking-services-help-you-quit/',
}
const NHS_QUIT_VAPING = {
  sourceName: 'NHS Better Health: How to quit vaping',
  sourceUrl:
    'https://www.nhs.uk/better-health/quit-smoking/ready-to-quit-smoking/vaping-to-quit-smoking/how-to-quit-vaping/',
}

const US_ITEMS: readonly HelpItem[] = [
  {
    id: 'quitline',
    title: 'Talk to a coach, free',
    body: 'Call 1-800-QUIT-NOW for free, confidential coaching on the phone. A coach can also help you find quit medicines.',
    actions: [{ label: 'Call 1-800-QUIT-NOW', url: 'tel:+18007848669' }],
    ...CDC_QUITLINE,
    quote:
      'When you call 1-800-QUIT-NOW , you can speak confidentially with a highly trained quit coach.',
    alsoQuotes: [
      'Quit coaches can help you connect with quit-smoking medicines through your health insurer or community programs.',
    ],
    checkedOn: '2026-12-03',
  },
  {
    id: 'ditchvape',
    title: 'Free texts for young people who vape',
    body: 'Text DITCHVAPE to 88709 for a free text program from Truth Initiative. Message and data rates may apply. Text STOP to end it.',
    actions: [{ label: 'Text DITCHVAPE', url: 'sms:88709&body=DITCHVAPE' }],
    ...TRUTH_DITCHVAPE,
    quote:
      'Youth and young adults can access the new e-cigarette quit program by texting "DITCHVAPE" to 88709.',
    alsoQuotes: ['Text STOP to opt-out. Text HELP for info. Msg & Data Rates May Apply.'],
    checkedOn: '2026-12-03',
  },
  {
    id: 'medicineUs',
    title: 'Ask a doctor about medicine',
    body: 'In trials with people who vape, the prescription medicine varenicline may have helped more of them stop than a dummy pill. The evidence is still early. Ask a doctor if it fits you.',
    ...COCHRANE_VAPING,
    quote: 'Varenicline may help more people stop vaping compared to placebo (dummy treatment).',
    checkedOn: '2026-12-03',
  },
]

const UK_ITEMS: readonly HelpItem[] = [
  {
    id: 'stopSmokingService',
    title: 'Your local Stop Smoking Service, free',
    body: 'Free support from an adviser near you, by phone or in person. In Northern Ireland, the NHS page below links to local services.',
    actions: [
      { label: 'England: 0300 123 1044', url: 'tel:+443001231044' },
      { label: 'Scotland: 0800 84 84 84', url: 'tel:+44800848484' },
      { label: 'Wales: 0800 085 2219', url: 'tel:+448000852219' },
    ],
    ...NHS_SERVICES,
    quote:
      'Local stop smoking services are free and can improve your chances of quitting for good.',
    alsoQuotes: [
      'Call the free Smokefree National Helpline on 0300 123 1044',
      'Call the free Quit Your Way Scotland helpline on 0800 84 84 84',
      'Call the free Help Me Quit helpline on 0800 085 2219',
    ],
    checkedOn: '2026-12-03',
  },
  {
    id: 'tabletsUk',
    title: 'Ask about stop smoking tablets',
    body: 'Tablets like varenicline and cytisinicline are licensed to help people stop smoking. Ask your stop smoking adviser, GP or pharmacist if they fit you.',
    ...NHS_SERVICES,
    quote:
      'These are nicotine replacement products, including patches, gum, lozenges, inhalators and mouth and nasal sprays, and the stop smoking tablets varenicline, cytisinicline or bupropion (Zyban).',
    checkedOn: '2026-12-03',
  },
  {
    id: 'nrtUk',
    title: 'Ask about nicotine replacement',
    body: 'If you want to stop vaping in one step, ask your pharmacist or adviser about switching to patches, gum or a spray for a while.',
    ...NHS_QUIT_VAPING,
    quote:
      'If you prefer to stop vaping in one step, you can ask your pharmacist or stop smoking adviser about switching to a suitable nicotine replacement therapy (NRT) product.',
    checkedOn: '2026-12-03',
  },
]

const OTHER_ITEMS: readonly HelpItem[] = [
  {
    id: 'medicineOther',
    title: 'Ask a doctor or pharmacist',
    body: 'In trials with people who vape, the prescription medicine varenicline may have helped more of them stop than a dummy pill. The evidence is still early. A doctor or pharmacist can tell you what is available where you live.',
    ...COCHRANE_VAPING,
    quote: 'Varenicline may help more people stop vaping compared to placebo (dummy treatment).',
    checkedOn: '2026-12-03',
  },
]

/** Shown in every region: stopping vaping must not mean going back to cigarettes. */
export const USED_TO_SMOKE: HelpSource & { body: string } = {
  id: 'usedToSmoke',
  body: "If you used to smoke: the NHS advises stopping vaping only when you're confident you won't go back to cigarettes. An adviser can help you plan it.",
  ...NHS_QUIT_VAPING,
  quote:
    'You should only quit vaping if you are confident you can do it without smoking cigarettes.',
  checkedOn: '2026-12-03',
}

/** Pure: which list a device region code gets. */
export function helpRegionFor(regionCode: string | null | undefined): HelpRegion {
  const code = regionCode?.toUpperCase()
  if (code === 'US') return 'US'
  if (code === 'GB') return 'UK'
  return 'other'
}

export function helpItemsFor(region: HelpRegion): readonly HelpItem[] {
  if (region === 'US') return US_ITEMS
  if (region === 'UK') return UK_ITEMS
  return OTHER_ITEMS
}

export function deviceHelpRegion(): HelpRegion {
  return helpRegionFor(getDeviceRegionCode())
}
