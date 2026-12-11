import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, type ScrollViewInstance, StyleSheet, useWindowDimensions, View } from 'react-native';

import { color, theme } from '@/theme';

import { styles as core, Icon, type IconName, Text } from './core';

const { space, radius, tap, border } = theme;

/** Each tab's icon, from the same outlined family as every other control in the app. */
const TAB_ICON: Record<string, IconName> = {
  home: 'home-outline',
  chores: 'clipboard-check-outline',
  expenses: 'receipt-text-outline',
  pantry: 'package-variant',
  kids: 'account-child-outline',
  tasks: 'clipboard-check-outline',
  'my-claims': 'receipt-text-outline',
  'my-pantry': 'package-variant',
  'my-kids': 'account-child-outline',
};

/**
 * The tabs as a plain bar fixed to the bottom of the screen, on the page colour with one
 * hairline above it. It never floats over content. Every tab shows its icon and its whole word;
 * the selected tab adds a soft accent indicator behind the icon and a deep-teal label.
 * Tabs share the width equally. When large text or browser zoom makes a word wider than its
 * share, that tab takes the room the word needs and the bar scrolls sideways, so no label is
 * cut off and every tab stays reachable; the selected tab is kept in view. Only then a quiet
 * arrow sits at each end that has more tabs beyond it, beside the tabs rather than over them,
 * and a tap on it scrolls that way. When every tab fits there is no arrow.
 */
export function TabBar({ state, descriptors, navigateToTab, insets }: BottomTabBarProps) {
  // The bar's own width sets each tab's share, so the arrows taking room never changes the tabs.
  const [frameWidth, setFrameWidth] = useState(0);
  const [contentWidth, setContentWidth] = useState(0);
  const [ends, setEnds] = useState({ start: true, end: true });
  const scroller = useRef<ScrollViewInstance>(null);
  const tabs = useRef<Record<number, { x: number; width: number }>>({});
  const view = useRef({ x: 0, width: 0, content: 0 });
  // The tab to keep in view (the selected or focused one) until the person scrolls the bar.
  const anchor = useRef<number | null>(state.index);
  const share = frameWidth > 0 ? Math.max(TAB_MIN, (frameWidth - ROW_PAD * 2) / state.routes.length) : TAB_MIN;
  const overflow = frameWidth > 0 && contentWidth > frameWidth + 1;
  // Neighbouring words keep a visible gap as text grows: 2 a side at normal size, 5 at twice the size.
  const { fontScale } = useWindowDimensions();
  const tabPad = 2 + 3 * (Math.min(2, Math.max(1, fontScale)) - 1);

  const settle = () => {
    const { x, width, content } = view.current;
    const start = x <= 1;
    const end = x + width >= content - 1;
    setEnds((prev) => (prev.start === start && prev.end === end ? prev : { start, end }));
  };
  const scrollTo = (next: number) => {
    scroller.current?.scrollTo({ x: next, animated: false });
    // Scroll events arrive later and throttled; record the new offset now.
    view.current.x = next;
    settle();
  };
  const reveal = (index: number) => {
    anchor.current = index;
    const tab = tabs.current[index];
    const { x, width } = view.current;
    if (!tab || width === 0) return;
    if (tab.x < x) scrollTo(Math.max(0, tab.x - ROW_PAD));
    else if (tab.x + tab.width > x + width) scrollTo(tab.x + tab.width + ROW_PAD - width);
  };
  const page = (direction: 1 | -1) => {
    anchor.current = null;
    const { x, width, content } = view.current;
    scrollTo(Math.min(Math.max(0, content - width), Math.max(0, x + direction * width * 0.75)));
  };
  useEffect(() => {
    reveal(state.index);
    // Only when the selected tab changes; reveal reads the latest layout through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.index]);

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, space[1]) }]}>
      <View style={styles.frame} onLayout={(e) => setFrameWidth(e.nativeEvent.layout.width)}>
        {overflow && !ends.start ? <MoreCue direction={-1} onPress={() => page(-1)} /> : null}
        <ScrollView
          ref={scroller}
          horizontal
          bounces={false}
          showsHorizontalScrollIndicator={false}
          onLayout={(e) => {
            view.current.width = e.nativeEvent.layout.width;
            // An arrow appearing or going changes the width; keep the anchored tab in view,
            // but never pull the bar back once the person has scrolled it.
            if (anchor.current !== null) reveal(anchor.current);
            settle();
          }}
          onContentSizeChange={(width) => {
            view.current.content = width;
            setContentWidth(width);
            settle();
          }}
          onScroll={(e) => {
            const x = e.nativeEvent.contentOffset.x;
            // An offset other than the one this bar set means the person scrolled it.
            if (Math.abs(x - view.current.x) > 1) anchor.current = null;
            view.current.x = x;
            settle();
          }}
          scrollEventThrottle={32}
          style={styles.scroller}
          contentContainerStyle={styles.row}
          accessibilityRole="tablist"
          accessibilityHint={overflow ? 'Swipe sideways for more tabs' : undefined}>
          {state.routes.map((route, index) => {
            const options = descriptors[route.key].options;
            const label = typeof options.title === 'string' ? options.title : route.name;
            const selected = state.index === index;
            const ink = selected ? color.primaryInk : color.inkMuted;
            return (
              <Pressable
                key={route.key}
                accessibilityRole="tab"
                accessibilityLabel={label}
                accessibilityState={{ selected }}
                onPress={() => {
                  if (!selected) navigateToTab(route.key);
                }}
                onFocus={() => reveal(index)}
                onLayout={(e) => {
                  tabs.current[index] = { x: e.nativeEvent.layout.x, width: e.nativeEvent.layout.width };
                  if (selected) reveal(index);
                }}
                style={({ focused }: { pressed: boolean; focused?: boolean }) => [styles.tab, { minWidth: share, paddingHorizontal: tabPad }, focused && core.focus]}>
                {({ pressed }: { pressed: boolean }) => (
                  <>
                    <View style={[styles.indicator, selected && styles.indicatorOn, pressed && !selected && styles.indicatorPressed]}>
                      <Icon name={TAB_ICON[route.name] ?? 'circle-outline'} size={22} tint={ink} />
                    </View>
                    <Text variant="utility" numberOfLines={1} style={{ color: ink, fontFamily: selected ? theme.fonts.bodyBold : theme.fonts.utility }}>
                      {label}
                    </Text>
                  </>
                )}
              </Pressable>
            );
          })}
        </ScrollView>
        {overflow && !ends.end ? <MoreCue direction={1} onPress={() => page(1)} /> : null}
      </View>
    </View>
  );
}

