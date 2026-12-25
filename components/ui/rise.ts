import { withDelay, withSpring } from 'react-native-reanimated'

/**
 * How anything with glass inside comes in: it rises, but never fades. iOS draws
 * neither Liquid Glass nor a blur while a parent's opacity is below 1.
 */
export const rise = (delay = 0) => {
  return () => {
    'worklet'
    return {
      initialValues: { transform: [{ translateY: 28 }] },
      animations: {
        transform: [
          { translateY: withDelay(delay, withSpring(0, { damping: 20, stiffness: 180 })) },
        ],
      },
    }
  }
}
