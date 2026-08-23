/**
 * Citation manifest — sources for every health claim made in the app.
 *
 * Why this exists: the brand promise is that the body is healing in
 * measurable, real ways. One Reddit comment of "this is fake science" can
 * unwind that. Pre-empt by being more cited than competitors. Tap any stat
 * or milestone in the app → see exactly where the number comes from.
 *
 * Maintenance:
 * - Keys must match either a `RecoveryMilestone.id` (constants/milestones.ts)
 *   or one of the dashboard stat IDs in DASHBOARD_STAT_KEYS below.
 * - Prefer high-stability landing pages (NHS, CDC, NIH, AHA, ALA) over deep
 *   article URLs that rot. If a deep link is the only useful source, accept
 *   the link-rot risk and note it in the summary.
 * - At least one citation per claim. Two is better. Three is overkill.
 */

export interface Citation {
  /** Human-readable source name shown in the modal header. */
  source: string
  /** Stable URL. Opened via expo-web-browser, never directly navigated. */
  url: string
  /** One sentence describing what the source supports — quoted in the modal. */
  summary: string
}

export type DashboardStatKey =
  | 'oxygenEfficiency'
  | 'toxinClearance'
  | 'neuralReset'
  | 'systemIntegrity'
  | 'moneySaved'

export const DASHBOARD_STAT_KEYS: DashboardStatKey[] = [
  'oxygenEfficiency',
  'toxinClearance',
  'neuralReset',
  'systemIntegrity',
  'moneySaved',
]

/**
 * Generic recovery-timeline source used when a milestone doesn't need its own
 * specialized citation. The NHS quit-smoking timeline is the most cited
 * mainstream reference for these numbers.
 */
const NHS_TIMELINE: Citation = {
  source: 'NHS - What could happen when you quit smoking',
  url: 'https://www.nhs.uk/better-health/quit-smoking/ready-to-quit-smoking/what-could-happen-when-you-quit-smoking/',
  summary:
    'The UK National Health Service publishes the canonical recovery-timeline summary used across mainstream cessation resources.',
}

const CDC_BENEFITS: Citation = {
  source: 'CDC — Benefits of Quitting',
  url: 'https://www.cdc.gov/tobacco/campaign/tips/quit-smoking/guide/benefits.html',
  summary:
    'US Centers for Disease Control overview of the cardiovascular and respiratory benefits that begin within minutes of quitting.',
}

const ALA_BENEFITS: Citation = {
  source: 'American Lung Association — Benefits of Quitting',
  url: 'https://www.lung.org/quit-smoking/i-want-to-quit/benefits-of-quitting',
  summary:
    'ALA-curated timeline for pulmonary recovery, used as the basis for our lung-related milestones.',
}

const AHA_RECOVERY: Citation = {
  source: 'American Heart Association — How Smoking Affects Heart Health',
  url: 'https://www.heart.org/en/healthy-living/healthy-lifestyle/quit-smoking-tobacco/how-smoking-and-nicotine-damage-your-body',
  summary:
    'AHA reference covering nicotine’s cardiovascular effects and the timeline over which the heart recovers after cessation.',
}

const TRUTH_VAPING: Citation = {
  source: 'Truth Initiative - Breaking the Cycle of Nicotine Addiction and Withdrawal',
  url: 'https://truthinitiative.org/research-resources/quitting-smoking-vaping/breaking-cycle-nicotine-addiction-and-withdrawal',
  summary:
    'How nicotine dependence drives the quit-and-relapse cycle and what withdrawal looks like as the body readjusts.',
}

