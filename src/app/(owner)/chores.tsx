import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';

import { matchesOwnerList, type OwnerListFilter, sortForList, useMembers, useOccurrences, useRefreshHousehold } from '@/features/chores/data';
import { asApiError, type Occurrence } from '@/lib/api';
import { useMember } from '@/lib/session';
import { theme } from '@/theme';
import { Banner, Button, ChipRow, EmptyState, ErrorState, LoadingRows, Screen, SectionLabel } from '@/ui/core';
import { ChoreRow, DayGroups, dayHeading, DayList } from '@/ui/parts';

const { space } = theme;
const FILTERS: OwnerListFilter[] = ['today', 'upcoming', 'needs_review', 'completed'];
const LABEL: Record<OwnerListFilter, string> = { today: 'Today', upcoming: 'Upcoming', needs_review: 'Needs review', completed: 'Completed' };

const FILTER_ICON = { today: 'clock-outline', upcoming: 'calendar-outline', needs_review: 'eye-check-outline', completed: 'check-circle-outline' } as const;

const EMPTY: Record<OwnerListFilter, { title: string; body: string }> = {
  today: { title: 'Nothing is due today', body: 'Add a chore and choose who does it and by when.' },
  upcoming: { title: 'Nothing coming up', body: 'Repeating chores appear here up to two weeks ahead.' },
  needs_review: { title: 'Nothing to review', body: 'Chores you marked for review wait here after a helper sends a photo.' },
  completed: { title: 'No completed chores yet', body: 'Finished chores from the last 30 days are kept here with their photos.' },
};

export default function OwnerChores() {
  const { today, timezone } = useMember();
  const params = useLocalSearchParams<{ filter?: string }>();
  // The route holds the filter: Home links set it, and a tapped chip writes it back, so a
  // Home link always applies even when the owner changed the chip since.
  const filter: OwnerListFilter = params.filter && (FILTERS as string[]).includes(params.filter) ? (params.filter as OwnerListFilter) : 'today';
  const setFilter = (value: OwnerListFilter) => router.setParams({ filter: value });

  const occurrences = useOccurrences();
  const members = useMembers();
  const refresh = useRefreshHousehold();

  const all = useMemo(() => occurrences.data ?? [], [occurrences.data]);
  const count = (f: OwnerListFilter) => all.filter((o) => matchesOwnerList(o, f, today)).length;
  const shown = useMemo(() => {
    const list = all.filter((o) => matchesOwnerList(o, filter, today));
    if (filter === 'completed') return sortForList(list, true).slice(0, 60);
    if (filter === 'needs_review') return sortForList(list);
    // Today and Upcoming read as a day: morning to night.
    return [...list].sort((a, b) => a.due_at.localeCompare(b.due_at));
  }, [all, filter, today]);
  const nowId = filter === 'today' ? shown.find((o) => o.status !== 'completed' && o.status !== 'skipped')?.id : undefined;

  const row = (o: Occurrence, index: number, list: Occurrence[], onRail: boolean) => (
    <ChoreRow
      key={o.id}
      occurrence={o}
      today={today}
      timezone={timezone}
      forOwner
      assignee={members.byId.get(o.assignee_membership_id)?.display_name ?? null}
      rail={onRail ? { first: index === 0, last: index === list.length - 1 } : undefined}
      current={o.id === nowId}
      onPress={() => router.push({ pathname: '/occurrence/[id]', params: { id: o.id } })}
    />
  );

  // Upcoming is grouped by day so tomorrow and next week do not read as one list.
  const groups = useMemo(() => {
    if (filter !== 'upcoming') return null;
    const map = new Map<string, Occurrence[]>();
    for (const o of shown) map.set(o.local_date, [...(map.get(o.local_date) ?? []), o]);
    return [...map.entries()];
  }, [filter, shown]);

  return (
    <Screen title="Chores" onRefresh={refresh} edges={['top']} tabbed right={<Button label="Add chore" variant="tint" icon="plus" compact onPress={() => router.push('/chore/new')} />}>
      <ChipRow
        bleed
        label="Filter chores"
        value={filter}
        onChange={setFilter}
        options={FILTERS.map((f) => ({ value: f, label: LABEL[f], icon: FILTER_ICON[f], count: f === 'today' || f === 'needs_review' ? count(f) : undefined }))}
      />
      {occurrences.isPending ? (
        <LoadingRows rows={4} label="Loading chores" />
      ) : occurrences.isError && all.length === 0 ? (
        <ErrorState message={asApiError(occurrences.error).app.message} onRetry={() => void occurrences.refetch()} />
      ) : (
        <>
          {occurrences.isError ? <Banner tone="waiting" message="Could not refresh. This list may be a little old." actionLabel="Try again" onAction={() => void occurrences.refetch()} /> : null}
          {shown.length === 0 ? (
            <EmptyState art={filter === 'completed' ? 'chores' : 'allClear'} title={EMPTY[filter].title} body={EMPTY[filter].body} actionLabel={filter === 'today' ? 'Add a chore' : undefined} onAction={() => router.push('/chore/new')} />
          ) : groups ? (
            <DayList>
              {groups.map(([date, list]) => (
                <View key={date} style={{ gap: space[2] }}>
                  <SectionLabel count={list.length}>{dayHeading(date, today)}</SectionLabel>
                  {list.map((o, i) => row(o, i, list, true))}
                </View>
              ))}
            </DayList>
          ) : filter === 'today' ? (
            // Today reads in parts of the day; open work from earlier days leads.
            <DayGroups items={shown} today={today} renderRow={(o, i, list) => row(o, i, list, true)} />
          ) : (
            <View style={{ gap: space[2] }}>{shown.map((o, i) => row(o, i, shown, false))}</View>
          )}
        </>
      )}
    </Screen>
  );
}
