import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, View } from 'react-native';

import { color, theme } from '@/theme';

import { styles as core, Text } from './core';

const { space, radius, tap } = theme;

/**
 * The owner's tabs as one floating pill. The selected tab is a white pill inside it;
 * the label is always shown, so nothing depends on recognising an icon.
 */
export function FloatingTabBar({ state, descriptors, navigateToTab, insets }: BottomTabBarProps) {
  const wide = state.routes.length >= 4;
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: Math.max(insets.bottom, space[4]) }]}>
      <View style={[styles.bar, wide && styles.barWide]} accessibilityRole="tablist">
        {state.routes.map((route, index) => {
          const options = descriptors[route.key].options;
          const label = typeof options.title === 'string' ? options.title : route.name;
          const selected = state.index === index;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityLabel={label}
              accessibilityState={{ selected }}
              onPress={() => {
                if (!selected) navigateToTab(route.key);
              }}
              style={({ pressed, focused }: { pressed: boolean; focused?: boolean }) => [styles.tab, wide && styles.tabWide, selected && styles.tabOn, pressed && { opacity: 0.8 }, focused && core.focus]}>
              <Text variant={wide ? 'utility' : 'smallStrong'} numberOfLines={1} style={{ color: selected ? color.ink : color.paper }}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  bar: { flexDirection: 'row', gap: space[1], padding: 6, borderRadius: radius.pill, backgroundColor: color.ink },
  tab: { minHeight: tap.min, minWidth: 84, paddingHorizontal: space[5], borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  tabOn: { backgroundColor: color.paper },
  barWide: { alignSelf: 'stretch', marginHorizontal: space[3], gap: 0, padding: 4 },
  // Longer labels take the room they need, so none is cut off on a narrow phone.
  tabWide: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto', minWidth: 0, paddingHorizontal: space[2] },
});
