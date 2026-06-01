/**
 * CitationButton — small "Info" pressable that opens a CitationModal listing
 * sources for a given claim. Drop into any cited stat or milestone:
 *
 *     <CitationButton citationKey="ciliaRegeneration" claimLabel="Lung filters rebuild" />
 *
 * The button manages its own modal state — consumers only need the citation
 * key + (optionally) a human-readable label for the modal header.
 *
 * Renders nothing if there are no citations registered for the key, so it's
 * safe to drop liberally without first checking.
 */

import { CitationModal } from '@/components/ui/CitationModal'
import { Colors } from '@/constants/Colors'
import { getCitations, hasCitations } from '@/constants/citations'
import { ANALYTICS_EVENTS, track } from '@/utils/analytics'
import { Info } from 'lucide-react-native'
import React, { useState } from 'react'
import { StyleSheet, TouchableOpacity, ViewStyle } from 'react-native'

interface CitationButtonProps {
  citationKey: string
  /** Optional human-readable label shown in the modal header. */
  claimLabel?: string
  /** Custom icon size. Default 14px — sized for inline placement next to text. */
  size?: number
  /** Override the default subtle color (e.g. when on a colored background). */
  color?: string
  style?: ViewStyle
}

export function CitationButton({
  citationKey,
  claimLabel,
  size = 14,
  color = Colors.subtleText,
  style,
}: CitationButtonProps) {
  const [open, setOpen] = useState(false)

  if (!hasCitations(citationKey)) return null

  return (
    <>
      <TouchableOpacity
        onPress={() => {
          track(ANALYTICS_EVENTS.citationOpened, { citation_key: citationKey })
          setOpen(true)
        }}
        style={[styles.button, style]}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={`Show sources${claimLabel ? ` for ${claimLabel}` : ''}`}
      >
        <Info
          size={size}
          color={color}
        />
      </TouchableOpacity>

      <CitationModal
        visible={open}
        citations={getCitations(citationKey)}
        claimLabel={claimLabel}
        onDismiss={() => setOpen(false)}
      />
    </>
  )
}

const styles = StyleSheet.create({
  button: {
    padding: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
