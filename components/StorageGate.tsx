/**
 * Covers the whole app while saved data could not be read, on every route: the
 * app must not run on empty defaults. Tries again by itself on every
 * foreground; "Try again" does the same at once.
 */
import { Button } from '@/components/ui/Button'
import type { Palette } from '@/constants/Palettes'
import { useStyles } from '@/hooks/useColors'
import { hasUnreadableData, onUnreadableDataChange } from '@/utils/asyncStorageAdapter'
import { retryFailedReads } from '@/utils/storageRecovery'
import React, { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { AppState, StyleSheet, Text, View } from 'react-native'

export function StorageGate() {
  const styles = useStyles(makeStyles)
  const failed = useSyncExternalStore(onUnreadableDataChange, hasUnreadableData)
  const [trying, setTrying] = useState(false)
  const retry = useCallback(() => {
    setTrying(true)
    void retryFailedReads().finally(() => setTrying(false))
  }, [])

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
