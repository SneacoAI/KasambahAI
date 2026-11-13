import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { View } from 'react-native';

import { formatInstantTime, instantLocalDate, relativeDay } from '@/domain/dates';
import { useMembers, useRefreshHousehold } from '@/features/chores/data';
import { HeaderActions } from '@/features/header';
import { describeActivity } from '@/features/home/activity';
import { asApiError, fetchHomeSummary, listActivity } from '@/lib/api';
import { useMember } from '@/lib/session';
import { color, theme } from '@/theme';
import { Banner, Card, ErrorState, LoadingRows, Screen, SectionLabel, Text } from '@/ui/core';
import { DayHeader, LinkRow, ModuleTile, ProgressBar } from '@/ui/parts';

const { space } = theme;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export default function OwnerHome() {
  const { workspaceId, householdName, today, timezone } = useMember();
  const refresh = useRefreshHousehold();
  const members = useMembers();
  const summary = useQuery({ queryKey: ['home', workspaceId], queryFn: () => fetchHomeSummary(workspaceId), refetchInterval: 20_000 });
  const activity = useQuery({ queryKey: ['activity', workspaceId], queryFn: () => listActivity(workspaceId, 12), refetchInterval: 30_000 });

  const helpers = (members.data ?? []).filter((m) => m.role === 'helper' && m.status === 'active').length;
  const s = summary.data;
  const lines = (activity.data ?? [])
    .map((e) => ({ e, text: describeActivity(e, e.actor_membership_id ? (members.byId.get(e.actor_membership_id)?.display_name ?? null) : null) }))
    .filter((x): x is { e: (typeof x)['e']; text: string } => x.text !== null);

  return (
    <Screen title={householdName} right={<HeaderActions />} onRefresh={refresh} edges={['top']}>
      {summary.isPending ? (
        <LoadingRows rows={2} label="Loading today" />
      ) : summary.isError && !s ? (
        <ErrorState message={asApiError(summary.error).app.message} onRetry={() => void summary.refetch()} />
      ) : s ? (
        <>
          <DayHeader
            date={s.today ?? today}
            label="Today's chores"
            figure={`${s.chores_completed_today}/${s.chores_due_today}`}
            caption={
              s.chores_due_today === 0
                ? 'Nothing is due today'
                : s.chores_completed_today === s.chores_due_today
                  ? 'All done for today'
                  : `${s.chores_due_today - s.chores_completed_today} still open`
            }
          />
          <ProgressBar done={s.chores_completed_today} total={s.chores_due_today} />
          {summary.isError ? <Banner tone="waiting" message="Could not refresh. These numbers may be a little old." actionLabel="Try again" onAction={() => void summary.refetch()} /> : null}

          <View style={{ gap: space[3] }}>
            <SectionLabel>Needs you</SectionLabel>
            {s.chores_needs_review > 0 ? (
              <LinkRow
                icon="timer-sand"
                tint={color.waitingTint}
                ink={color.waiting}
                title={`${plural(s.chores_needs_review, 'chore is', 'chores are')} waiting for your review`}
                detail="Look at the photo, then approve or ask for a redo."
                onPress={() => router.push({ pathname: '/chores', params: { filter: 'needs_review' } })}
              />
            ) : null}
            {s.chores_blocked > 0 ? (
              <LinkRow
                icon="alert"
                tint={color.dangerTint}
                ink={color.danger}
                title={`${plural(s.chores_blocked, 'problem', 'problems')} reported`}
                detail="A helper could not finish. Read why, then decide."
                onPress={() => router.push({ pathname: '/chores', params: { filter: 'today' } })}
              />
            ) : null}
            {s.chores_needs_review === 0 && s.chores_blocked === 0 ? (
              <Text variant="body" tone="muted">
                Nothing is waiting on you.
              </Text>
            ) : null}
            {members.data && helpers === 0 ? (
              <LinkRow
                icon="qrcode"
                tint={color.primaryTint}
                ink={color.primaryInk}
                title="Add your first helper"
                detail="Show a QR code. They scan it, verify their number and join."
                onPress={() => router.push('/helpers/invite')}
              />
            ) : null}
          </View>
        </>
      ) : null}

      <View style={{ gap: space[3] }}>
        <SectionLabel>Household</SectionLabel>
        <View style={{ flexDirection: 'row', gap: space[3] }}>
          <ModuleTile label="Chores" icon="format-list-checks" tint={color.chores} ink={color.choresInk} onPress={() => router.push('/chores')} />
          <ModuleTile
            label="Helpers"
            icon="account-group-outline"
            tint={color.kids}
            ink={color.kidsInk}
            detail={members.data ? plural(helpers, 'active', 'active') : undefined}
            onPress={() => router.push('/helpers')}
          />
        </View>
      </View>

      <View style={{ gap: space[3] }}>
        <SectionLabel>Recent activity</SectionLabel>
        {activity.isPending ? (
          <LoadingRows rows={2} label="Loading recent activity" />
        ) : activity.isError ? (
          <Banner tone="waiting" message="Recent activity could not load." actionLabel="Try again" onAction={() => void activity.refetch()} />
        ) : lines.length === 0 ? (
          <Text variant="body" tone="muted">
            Chores sent, approved or changed will be listed here.
          </Text>
        ) : (
          <Card style={{ gap: 0, paddingVertical: space[1] }}>
            {lines.map(({ e, text }, index) => (
              <View key={e.id} style={{ paddingVertical: space[3], borderTopWidth: index === 0 ? 0 : 1, borderTopColor: color.line, gap: 2 }}>
                <Text variant="body">{text}</Text>
                <Text variant="small" tone="muted">
                  {relativeDay(instantLocalDate(e.created_at, timezone), today)} {formatInstantTime(e.created_at, timezone)}
                </Text>
              </View>
            ))}
          </Card>
        )}
      </View>
    </Screen>
  );
}
