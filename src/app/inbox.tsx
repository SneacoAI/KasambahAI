import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { formatInstantTime, instantLocalDate, relativeDay } from '@/domain/dates';
import { useRefreshHousehold } from '@/features/chores/data';
import { MemberGate } from '@/features/gate';
import { useNotifications } from '@/features/header';
import { asApiError, markNotificationsRead, type Notification } from '@/lib/api';
import { useMember } from '@/lib/session';
import { color, theme } from '@/theme';
import { Banner, Button, EmptyState, ErrorState, type IconName, LoadingRows, Screen } from '@/ui/core';
import { LinkRow } from '@/ui/parts';

const { space } = theme;

const LOOK: Record<string, { icon: IconName; tint: string; ink: string }> = {
  chore_needs_review: { icon: 'timer-sand', tint: color.waitingTint, ink: color.waiting },
  chore_blocked: { icon: 'alert-outline', tint: color.dangerTint, ink: color.danger },
  chore_completed: { icon: 'check', tint: color.successTint, ink: color.success },
  member_joined: { icon: 'account-plus-outline', tint: color.helpers, ink: color.helpersInk },
  chore_due_soon: { icon: 'clock-outline', tint: color.primaryTint, ink: color.primaryInk },
  chore_overdue: { icon: 'clock-alert-outline', tint: color.dangerTint, ink: color.danger },
  expense_pending: { icon: 'receipt-text-outline', tint: color.expenses, ink: color.expensesInk },
  expense_approved: { icon: 'check', tint: color.successTint, ink: color.success },
  expense_paid: { icon: 'receipt-text-check-outline', tint: color.successTint, ink: color.success },
  expense_needs_correction: { icon: 'pencil-outline', tint: color.dangerTint, ink: color.danger },
  pantry_low: { icon: 'package-variant', tint: color.waitingTint, ink: color.waiting },
  shopping_assigned: { icon: 'cart-outline', tint: color.pantry, ink: color.pantryInk },
  kids_assigned: { icon: 'account-child-outline', tint: color.kids, ink: color.kidsInk },
  kids_due_soon: { icon: 'clock-outline', tint: color.kids, ink: color.kidsInk },
};
const DEFAULT_LOOK = { icon: 'bell-outline' as IconName, tint: color.sunken, ink: color.ink };

function InboxScreen() {
  const { workspaceId, isOwner, today, timezone } = useMember();
  const inbox = useNotifications();
  const refresh = useRefreshHousehold();
  const [failure, setFailure] = useState<string | null>(null);
  const [marking, setMarking] = useState(false);

  const list = inbox.data ?? [];
  const unread = list.filter((n) => !n.read_at);

  const markAll = async () => {
    setMarking(true);
    setFailure(null);
    try {
      await markNotificationsRead(workspaceId, null);
      await inbox.refetch();
    } catch (e) {
      setFailure(asApiError(e).app.message);
    } finally {
      setMarking(false);
    }
  };

  const open = (n: Notification) => {
    // Reading is recorded in the background; opening the chore never waits on it.
    if (!n.read_at) void markNotificationsRead(workspaceId, [n.id]).then(() => inbox.refetch()).catch(() => undefined);
    if (n.source_type === 'occurrence' && n.source_id) router.push({ pathname: '/occurrence/[id]', params: { id: n.source_id } });
    else if (n.source_type === 'expense' && n.source_id) router.push({ pathname: '/expense/[id]', params: { id: n.source_id } });
    else if (n.source_type === 'pantry_item' && n.source_id) router.push({ pathname: '/pantry-item/[id]', params: { id: n.source_id } });
    else if (n.source_type === 'shopping_line') router.push(isOwner ? '/pantry' : '/my-pantry');
    else if (n.source_type === 'child_event_occurrence' && n.source_id) router.push({ pathname: '/kids-event/[id]', params: { id: n.source_id } });
    else if (n.source_type === 'child_event') router.push(isOwner ? '/kids' : '/my-kids');
    else if (n.kind === 'member_joined' && isOwner) router.push('/helpers');
  };

  return (
    <Screen
      title="Inbox"
      back
      onRefresh={() => Promise.all([inbox.refetch(), refresh()])}
      footer={unread.length > 0 ? <Button label="Mark all as read" variant="secondary" busyLabel={marking ? 'Saving…' : null} onPress={() => void markAll()} /> : undefined}>
      {failure ? <Banner message={failure} /> : null}
      {inbox.isPending ? (
        <LoadingRows rows={3} label="Loading your inbox" />
      ) : inbox.isError && list.length === 0 ? (
        <ErrorState message={asApiError(inbox.error).app.message} onRetry={() => void inbox.refetch()} />
      ) : list.length === 0 ? (
        <EmptyState icon="bell-outline" title="Nothing new" body={isOwner ? 'You are told here when a helper joins, sends a chore or a receipt, or reports a problem.' : 'You are told here when you get a new chore, a Kids task or something to buy, and when the owner decides on a claim.'} />
      ) : (
        <View style={{ gap: space[2] }}>
          {list.map((n) => {
            const look = LOOK[n.kind] ?? DEFAULT_LOOK;
            return (
              <LinkRow
                key={n.id}
                icon={look.icon}
                tint={look.tint}
                ink={look.ink}
                title={n.summary}
                detail={`${relativeDay(instantLocalDate(n.created_at, timezone), today)} ${formatInstantTime(n.created_at, timezone)}`}
                badge={n.read_at ? undefined : { label: 'New', tone: 'info' }}
                onPress={() => open(n)}
              />
            );
          })}
        </View>
      )}
    </Screen>
  );
}

export default function InboxRoute() {
  return (
    <MemberGate>
      <InboxScreen />
    </MemberGate>
  );
}
