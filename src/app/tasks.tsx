import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { type HelperFilter, isUnresolved, matchesHelperFilter } from '@/domain/chores';
import { relativeDay } from '@/domain/dates';
import { sortForList, useOccurrences, useRefreshHousehold } from '@/features/chores/data';
import { MemberGate } from '@/features/gate';
import { HeaderActions } from '@/features/header';
import { asApiError, type Occurrence } from '@/lib/api';
import { useMember } from '@/lib/session';
import { theme } from '@/theme';
import { Banner, ChipRow, EmptyState, ErrorState, LoadingRows, Screen, SectionLabel, Text } from '@/ui/core';
import { ChoreRow, DayHeader } from '@/ui/parts';

const { space } = theme;
const FILTERS: HelperFilter[] = ['today', 'upcoming', 'completed'];
const LABEL: Record<HelperFilter, string> = { today: 'Today', upcoming: 'Upcoming', completed: 'Completed' };

const EMPTY: Record<HelperFilter, { title: string; body: string }> = {
  today: { title: 'Wala nang gawain ngayon.', body: 'Nothing is left for today. New chores from the owner will appear here.' },
  upcoming: { title: 'Nothing coming up', body: 'Chores for the next two weeks will appear here.' },
  completed: { title: 'No finished chores yet', body: 'Chores you finish are kept here with the time they were done.' },
};

function MyTasks() {
  const { today, timezone, membershipId } = useMember();
  const [filter, setFilter] = useState<HelperFilter>('today');
  const occurrences = useOccurrences();
  const refresh = useRefreshHousehold();

  // The server already sends a helper only their own chores; this keeps an owner's own list tidy too.
  const mine = useMemo(() => (occurrences.data ?? []).filter((o) => o.assignee_membership_id === membershipId), [occurrences.data, membershipId]);
  const todays = mine.filter((o) => o.local_date === today && o.status !== 'skipped');
  // Work waiting for the owner's review is not the helper's to do, so it is not counted as left.
  const left = mine.filter((o) => matchesHelperFilter(o, 'today', today) && isUnresolved(o.status) && o.status !== 'needs_review').length;
  const shown = useMemo(() => {
    const list = mine.filter((o) => matchesHelperFilter(o, filter, today));
    if (filter === 'completed') return sortForList(list, true).slice(0, 60);
    if (filter === 'upcoming') return [...list].sort((a, b) => a.due_at.localeCompare(b.due_at));
    return sortForList(list);
  }, [mine, filter, today]);

  const row = (o: Occurrence) => (
    <ChoreRow key={o.id} occurrence={o} today={today} timezone={timezone} onPress={() => router.push({ pathname: '/occurrence/[id]', params: { id: o.id } })} />
  );
  const groups = useMemo(() => {
    if (filter !== 'upcoming') return null;
    const map = new Map<string, Occurrence[]>();
    for (const o of shown) map.set(o.local_date, [...(map.get(o.local_date) ?? []), o]);
    return [...map.entries()];
  }, [filter, shown]);

  return (
    <Screen title="My tasks" right={<HeaderActions />} onRefresh={refresh}>
      <DayHeader
        date={today}
        label="Left today"
        figure={occurrences.isPending ? '–' : String(left)}
        caption={occurrences.isPending ? undefined : todays.length === 0 ? 'No chores today' : `of ${todays.length} ${todays.length === 1 ? 'chore' : 'chores'} today`}
      />
      <ChipRow
        label="Filter my tasks"
        value={filter}
        onChange={setFilter}
        options={FILTERS.map((f) => ({ value: f, label: LABEL[f], count: f === 'today' ? mine.filter((o) => matchesHelperFilter(o, 'today', today)).length : undefined }))}
      />
      {occurrences.isPending ? (
        <LoadingRows rows={3} label="Loading your chores" />
      ) : occurrences.isError && mine.length === 0 ? (
        <ErrorState message={asApiError(occurrences.error).app.message} onRetry={() => void occurrences.refetch()} />
      ) : (
        <>
          {occurrences.isError ? <Banner tone="waiting" message="Could not refresh. This list may be a little old." actionLabel="Try again" onAction={() => void occurrences.refetch()} /> : null}
          {shown.length === 0 ? (
            <EmptyState title={mine.length === 0 ? 'Wala pang naka-assign.' : EMPTY[filter].title} body={mine.length === 0 ? 'Makikita mo rito ang mga gawain mo. Nothing is assigned to you yet.' : EMPTY[filter].body} />
          ) : groups ? (
            groups.map(([date, list]) => (
              <View key={date} style={{ gap: space[2] }}>
                <SectionLabel>{relativeDay(date, today)}</SectionLabel>
                {list.map(row)}
              </View>
            ))
          ) : (
            <View style={{ gap: space[2] }}>{shown.map(row)}</View>
          )}
        </>
      )}
      <Text variant="small" tone="muted">
        You see only what is assigned to you.
      </Text>
    </Screen>
  );
}

export default function Tasks() {
  return (
    <MemberGate>
      <MyTasks />
    </MemberGate>
  );
}
