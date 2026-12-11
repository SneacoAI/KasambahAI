import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { dateParts } from '@/domain/dates';
import { formatPeso } from '@/domain/money';
import { color, theme } from '@/theme';
import { styles as core, Text } from '@/ui/core';
import { GrowBar } from '@/ui/motion';

const { space, radius } = theme;
const HEIGHT = 96;

type Week = { start: string; end: string; total: string };

const range = (w: Week) => {
  const a = dateParts(w.start);
  const b = dateParts(w.end);
  return { short: `${a.day}–${b.day}`, long: `${a.monthShort} ${a.day} to ${b.day}` };
};

/**
 * Spending by week of the month: one series, so no legend; the heading names it.
 * Bars share one zero baseline. The selected week is solid `ink` (the card's deep ink, 8:1 on
 * marigold); the others are the same ink at 65% (about 3.4:1). Bars grow in once, in a third of a second. Every bar is a
 * button that states its dates and amount, and the selected week is written out below,
 * so the chart is never the only way to read the numbers.
 */
export function WeekBars({ weeks, today, ink = color.primaryInk }: { weeks: Week[]; today: string; ink?: string }) {
  const current = Math.max(0, weeks.findIndex((w) => today >= w.start && today <= w.end));
  const [picked, setPicked] = useState<number | null>(null);
  const selected = picked ?? current;
  const totals = weeks.map((w) => Number(w.total));
  const max = Math.max(...totals, 1);
  const chosen = weeks[selected];

  return (
    <View style={{ gap: space[2] }}>
      <View style={styles.plot} accessibilityRole="radiogroup" accessibilityLabel="Spending by week">
        {weeks.map((w, index) => {
          const value = totals[index];
          const on = index === selected;
          return (
            <Pressable
              key={w.start}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={`${range(w).long}, ${formatPeso(value)}`}
              onPress={() => setPicked(index)}
              style={({ focused }: { pressed: boolean; focused?: boolean }) => [styles.column, focused && core.focus]}>
              <View style={[styles.track, { borderBottomColor: ink }]}>
                <GrowBar height={value === 0 ? 2 : Math.max(4, Math.round((value / max) * HEIGHT))} style={[styles.bar, { backgroundColor: ink, opacity: on ? 1 : 0.65 }]} />
              </View>
              <Text variant="small" center style={{ color: ink, fontFamily: on ? theme.fonts.bodyBold : theme.fonts.body }}>
                {range(w).short}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {chosen ? (
        <Text variant="small" accessibilityLiveRegion="polite" style={{ color: ink }}>
          {range(chosen).long}: <Text variant="smallStrong" style={{ color: ink }}>{formatPeso(Number(chosen.total))}</Text>
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  plot: { flexDirection: 'row', alignItems: 'flex-end', gap: space[2] },
  column: { flex: 1, gap: space[1], minHeight: theme.tap.min, justifyContent: 'flex-end', borderRadius: radius.sm },
  track: { height: HEIGHT, justifyContent: 'flex-end', borderBottomWidth: 1 },
  bar: { borderTopLeftRadius: 6, borderTopRightRadius: 6 },
});