/**
 * The sign that more tabs sit off one end: a small muted arrow in its own column beside the
 * tabs, level with their icons, with a hairline between. It never covers a label. The whole
 * column, 48 wide and the bar's full height, is the target; a tap scrolls that way. Screen
 * readers skip it, because the bar already says it scrolls and every tab is in their list.
 */
function MoreCue({ direction, onPress }: { direction: 1 | -1; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      focusable={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={({ pressed }: { pressed: boolean }) => [styles.cue, direction === 1 ? styles.cueEnd : styles.cueStart, pressed && { opacity: 0.6 }]}>
      <Icon name={direction === 1 ? 'chevron-right' : 'chevron-left'} size={18} tint={color.inkMuted} />
    </Pressable>
  );
}

/** A tab is never narrower than its indicator, which is wider than a 48pt target. */
const TAB_MIN = 56;
const ROW_PAD = space[1];

const styles = StyleSheet.create({
  bar: { backgroundColor: color.paper, borderTopWidth: border.hairline, borderTopColor: color.line },
  frame: { flexDirection: 'row', width: '100%', maxWidth: theme.maxContentWidth, alignSelf: 'center' },
  scroller: { flexGrow: 1, flexShrink: 1 },
  // Level with the tab icons (8 top padding + a 30 indicator), in a column of its own.
  cue: { width: tap.min, minHeight: tap.min, paddingTop: space[2] + 6, alignItems: 'center' },
  cueStart: { borderRightWidth: border.hairline, borderRightColor: color.line },
  cueEnd: { borderLeftWidth: border.hairline, borderLeftColor: color.line },
  row: { flexGrow: 1, paddingHorizontal: ROW_PAD },
  // Each tab starts at its equal share (set inline) and grows past it only when its word needs more.
  tab: { flexGrow: 1, flexShrink: 0, flexBasis: 'auto', minHeight: tap.primary + space[2], paddingTop: space[2], paddingBottom: space[1], alignItems: 'center', gap: 2, borderRadius: radius.sm },
  indicator: { width: 56, height: 30, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  indicatorOn: { backgroundColor: color.primaryTint },
  indicatorPressed: { backgroundColor: color.sunken },
});
