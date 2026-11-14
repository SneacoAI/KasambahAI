import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { dateParts } from '@/domain/dates';
import { formatPeso } from '@/domain/money';
import { color, theme } from '@/theme';
import { styles as core, Text } from '@/ui/core';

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
 * Bars use the deep accent (6:1 on white) and share one zero baseline. Every bar is a
 * button that states its dates and amount, and the selected week is written out below,
 * so the chart is never the only way to read the numbers.
 */
export function WeekBars({ weeks, today }: { weeks: Week[]; today: string }) {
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
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${range(w).long}, ${formatPeso(value)}`}
              onPress={() => setPicked(index)}
              style={({ focused }: { pressed: boolean; focused?: boolean }) => [styles.column, focused && core.focus]}>
              <View style={styles.track}>
                <View style={[styles.bar, { height: value === 0 ? 2 : Math.max(4, Math.round((value / max) * HEIGHT)) }, on ? styles.barOn : styles.barOff]} />
              </View>
              <Text variant="small" tone={on ? 'ink' : 'muted'} center style={on ? { fontFamily: theme.fonts.bodyBold } : undefined}>
                {range(w).short}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {chosen ? (
        <Text variant="small" tone="muted" accessibilityLiveRegion="polite">
          {range(chosen).long}: <Text variant="smallStrong">{formatPeso(Number(chosen.total))}</Text>
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  plot: { flexDirection: 'row', alignItems: 'flex-end', gap: space[2] },
  column: { flex: 1, gap: space[1], minHeight: theme.tap.min, justifyContent: 'flex-end', borderRadius: radius.sm },
  track: { height: HEIGHT, justifyContent: 'flex-end', borderBottomWidth: 1, borderBottomColor: color.line },
  bar: { borderTopLeftRadius: 4, borderTopRightRadius: 4 },
  barOn: { backgroundColor: color.primaryInk },
  barOff: { backgroundColor: color.line },
});
