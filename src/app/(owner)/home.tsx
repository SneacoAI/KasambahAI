import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { ScrollView, View } from 'react-native';

import { isDueToday, isUnresolved } from '@/domain/chores';
import { formatInstantTime, instantLocalDate, relativeDay } from '@/domain/dates';
import { greeting, ownerDayLine, shortName } from '@/domain/greeting';
import { formatPeso } from '@/domain/money';
import { useMembers, useOccurrences, useRefreshHousehold } from '@/features/chores/data';
import { HeaderActions } from '@/features/header';
import { describeActivity } from '@/features/home/activity';
import { asApiError, fetchHomeSummary, fetchHouseholdOverview, listActivity, type Occurrence } from '@/lib/api';
import { useMember } from '@/lib/session';
import { color, theme } from '@/theme';
import { Banner, Button, EmptyState, LoadingRows, Screen, SectionLabel, Text } from '@/ui/core';
import { ChoreRow, DaySummary, Hero, LinkRow, ModuleTile, PersonRing } from '@/ui/parts';

const { space } = theme;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const SHOWN = 5;

export default function OwnerHome() {
  const { workspaceId, householdName, profile, today, timezone } = useMember();
  const refresh = useRefreshHousehold();
  const members = useMembers();
  const occurrences = useOccurrences();
  const summary = useQuery({ queryKey: ['home', workspaceId], queryFn: () => fetchHomeSummary(workspaceId), refetchInterval: 20_000 });
  const activity = useQuery({ queryKey: ['activity', workspaceId], queryFn: () => listActivity(workspaceId, 30), refetchInterval: 30_000 });
  const overview = useQuery({ queryKey: ['home', workspaceId, 'modules'], queryFn: () => fetchHouseholdOverview(workspaceId), refetchInterval: 30_000 });
  const m = overview.data;

  const s = summary.data;
  // The day, morning to night. The first chore still open is where the day is now.
  const day = useMemo(() => (occurrences.data ?? []).filter((o) => isDueToday(o, today)).sort((a, b) => a.due_at.localeCompare(b.due_at)), [occurrences.data, today]);
  const nowId = day.find((o) => o.status !== 'completed')?.id;
  // Open work from earlier days is not part of today's count, so it is called out on its own.
  const earlier = (occurrences.data ?? []).filter((o) => o.local_date < today && isUnresolved(o.status)).length;
  // Each helper's own day: the people are the point of this app, not only the list.
  const people = (members.data ?? [])
    .filter((m) => m.status === 'active' && (m.role === 'helper' || day.some((o) => o.assignee_membership_id === m.membership_id)))
    .map((m) => {
      const theirs = day.filter((o) => o.assignee_membership_id === m.membership_id);
      return { id: m.membership_id, name: shortName(m.display_name) || 'Helper', done: theirs.filter((o) => o.status === 'completed').length, total: theirs.length };
    });
  const helpers = (members.data ?? []).filter((m) => m.role === 'helper' && m.status === 'active').length;
  const open = (o: Occurrence) => router.push({ pathname: '/occurrence/[id]', params: { id: o.id } });
  const lines = (activity.data ?? [])
    .map((e) => ({ e, text: describeActivity(e, e.actor_membership_id ? (members.byId.get(e.actor_membership_id)?.display_name ?? null) : null) }))
    .filter((x): x is { e: (typeof x)['e']; text: string } => x.text !== null)
    .slice(0, 5);

  const hello = greeting(timezone, profile?.display_name);
  const line = s ? ownerDayLine(s.chores_completed_today, s.chores_due_today) : summary.isError ? 'Today could not load.' : 'Checking on today.';

  return (
    <Screen onRefresh={refresh} edges={[]} tabbed bleed>
      <Hero eyebrow={householdName} hello={hello} line={line} actions={<HeaderActions />}>
        {s ? (
          <DaySummary done={s.chores_completed_today} total={s.chores_due_today}>
            {s.chores_needs_review > 0 ? (
              <>
                <Text variant="bodyStrong" style={{ color: color.onPrimary }}>
                  {plural(s.chores_needs_review, 'chore is', 'chores are')} waiting for your review
                </Text>
                <Button label="Review now" variant="dark" compact onPress={() => router.push({ pathname: '/chores', params: { filter: 'needs_review' } })} />
              </>
            ) : s.chores_blocked > 0 ? (
              <>
                <Text variant="bodyStrong" style={{ color: color.onPrimary }}>
                  {plural(s.chores_blocked, 'problem', 'problems')} reported
                </Text>
                <Button label="See what happened" variant="dark" compact onPress={() => router.push({ pathname: '/chores', params: { filter: 'today' } })} />
              </>
            ) : s.chores_due_today > 0 && s.chores_completed_today >= s.chores_due_today ? (
              <Text variant="bodyStrong" style={{ color: color.onPrimary }}>
                The house is taken care of today. Salamat sa lahat.
              </Text>
            ) : (
              <Text variant="bodyStrong" style={{ color: color.onPrimary }}>
                {s.chores_due_today === 0 ? 'A quiet day. Nothing is waiting on you.' : 'Nothing is waiting on you. You will be told when a photo comes in.'}
              </Text>
            )}
          </DaySummary>
        ) : summary.isError ? (
          <Button label="Try again" variant="dark" compact icon="refresh" onPress={() => void summary.refetch()} />
        ) : null}
      </Hero>

      <View style={{ paddingHorizontal: space[5], gap: space[5] }}>
        {summary.isError ? <Banner tone="waiting" message={s ? 'Could not refresh. These numbers may be a little old.' : asApiError(summary.error).app.message} actionLabel="Try again" onAction={() => void summary.refetch()} /> : null}

        {s && s.chores_needs_review > 0 && s.chores_blocked > 0 ? (
          <LinkRow
            icon="alert"
            tint={color.dangerTint}
            ink={color.danger}
            title={`${plural(s.chores_blocked, 'problem', 'problems')} reported`}
            detail="A helper could not finish. Read why, then decide."
            onPress={() => router.push({ pathname: '/chores', params: { filter: 'today' } })}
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

        {members.data ? (
          <View style={{ gap: space[3] }}>
            <SectionLabel>Your household today</SectionLabel>
            {helpers === 0 ? (
              <LinkRow
                icon="qrcode"
                tint={color.primaryTint}
                ink={color.onPrimary}
                title="Add your first helper"
                detail="Show a QR code. They scan it, verify their number and join."
                onPress={() => router.push('/invite')}
              />
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space[2], paddingRight: space[4] }}>
                {people.map((p) => (
                  <PersonRing key={p.id} name={p.name} done={p.done} total={p.total} onPress={() => router.push('/helpers')} />
                ))}
              </ScrollView>
            )}
          </View>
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

        <View style={{ gap: space[3] }}>
          <SectionLabel>Around the house</SectionLabel>
          <View style={{ flexDirection: 'row', gap: space[3] }}>
            <ModuleTile
              label="Expenses"
              icon="receipt-text-outline"
              tint={color.expenses}
              ink={color.expensesInk}
              detail={m ? (m.expenses_pending_count > 0 ? `${m.expenses_pending_count} to review · ${formatPeso(Number(m.expenses_pending_total))}` : m.expenses_unpaid_count > 0 ? `${m.expenses_unpaid_count} to pay` : 'Nothing to review') : undefined}
              onPress={() => router.push('/expenses')}
            />
            <ModuleTile
              label="Pantry"
              icon="package-variant-closed"
              tint={color.pantry}
              ink={color.pantryInk}
              detail={m ? (m.items === 0 ? 'Nothing added yet' : `${m.low_stock > 0 ? `${m.low_stock} low` : 'All stocked'}${m.shopping_open > 0 ? ` · ${m.shopping_open} to buy` : ''}`) : undefined}
              onPress={() => router.push('/pantry')}
            />
          </View>
          <View style={{ flexDirection: 'row', gap: space[3] }}>
            <ModuleTile
              label="Kids"
              icon="account-child-outline"
              tint={color.kids}
              ink={color.kidsInk}
              detail={m ? (m.children === 0 ? 'No child added yet' : m.events_today === 0 ? 'Nothing planned today' : `${m.events_today} today · ${m.events_open_today} to do`) : undefined}
              onPress={() => router.push('/kids')}
            />
            <ModuleTile
              label="Helpers"
              icon="account-group-outline"
              tint={color.chores}
              ink={color.choresInk}
              detail={members.data ? `${helpers} active` : undefined}
              onPress={() => router.push('/helpers')}
            />
          </View>
          {overview.isError && !m ? <Banner tone="waiting" message="These counts could not load." actionLabel="Try again" onAction={() => void overview.refetch()} /> : null}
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
      </View>
    </Screen>
  );
}
