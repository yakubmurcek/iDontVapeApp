/**
 * Covers the whole app while saved data could not be read, on every route: the
 * app must not run on empty defaults. Tries again by itself on every
 * foreground; "Try again" does the same at once. Damaged data will not get
 * better, so then there is also "Start fresh", which keeps a copy of it.
 */
import { Button } from '@/components/ui/Button'
import type { Palette } from '@/constants/Palettes'
import { useStyles } from '@/hooks/useColors'
import { damagedKeys, hasUnreadableData, onUnreadableDataChange } from '@/utils/asyncStorageAdapter'
import { retryFailedReads, startFresh } from '@/utils/storageRecovery'
import React, { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { Alert, AppState, StyleSheet, Text, View } from 'react-native'

export function StorageGate() {
  const styles = useStyles(makeStyles)
  const failed = useSyncExternalStore(onUnreadableDataChange, hasUnreadableData)
  const [trying, setTrying] = useState(false)
  const retry = useCallback(() => {
    setTrying(true)
    void retryFailedReads().finally(() => setTrying(false))
  }, [])

  const confirmStartFresh = () =>
    Alert.alert(
      'Start fresh?',
      'What could not be opened starts empty. A copy of it stays on this phone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Start fresh',
          onPress: () => {
            setTrying(true)
            // On failure nothing has changed and the cover stays, with its text.
            void startFresh()
              .catch(() => {})
              .finally(() => setTrying(false))
          },
        },
      ],
    )

  useEffect(() => {
    if (!failed) return
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') retry()
    })
    return () => sub.remove()
  }, [failed, retry])

  if (!failed) return null
  return (
    <View
      style={styles.cover}
      accessibilityViewIsModal
    >
      <View style={styles.box}>
        <Text style={styles.text}>
          We couldn&apos;t open your saved data. It has not been deleted. Try again.
        </Text>
        <Button
          title="Try again"
          onPress={retry}
          loading={trying}
        />
        {damagedKeys().length > 0 && (
          <Button
            title="Start fresh"
            variant="ghost"
            onPress={confirmStartFresh}
            disabled={trying}
          />
        )}
      </View>
    </View>
  )
}

const makeStyles = (colors: Palette) =>
  StyleSheet.create({
    cover: {
      ...StyleSheet.absoluteFillObject,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.bg,
    },
    box: { width: '82%', gap: 12 },
    text: {
      color: colors.text,
      fontSize: 16,
      lineHeight: 23,
      textAlign: 'center',
      marginBottom: 8,
    },
  })
