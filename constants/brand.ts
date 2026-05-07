/**
 * Brand constants — single source of truth for any user-visible brand string.
 *
 * Why this file exists: the naming decision (Bio-Twin vs. I Don't Vape) is
 * deferred. Anywhere the share card, App Store assets, or marketing copy
 * needs the brand name, read from BRAND.wordmark instead of hardcoding.
 * Renaming is then a one-line change here.
 *
 * Do NOT inline `"I Don't Vape"` (or `"Bio-Twin"`) literally in components —
 * pull from this file.
 */

export const BRAND = {
  /** Short product name shown on the share card footer and as a wordmark. */
  wordmark: "I Don't Vape",
  /** Brand tagline. Used on share card footer + ASO subtitle. */
  tagline: 'See yourself heal.',
} as const