export const CITATIONS: Record<string, Citation[]> = {
  // === Heart ===
  heartRateDrops: [
    {
      source: 'CDC — Smoking Cessation Report of the Surgeon General (2020)',
      url: 'https://www.cdc.gov/tobacco/sgr/2020-smoking-cessation/index.html',
      summary: 'Heart rate begins to normalize within 20 minutes of the last nicotine exposure.',
    },
    AHA_RECOVERY,
  ],
  bloodPressureNormalized: [TRUTH_VAPING, AHA_RECOVERY],
  heartRateStabilized: [NHS_TIMELINE, CDC_BENEFITS],
  cardiacStressReduced: [NHS_TIMELINE, AHA_RECOVERY],
  heartAttackRiskDecreased: [
    {
      source: 'NHS - What could happen when you quit smoking',
      url: 'https://www.nhs.uk/better-health/quit-smoking/ready-to-quit-smoking/what-could-happen-when-you-quit-smoking/',
      summary:
        'After one year smoke-free, the risk of heart attack falls to about half that of someone who keeps smoking.',
    },
    AHA_RECOVERY,
  ],

  // === Lungs ===
  bloodOxygenNormalized: [
    {
      source: 'CDC — Carbon Monoxide and Smoking',
      url: 'https://www.cdc.gov/tobacco/data_statistics/sgr/2010/consumer_booklet/pdfs/consumer.pdf',
      summary:
        'Blood oxygen levels rise toward normal within hours as carbon monoxide clears the bloodstream.',
    },
    NHS_TIMELINE,
  ],
  carbonMonoxidePurged: [
    {
      source: 'NIH — Carbon Monoxide elimination kinetics',
      url: 'https://www.ncbi.nlm.nih.gov/books/NBK430740/',
      summary:
        'Carbon monoxide has a blood half-life of 4-6 hours on room air, so levels fall almost completely within about two days of quitting.',
    },
    NHS_TIMELINE,
  ],
  bronchialRelaxation: [NHS_TIMELINE, ALA_BENEFITS],
  ciliaRegeneration: [
    {
      source: 'American Lung Association — How Smoking Affects Your Lungs',
      url: 'https://www.lung.org/quit-smoking/smoking-facts/health-effects/smoking',
      summary:
        'Cilia in the airways begin regrowing within weeks of cessation, restoring mucus clearance.',
    },
    NHS_TIMELINE,
  ],
  mucusClearance: [ALA_BENEFITS, NHS_TIMELINE],
  lungCapacityImproved: [
    {
      source: 'NHS - What could happen when you quit smoking',
      url: 'https://www.nhs.uk/better-health/quit-smoking/ready-to-quit-smoking/what-could-happen-when-you-quit-smoking/',
      summary: 'Lung function improves measurably within 1–9 months after quitting.',
    },
    ALA_BENEFITS,
  ],
  lungInflammationReduced: [NHS_TIMELINE, ALA_BENEFITS],

  // === Blood vessels / Nicotine ===
  nicotineCleared: [
    {
      source: 'NIH — Nicotine Pharmacology',
      url: 'https://www.ncbi.nlm.nih.gov/books/NBK53017/',
      summary:
        'Nicotine has a half-life of about 2 hours; cotinine and other metabolites clear within roughly 72 hours.',
    },
    TRUTH_VAPING,
  ],
  circulationImproving: [NHS_TIMELINE, AHA_RECOVERY],
  circulationRestored: [NHS_TIMELINE, AHA_RECOVERY],

  // === Dashboard stats (composite / model-derived) ===
  oxygenEfficiency: [
    {
      source: 'CDC — Carbon Monoxide and Smoking',
      url: 'https://www.cdc.gov/tobacco/data_statistics/sgr/2010/consumer_booklet/pdfs/consumer.pdf',
      summary:
        'Modeled from blood oxygen / CO clearance data — oxygen-carrying capacity rises as CO falls.',
    },
    NHS_TIMELINE,
  ],
  toxinClearance: [
    {
      source: 'NIH — Carbon Monoxide elimination',
      url: 'https://www.ncbi.nlm.nih.gov/books/NBK430740/',
      summary:
        'Carbon monoxide has a half-life of 4-6 hours on room air, so it clears from circulation almost completely within about two days.',
    },
    CDC_BENEFITS,
  ],
  neuralReset: [
    {
      source: 'NIDA — Nicotine and Brain Reward',
      url: 'https://nida.nih.gov/publications/research-reports/tobacco-nicotine-e-cigarettes/how-does-tobacco-deliver-its-effects',
      summary:
        'Nicotinic-receptor density returns toward non-user baseline over roughly 3–6 weeks of cessation.',
    },
    {
      source: 'JNeurosci — Nicotinic receptor upregulation reverses',
      url: 'https://www.jneurosci.org/content/33/16/6925',
      summary:
        'Peer-reviewed evidence that brain nicotinic receptor counts normalize within weeks of stopping.',
    },
  ],
  systemIntegrity: [
    {
      source: 'Composite score — internal model',
      url: 'https://www.nhs.uk/better-health/quit-smoking/ready-to-quit-smoking/what-could-happen-when-you-quit-smoking/',
      summary:
        'A weighted average of the individual organ-recovery curves above. Each input has its own citation.',
    },
  ],
  moneySaved: [
    {
      source: 'Cost-of-vaping reference',
      url: 'https://truthinitiative.org/research-resources/emerging-tobacco-products/e-cigarettes-and-youth-affordability',
      summary:
        'E-cigarette price trends and affordability data from Truth Initiative; savings computed from your reported spend.',
    },
  ],
}

export function getCitations(key: string): Citation[] {
  return CITATIONS[key] ?? []
}

export function hasCitations(key: string): boolean {
  return (CITATIONS[key]?.length ?? 0) > 0
}
