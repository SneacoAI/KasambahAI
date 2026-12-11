import { useQuery } from '@tanstack/react-query';
import { StyleSheet, View } from 'react-native';

import { addDays, formatTime } from '@/domain/dates';
import { useRefreshHousehold } from '@/features/chores/data';
import { asApiError, listSharedChildRecords } from '@/lib/api';
import { useMember } from '@/lib/session';
import { color, theme } from '@/theme';
import { Badge, Card, EmptyState, ErrorState, Icon, LoadingRows, Screen, SectionLabel, Text } from '@/ui/core';
import { dayHeading, DayList } from '@/ui/parts';

import { KidsEventRow, useKidsTimeline } from './shared';

const { space, radius } = theme;
const TAB_LABEL: Record<string, string> = { school: 'School', meals: 'Meals', medicine: 'Medicine', notes: 'Note' };

/** A helper's Kids tab: only what is assigned to them, and only the notes shared with them. */
export function KidsTasksScreen() {
  const { workspaceId, today, membershipId } = useMember();
  const refresh = useRefreshHousehold();
  const timeline = useKidsTimeline();
  const shared = useQuery({ queryKey: ['kids', 'shared', workspaceId], queryFn: () => listSharedChildRecords(workspaceId), refetchInterval: 60_000 });

  // Today and the next three days, plus anything still open from yesterday.
  const mine = (timeline.data ?? []).filter((o) => o.assignee_membership_id === membershipId && o.local_date <= addDays(today, 3) && (o.local_date >= today || o.status === 'scheduled'));
  const days = [...new Set(mine.map((o) => o.local_date))];
  const openToday = mine.filter((o) => o.local_date === today && o.status === 'scheduled').length;

  return (
    <Screen title="Kids" onRefresh={refresh} edges={['top']} tabbed>
      {timeline.data && mine.length > 0 ? (
        <View style={styles.summary}>
          <Icon name="account-child-outline" tint={color.kidsInk} />
          <Text variant="bodyStrong" style={{ color: color.kidsInk, flex: 1 }}>
            {openToday === 0 ? 'No Kids tasks left for you today.' : openToday === 1 ? '1 Kids task for you today.' : `${openToday} Kids tasks for you today.`}
          </Text>
        </View>
      ) : null}
      {timeline.isPending ? (
        <LoadingRows rows={3} label="Loading your Kids tasks" />
      ) : timeline.isError && mine.length === 0 ? (
        <ErrorState message={asApiError(timeline.error).app.message} onRetry={() => void timeline.refetch()} />
      ) : mine.length === 0 ? (
        <EmptyState art="allClear" title="Wala pang naka-assign." body="Pick-ups, meals and reminders the owner gives you will appear here." />
      ) : (
        <DayList>
          {days.map((d) => (
            <View key={d} style={{ gap: space[2] }}>
              <SectionLabel>{dayHeading(d, today)}</SectionLabel>
              {mine
                .filter((o) => o.local_date === d)
                .map((o) => (
                  <KidsEventRow key={o.id} event={o} showChild />
                ))}
            </View>
          ))}
        </DayList>
      )}

      {shared.isPending ? (
        <LoadingRows rows={2} label="Loading shared notes" />
      ) : shared.isError ? (
        <ErrorState message={asApiError(shared.error).app.message} onRetry={() => void shared.refetch()} />
      ) : (shared.data ?? []).length > 0 ? (
        <View style={{ gap: space[2] }}>
          <SectionLabel>Shared with you by the owner</SectionLabel>
          {(shared.data ?? []).map((r) => (
            <Card key={r.id} style={{ gap: space[2] }}>
              <Text variant="small" tone="muted" style={theme.tabular}>
                {TAB_LABEL[r.tab]}
                {r.time_of_day ? ` · ${formatTime(r.time_of_day)}` : ''}
              </Text>
              <Text variant="bodyStrong">{r.title}</Text>
              {r.body ? <Text variant="body">{r.body}</Text> : null}
              <Badge label="Shared by the owner" tone="info" icon="account-check-outline" />
            </Card>
          ))}
        </View>
      ) : null}
      <Text variant="small" tone="muted">
        You see only what is assigned to you or shared with you. Follow the owner&apos;s instructions as written.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  summary: { flexDirection: 'row', alignItems: 'center', gap: space[3], padding: space[4], borderRadius: radius.md, backgroundColor: color.kids },
});
