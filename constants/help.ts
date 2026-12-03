/**
 * "Extra help": free services and medicine to ask about, by region
 * (docs/psychology.md: medication roughly doubles quit rates in vaping
 * trials, and text programmes help young people who vape).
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
  /** When the quote was checked on the live page (YYYY-MM-DD). */
  checkedOn: string
}

export interface HelpAction {
  /** Button text. */
  label: string
  /** tel:, sms: or https: */
  url: string
}

export interface HelpItem extends HelpSource {
  title: string
  body: string
  action?: HelpAction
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
    body: 'Call 1-800-QUIT-NOW for free, confidential coaching on the phone. Coaches can also help you get medicine.',
    action: { label: 'Call 1-800-QUIT-NOW', url: 'tel:18007848669' },
    ...CDC_QUITLINE,
    quote:
      'When you call 1-800-QUIT-NOW , you can speak confidentially with a highly trained quit coach.',
    checkedOn: '2026-12-03',
  },
  {
    id: 'ditchvape',
    title: 'Free texts for young people who vape',
    body: 'Text DITCHVAPE to 88709 for free daily texts from Truth Initiative. Text STOP to end them.',
    action: { label: 'Text DITCHVAPE', url: 'sms:88709&body=DITCHVAPE' },
    ...TRUTH_DITCHVAPE,
    quote:
      'Youth and young adults can access the new e-cigarette quit program by texting "DITCHVAPE" to 88709.',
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
    body: 'Free support from an adviser near you. In England, call the Smokefree National Helpline on 0300 123 1044.',
    action: { label: 'Call 0300 123 1044', url: 'tel:03001231044' },
    ...NHS_SERVICES,
    quote:
      'Local stop smoking services are free and can improve your chances of quitting for good.',
    checkedOn: '2026-12-03',
  },
  {
    id: 'medicineUk',
    title: 'Ask about medicine or nicotine replacement',
    body: 'Ask your pharmacist, GP or stop smoking adviser about stop-smoking tablets like varenicline or cytisinicline, or about switching to nicotine replacement for a while.',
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
    body: 'In trials with people who vape, the prescription medicine varenicline may have helped more of them stop than a dummy pill. A doctor or pharmacist can tell you what is available where you live.',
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
