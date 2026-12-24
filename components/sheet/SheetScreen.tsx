/**
 * Frame for the modal screens (check-in, SOS, slip, progress, log,
 * settings): a grab bar, a title with a close button, and a scroll body.
 */
import { Sky } from '@/components/ui/Sky'
import { Colors, Rounded } from '@/constants/Colors'
import { useSky } from '@/hooks/useDaylight'
import { LinearGradient } from 'expo-linear-gradient'
import { useRouter } from 'expo-router'
import { X } from 'lucide-react-native'
import React, { useEffect, useState } from 'react'
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native'
import Animated, { FadeInDown } from 'react-native-reanimated'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'

interface SheetScreenProps {
  title: string
  children: React.ReactNode
  footer?: React.ReactNode
  /** With `scroll` off and a list of its own inside, which should fade out above the footer. */
  fadeAboveFooter?: boolean
  /** Replaces the default close (router.back). */
  onClose?: () => void
  contentStyle?: StyleProp<ViewStyle>
  scroll?: boolean
  /** A small control beside the close button. */
  action?: React.ReactNode
}

export function SheetScreen({
  title,
  children,
  footer,
  fadeAboveFooter = false,
  onClose,
  contentStyle,
  scroll = true,
  action,
}: SheetScreenProps) {
  const router = useRouter()
  const close = onClose ?? (() => (router.canGoBack() ? router.back() : router.replace('/(main)')))
  const Body = scroll ? ScrollView : View
  const insets = useSafeAreaInsets()
  const sky = useSky()
  // Without a footer the list runs under the home bar and fades out there.
  const underHomeBar = scroll && !footer
  // The fade would sit on the keyboard's top edge and hide the field being typed in.
  const [keyboardUp, setKeyboardUp] = useState(false)
  useEffect(() => {
    const show = Keyboard.addListener('keyboardWillShow', () => setKeyboardUp(true))
    const hide = Keyboard.addListener('keyboardWillHide', () => setKeyboardUp(false))
    return () => {
      show.remove()
      hide.remove()
    }
  }, [])

  return (
    <SafeAreaView
      style={styles.safe}
      edges={underHomeBar ? [] : ['bottom']}
    >
      <Sky />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.grabber} />
        <View style={styles.header}>
          <Text
            style={styles.title}
            accessibilityRole="header"
          >
            {title}
          </Text>
          {action}
          <Pressable
            onPress={close}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Close"
            style={styles.close}
          >
            <X
              size={20}
              color={Colors.textMuted}
            />
          </Pressable>
        </View>
        <Body
          style={styles.flex}
          {...(scroll
            ? {
                contentContainerStyle: [
                  styles.body,
                  underHomeBar && { paddingBottom: 32 + insets.bottom },
                  contentStyle,
                ],
                keyboardShouldPersistTaps: 'handled' as const,
                keyboardDismissMode: 'interactive' as const,
                showsVerticalScrollIndicator: false,
              }
            : {})}
        >
          {scroll ? (
            <Animated.View
              entering={ENTER}
              // Lets a screen stretch to the full height with a flexGrow contentStyle.
              style={styles.grow}
            >
              {children}
            </Animated.View>
          ) : (
            <Animated.View
              entering={ENTER}
              style={[styles.body, styles.flex, contentStyle]}
            >
              {children}
            </Animated.View>
          )}
        </Body>
        {underHomeBar && !keyboardUp ? (
          // Content fades out at the bottom edge instead of a hard cut.
          <LinearGradient
            pointerEvents="none"
            colors={[`${sky.bottom}00`, sky.bottom]}
            style={[styles.fade, { height: 28 + insets.bottom }]}
          />
        ) : null}
        {footer ? (
          <View style={styles.footer}>
            {scroll || fadeAboveFooter ? (
              <LinearGradient
                pointerEvents="none"
                colors={[`${sky.bottom}00`, sky.bottom]}
                style={styles.footerFade}
              />
            ) : null}
            {footer}
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

/** Sheet content rises in with a soft spring after the sheet lands. */
const ENTER = FadeInDown.delay(120).springify().damping(20).stiffness(180)

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  flex: { flex: 1 },
  grow: { flexGrow: 1 },
  grabber: {
    alignSelf: 'center',
    width: 36,
    height: 5,
    borderRadius: 3,
    backgroundColor: Colors.borderStrong,
    marginTop: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    gap: 12,
    paddingTop: 14,
    paddingBottom: 8,
  },
  title: { ...Rounded, color: Colors.text, fontSize: 24, fontWeight: '800', flex: 1 },
  close: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.surfaceRaised,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 32 },
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  footerFade: { position: 'absolute', left: 0, right: 0, top: -24, height: 24 },
  footer: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 8, gap: 8 },
})
