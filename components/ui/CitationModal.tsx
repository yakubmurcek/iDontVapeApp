/**
 * CitationModal — bottom-sheet modal that lists sources for a single claim.
 *
 * Opens via expo-web-browser (in-app browser) rather than `Linking.openURL`,
 * so the user stays inside our app context — important on iOS where leaving
 * the app to Safari is disorienting and tanks return rates.
 */

import { Card } from '@/components/ui/Card'
import { Colors } from '@/constants/Colors'
import { Citation } from '@/constants/citations'
import * as WebBrowser from 'expo-web-browser'
import { ExternalLink, X } from 'lucide-react-native'
import React from 'react'
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

interface CitationModalProps {
  visible: boolean
  citations: Citation[]
  /** Optional human-readable label for the claim being cited. */
  claimLabel?: string
  onDismiss: () => void
}

export function CitationModal({ visible, citations, claimLabel, onDismiss }: CitationModalProps) {
  const open = (url: string) => {
    WebBrowser.openBrowserAsync(url).catch(() => {
      // openBrowserAsync rejects on rare ContentBlocker / sandboxing edge cases.
      // Swallow rather than crash — the user can still see the URL in the modal.
    })
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      statusBarTranslucent
      onRequestClose={onDismiss}
    >
      <Pressable
        style={styles.backdrop}
        onPress={onDismiss}
        accessibilityRole="button"
        accessibilityLabel="Close sources"
      >
        {/* Stop propagation by intercepting press on the sheet itself. */}
        <Pressable style={styles.sheetWrapper}>
          <SafeAreaView edges={['bottom']}>
            <View style={styles.sheet}>
              <View style={styles.handle} />

              <View style={styles.header}>
                <View style={styles.headerText}>
                  <Text style={styles.eyebrow}>WHERE THIS COMES FROM</Text>
                  {claimLabel ? <Text style={styles.claim}>{claimLabel}</Text> : null}
                </View>
                <TouchableOpacity
                  onPress={onDismiss}
                  style={styles.closeButton}
                  accessibilityRole="button"
                  accessibilityLabel="Close"
                >
                  <X
                    size={20}
                    color={Colors.white}
                  />
                </TouchableOpacity>
              </View>

              <ScrollView
                style={styles.scroll}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
              >
                {citations.length === 0 ? (
                  <Text style={styles.emptyText}>No sources are attached to this claim yet.</Text>
                ) : (
                  citations.map((c, idx) => (
                    <Card
                      key={`${c.url}-${idx}`}
                      style={styles.citationCard}
                    >
                      <Text style={styles.sourceName}>{c.source}</Text>
                      <Text style={styles.summary}>{c.summary}</Text>
                      <TouchableOpacity
                        onPress={() => open(c.url)}
                        style={styles.openRow}
                        accessibilityRole="link"
                        accessibilityLabel={`Open ${c.source}`}
                      >
                        <ExternalLink
                          size={13}
                          color={Colors.neonCyan}
                        />
                        <Text style={styles.openText}>Open source</Text>
                      </TouchableOpacity>
                    </Card>
                  ))
                )}

                <Text style={styles.footnote}>
                  Citations are reviewed periodically. If you find a broken link, drop us a note.
                </Text>
              </ScrollView>
            </View>
          </SafeAreaView>
        </Pressable>
      </Pressable>
    </Modal>
  )
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.65)',
    justifyContent: 'flex-end',
  },
  sheetWrapper: {
    // Outer Pressable swallows taps on the sheet itself so they don't dismiss.
  },
  sheet: {
    backgroundColor: Colors.spaceCharcoal,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 8,
    paddingHorizontal: 20,
    paddingBottom: 12,
    maxHeight: '80%',
    borderTopWidth: 1,
    borderColor: 'rgba(0, 240, 255, 0.18)',
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    alignSelf: 'center',
    marginBottom: 14,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  headerText: {
    flex: 1,
    paddingRight: 12,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '700',
    color: Colors.dataBlue,
    letterSpacing: 1.4,
  },
  claim: {
    marginTop: 4,
    fontSize: 16,
    fontWeight: '700',
    color: Colors.white,
    lineHeight: 22,
  },
  closeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    maxHeight: 520,
  },
  scrollContent: {
    paddingBottom: 16,
  },
  citationCard: {
    marginBottom: 10,
  },
  sourceName: {
    fontSize: 13,
    fontWeight: '700',
    color: Colors.white,
    marginBottom: 6,
    letterSpacing: 0.2,
  },
  summary: {
    fontSize: 13,
    color: Colors.subtleText,
    lineHeight: 19,
    marginBottom: 10,
  },
  openRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  openText: {
    fontSize: 12,
    color: Colors.neonCyan,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  emptyText: {
    fontSize: 13,
    color: Colors.subtleText,
    textAlign: 'center',
    paddingVertical: 24,
  },
  footnote: {
    fontSize: 10,
    color: Colors.subtleText,
    textAlign: 'center',
    marginTop: 8,
    opacity: 0.7,
  },
})
