import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { addDays, formatTime } from '@/domain/dates';
import { type ChildEventKind, type ChildOccurrence, listChildOccurrences } from '@/lib/api';
import { useMember } from '@/lib/session';
import { color, theme } from '@/theme';
import { Badge, type BadgeTone, Icon, type IconName, styles as core, Text } from '@/ui/core';

const { space, radius } = theme;

export const KIND_LABEL: Record<ChildEventKind, string> = { activity: 'Activity', school: 'School', meal: 'Meal', medicine: 'Medicine reminder' };
export const KIND_ICON: Record<ChildEventKind, IconName> = { activity: 'run', school: 'school-outline', meal: 'silverware-fork-knife', medicine: 'bell-outline' };

/** A medicine reminder is "acknowledged": someone saw it. It is never shown as a dose given. */
export const EVENT_STATUS: Record<ChildOccurrence['status'], { label: string; tone: BadgeTone; icon?: IconName }> = {
  scheduled: { label: 'To do', tone: 'neutral' },
  done: { label: 'Done', tone: 'done', icon: 'check' },
  acknowledged: { label: 'Reminder acknowledged', tone: 'info', icon: 'eye-check-outline' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
};

/** Today and the next week. The server returns everything to the owner and only assigned events to a helper. */
export function useKidsTimeline() {
  const { workspaceId, today } = useMember();
  return useQuery({
    queryKey: ['kids', 'timeline', workspaceId, today],
    queryFn: () => listChildOccurrences(workspaceId, addDays(today, -1), addDays(today, 7)),
    refetchInterval: 30_000,
  });
}

export function KidsEventRow({ event, who, showChild }: { event: ChildOccurrence; who?: string | null; showChild?: boolean }) {
  const status = EVENT_STATUS[event.status];
  const meta = [formatTime(event.start_time), showChild ? event.child_name : null, who].filter(Boolean).join(' · ');
  const open = event.status === 'scheduled';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${event.title}. ${KIND_LABEL[event.kind]}. ${status.label}. ${meta}`}
      onPress={() => router.push({ pathname: '/kids-event/[id]', params: { id: event.id } })}
      style={({ pressed, focused }: { pressed: boolean; focused?: boolean }) => [styles.row, pressed && { transform: [{ scale: 0.98 }], backgroundColor: color.line }, focused && core.focus]}>
      <Icon name={KIND_ICON[event.kind]} tint={open ? color.kidsInk : color.inkMuted} size={24} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong" tone={open ? 'ink' : 'muted'}>
          {event.title}
        </Text>
        <Text variant="small" tone="muted">
          {meta}
        </Text>
        {!open ? (
          <View style={{ marginTop: space[1] }}>
            <Badge label={status.label} tone={status.tone} icon={status.icon} />
          </View>
        ) : null}
      </View>
      <Icon name="chevron-right" tint={color.inkMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[3], paddingHorizontal: space[4], minHeight: 68, backgroundColor: color.sunken, borderRadius: radius.md },
});
