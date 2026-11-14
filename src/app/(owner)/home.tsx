import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';

import { isDueToday, isUnresolved } from '@/domain/chores';
import { formatInstantTime, instantLocalDate, relativeDay } from '@/domain/dates';
import { greeting, ownerDayLine } from '@/domain/greeting';
import { useMembers, useOccurrences, useRefreshHousehold } from '@/features/chores/data';
import { HeaderActions } from '@/features/header';
import { describeActivity } from '@/features/home/activity';
import { asApiError, fetchHomeSummary, listActivity, type Occurrence } from '@/lib/api';
import { useMember } from '@/lib/session';
import { color, theme } from '@/theme';
import { Banner, Button, EmptyState, ErrorState, LinkButton, LoadingRows, Screen, SectionLabel, Text } from '@/ui/core';
import { ChoreRow, DaySummary, Greeting, LinkRow } from '@/ui/parts';

const { space } = theme;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const SHOWN = 5;

export default function OwnerHome() {
  const { workspaceId, householdName, profile, today, timezone } = useMember();
  const refresh = useRefreshHousehold();
  const members = useMembers();
  const occurrences = useOccurrences();
  const summary = useQuery({ queryKey: ['home', workspaceId], queryFn: () => fetchHomeSummary(workspaceId), refetchInterval: 20_000 });
  const activity = useQuery({ queryKey: ['activity', workspaceId], queryFn: () => listActivity(workspaceId, 8), refetchInterval: 30_000 });

  const helpers = (members.data ?? []).filter((m) => m.role === 'helper' && m.status === 'active').length;
  const s = summary.data;
  // The day, morning to night. The first chore still open is where the day is now.
  const day = useMemo(() => (occurrences.data ?? []).filter((o) => isDueToday(o, today)).sort((a, b) => a.due_at.localeCompare(b.due_at)), [occurrences.data, today]);
  const nowId = day.find((o) => o.status !== 'completed')?.id;
  // Open work from earlier days is not part of today's count, so it is called out on its own.
  const earlier = (occurrences.data ?? []).filter((o) => o.local_date < today && isUnresolved(o.status)).length;
  const open = (o: Occurrence) => router.push({ pathname: '/occurrence/[id]', params: { id: o.id } });
  const lines = (activity.data ?? [])
    .map((e) => ({ e, text: describeActivity(e, e.actor_membership_id ? (members.byId.get(e.actor_membership_id)?.display_name ?? null) : null) }))
    .filter((x): x is { e: (typeof x)['e']; text: string } => x.text !== null)
    .slice(0, 5);

  return (
    <Screen right={<HeaderActions />} onRefresh={refresh} edges={['top']} tabbed>
      {summary.isPending ? (
        <LoadingRows rows={3} label="Loading today" />
      ) : summary.isError && !s ? (
        <ErrorState message={asApiError(summary.error).app.message} onRetry={() => void summary.refetch()} />
      ) : s ? (
        <>
          <View style={{ gap: space[1] }}>
            <SectionLabel>{householdName}</SectionLabel>
            <Greeting hello={greeting(timezone, profile?.display_name)} line={ownerDayLine(s.chores_completed_today, s.chores_due_today)} />
          </View>

          <DaySummary done={s.chores_completed_today} total={s.chores_due_today}>
            {s.chores_needs_review > 0 ? (
              <>
                <Text variant="bodyStrong">{plural(s.chores_needs_review, 'chore is', 'chores are')} waiting for your review</Text>
                <LinkButton label="Review now" icon="arrow-right" onPress={() => router.push({ pathname: '/chores', params: { filter: 'needs_review' } })} />
              </>
            ) : s.chores_blocked > 0 ? (
              <>
                <Text variant="bodyStrong" tone="danger">
                  {plural(s.chores_blocked, 'problem', 'problems')} reported
                </Text>
                <LinkButton label="See what happened" icon="arrow-right" tone="danger" onPress={() => router.push({ pathname: '/chores', params: { filter: 'today' } })} />
              </>
            ) : (
              <>
                <Text variant="bodyStrong">Nothing is waiting on you.</Text>
                <Text variant="small" tone="muted">
                  {s.chores_due_today === 0 ? 'A quiet day so far.' : 'You will be told when a photo comes in.'}
                </Text>
              </>
            )}
          </DaySummary>
          {s.chores_needs_review > 0 && s.chores_blocked > 0 ? (
            <LinkRow
              icon="alert"
              tint={color.dangerTint}
              ink={color.danger}
              title={`${plural(s.chores_blocked, 'problem', 'problems')} reported`}
              detail="A helper could not finish. Read why, then decide."
              onPress={() => router.push({ pathname: '/chores', params: { filter: 'today' } })}
            />
          ) : null}
          {summary.isError ? <Banner tone="waiting" message="Could not refresh. These numbers may be a little old." actionLabel="Try again" onAction={() => void summary.refetch()} /> : null}
        </>
      ) : null}

      {members.data && helpers === 0 ? (
        <LinkRow
          icon="qrcode"
          tint={color.primaryTint}
          ink={color.onPrimary}
          title="Add your first helper"
          detail="Show a QR code. They scan it, verify their number and join."
          onPress={() => router.push('/invite')}
        />
      ) : null}

      {earlier > 0 ? (
        <LinkRow
          icon="clock-alert-outline"
          tint={color.waitingTint}
          ink={color.waiting}
          title={`${plural(earlier, 'chore is', 'chores are')} still open from earlier days`}
          detail="Late work stays in view until it is done or you skip it."
          onPress={() => router.push({ pathname: '/chores', params: { filter: 'today' } })}
        />
      ) : null}

      <View style={{ gap: space[3] }}>
        <SectionLabel>Today, morning to night</SectionLabel>
        {occurrences.isPending ? (
          <LoadingRows rows={2} label="Loading today's chores" />
        ) : day.length === 0 ? (
          <EmptyState title="Nothing planned for today" body="Add a chore and choose who does it and by when." actionLabel="Add a chore" onAction={() => router.push('/chore/new')} />
        ) : (
          <View style={{ gap: space[2] }}>
            {day.slice(0, SHOWN).map((o, index, list) => (
              <ChoreRow
                key={o.id}
                occurrence={o}
                today={today}
                timezone={timezone}
                forOwner
                assignee={members.byId.get(o.assignee_membership_id)?.display_name ?? null}
                rail={{ first: index === 0, last: index === list.length - 1 }}
                current={o.id === nowId}
                onPress={() => open(o)}
              />
            ))}
            {day.length > SHOWN ? <Button label={`See all ${day.length} for today`} variant="quiet" compact onPress={() => router.push('/chores')} /> : null}
          </View>
        )}
      </View>

      {lines.length > 0 ? (
        <View style={{ gap: space[3] }}>
          <SectionLabel>Lately</SectionLabel>
          <View style={{ gap: space[3] }}>
            {lines.map(({ e, text }) => (
              <View key={e.id} style={{ gap: 2 }}>
                <Text variant="body">{text}</Text>
                <Text variant="small" tone="muted">
                  {relativeDay(instantLocalDate(e.created_at, timezone), today)} {formatInstantTime(e.created_at, timezone)}
                </Text>
              </View>
            ))}
          </View>
        </View>
      ) : null}
    </Screen>
  );
}
