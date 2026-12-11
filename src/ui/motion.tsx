import { type PropsWithChildren, type ReactNode, useEffect } from 'react';
import { type GestureResponderEvent, Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';

import { theme } from '@/theme';

import { useReducedMotion } from './core';

/*
  Katuwang Daylight motion (ADR-027). Everything here runs on the UI thread through Reanimated,
  moves only transform and opacity (or a bar's height), and never loops. With reduced motion on,
  or before the phone has answered, nothing moves: values sit at their end state.
*/

const { motion } = theme;
// Critically damped: it settles back without overshoot, so a press never wobbles.
const PRESS_SPRING = { damping: 28, stiffness: 280, mass: 0.7 } as const;

type PressableStyle = PressableProps['style'];

/**
 * A pressable that gives under the thumb: it settles to 97.5% while held and springs back on
 * release. `containerStyle` carries layout (flex, width) because the scale lives on a wrapper;
 * `style` is the ordinary Pressable style, function form included.
 */
export function Tappable({
  containerStyle,
  style,
  scaleTo = 0.975,
  onPressIn,
  onPressOut,
  children,
  ...rest
}: PressableProps & { containerStyle?: StyleProp<ViewStyle>; style?: PressableStyle; scaleTo?: number; children?: PressableProps['children'] }) {
  const reduced = useReducedMotion();
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <Animated.View style={[containerStyle, animated]}>
      <Pressable
        {...rest}
        onPressIn={(e: GestureResponderEvent) => {
          if (!reduced) scale.set(withTiming(scaleTo, { duration: motion.press }));
          onPressIn?.(e);
        }}
        onPressOut={(e: GestureResponderEvent) => {
          scale.set(reduced ? 1 : withSpring(1, PRESS_SPRING));
          onPressOut?.(e);
        }}
        style={style}>
        {children}
      </Pressable>
    </Animated.View>
  );
}

/**
 * Settle a block into place once, when it first mounts (Welcome and dashboards only): it rises
 * 10px into position while its opacity goes from 85% to full. It never starts invisible, so if
 * the animation cannot run the content is still there to read and press. `index` staggers by
 * 35ms, capped at four steps. Refetches and tab revisits do not replay it, because the block
 * stays mounted. Never wrap the Katuwang Seal in it: the brand mark is never animated (ADR-026).
 */
export function Reveal({ index = 0, style, children }: PropsWithChildren<{ index?: number; style?: StyleProp<ViewStyle> }>) {
  const reduced = useReducedMotion();
  const shown = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    if (reduced) {
      shown.set(1);
      return;
    }
    shown.set(withDelay(Math.min(index, 4) * motion.stagger, withTiming(1, { duration: motion.reveal, easing: Easing.out(Easing.cubic) })));
    // Once, on mount; a later change of the motion setting snaps through the branch above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced]);
  const animated = useAnimatedStyle(() => ({ opacity: 0.85 + 0.15 * shown.get(), transform: [{ translateY: (1 - shown.get()) * 10 }] }));
  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}

/**
 * A bar of a fixed `height` that grows up from its baseline over 320ms the first time it shows.
 * It scales rather than animating height, so layout never reflows mid-animation. It starts at a
 * third of its height, not zero: if the animation cannot run, every bar keeps the same proportion
 * to the others and the chart still reads.
 */
const BAR_START = 1 / 3;
export function GrowBar({ height, style }: { height: number; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  const grown = useSharedValue(reduced ? 1 : BAR_START);
  useEffect(() => {
    grown.set(reduced ? 1 : withTiming(1, { duration: motion.reveal, easing: Easing.out(Easing.cubic) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced]);
  const animated = useAnimatedStyle(() => ({ transform: [{ scaleY: grown.get() }] }));
  return <Animated.View style={[{ height, transformOrigin: 'bottom' }, style, animated]} />;
}

/** A gentle pop-in for a confirmation mark: 85% to full size with a spring, always fully visible. */
export function PopIn({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  const t = useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    t.set(reduced ? 1 : withSpring(1, { damping: 26, stiffness: 220, mass: 0.8 }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced]);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: 0.85 + 0.15 * t.get() }] }));
  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}
