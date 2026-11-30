/**
 * Frame for the modal screens (check-in, SOS, slip, progress, log,
 * settings): a grab bar, a title with a close button, and a scroll body.
 */
import { Sky } from '@/components/ui/Sky'
import { Colors, Rounded } from '@/constants/Colors'
import { useRouter } from 'expo-router'
import { X } from 'lucide-react-native'
import React from 'react'
import {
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
import { SafeAreaView } from 'react-native-safe-area-context'

interface SheetScreenProps {
  title: string
  children: React.ReactNode
  footer?: React.ReactNode
  /** Replaces the default close (router.back). */
  onClose?: () => void
  contentStyle?: StyleProp<ViewStyle>
  scroll?: boolean
}

export function SheetScreen({
  title,
  children,
  footer,
  onClose,
  contentStyle,
  scroll = true,
}: SheetScreenProps) {
  const router = useRouter()
  const close = onClose ?? (() => (router.canGoBack() ? router.back() : router.replace('/(main)')))
  const Body = scroll ? ScrollView : View

  return (
    <SafeAreaView
      style={styles.safe}
      edges={['bottom']}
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
                contentContainerStyle: [styles.body, contentStyle],
                keyboardShouldPersistTaps: 'handled' as const,
                keyboardDismissMode: 'interactive' as const,
                showsVerticalScrollIndicator: false,
              }
            : {})}
        >
          {scroll ? (
            children
          ) : (
            <View style={[styles.body, styles.flex, contentStyle]}>{children}</View>
          )}
        </Body>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.bg },
  flex: { flex: 1 },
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
  footer: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 8, gap: 8 },
})
