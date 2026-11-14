import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { dateParts, formatDate } from '@/domain/dates';
import { CATEGORY_LABEL, compareSpending, EXPENSE_STATUS_LABEL, type ExpenseStatus, formatPeso } from '@/domain/money';
import { shortName } from '@/domain/greeting';
import { useMembers, useRefreshHousehold } from '@/features/chores/data';
import { asApiError, type Expense, fetchExpenseSummary, listExpenses } from '@/lib/api';
import { useMember } from '@/lib/session';
import { color, theme } from '@/theme';
import { Badge, type BadgeTone, Banner, Button, Card, ChipRow, EmptyState, ErrorState, Icon, LoadingRows, Screen, SectionLabel, styles as core, Text } from '@/ui/core';
import { LinkRow } from '@/ui/parts';

import { WeekBars } from './WeekBars';

const { space, radius } = theme;

type Filter = 'all' | 'pending' | 'approved' | 'paid';
const FILTERS: Filter[] = ['all', 'pending', 'approved', 'paid'];
const LABEL: Record<Filter, string> = { all: 'All', pending: 'Pending', approved: 'Approved', paid: 'Paid' };
const matches = (e: Expense, f: Filter) => f === 'all' || (f === 'pending' ? e.status === 'pending' || e.status === 'needs_correction' : e.status === f);

export const EXPENSE_TONE: Record<ExpenseStatus, BadgeTone> = {
  pending: 'waiting',
  needs_correction: 'danger',
  declined: 'neutral',
  approved: 'info',
  paid: 'done',
  voided: 'neutral',
};

export function useExpenses() {
  const { workspaceId } = useMember();
  return useQuery({ queryKey: ['expenses', workspaceId], queryFn: () => listExpenses(workspaceId), refetchInterval: 30_000 });
}

function ExpenseRow({ expense, who, forOwner }: { expense: Expense; who: string | null; forOwner: boolean }) {
  const r = expense.current;
  const label = expense.status === 'pending' && forOwner ? 'Needs review' : EXPENSE_STATUS_LABEL[expense.status];
  const meta = [who, r ? CATEGORY_LABEL[r.category] : null, r ? formatDate(r.purchase_date) : null].filter(Boolean).join(' · ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${r ? formatPeso(r.amount_centavos) : 'Expense'}. ${r?.description ?? ''}. ${label}. ${meta}`}
      onPress={() => router.push({ pathname: '/expense/[id]', params: { id: expense.id } })}
      style={({ pressed, focused }: { pressed: boolean; focused?: boolean }) => [styles.row, pressed && { transform: [{ scale: 0.98 }], backgroundColor: color.line }, focused && core.focus]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="title" tone={expense.status === 'voided' || expense.status === 'declined' ? 'muted' : 'ink'}>
          {r ? formatPeso(r.amount_centavos) : '—'}
        </Text>
        <Text variant="body" numberOfLines={1}>
          {r?.description}
        </Text>
        <Text variant="small" tone="muted">
          {meta}
        </Text>
        <View style={{ marginTop: space[1] }}>
          <Badge label={label} tone={EXPENSE_TONE[expense.status]} icon={expense.status === 'paid' ? 'check' : undefined} />
        </View>
      </View>
      <Icon name="chevron-right" tint={color.inkMuted} />
    </Pressable>
  );
}

/** The owner sees the household's expenses and totals; a helper sees only their own claims. */
export function ExpensesScreen() {
  const { workspaceId, isOwner, today } = useMember();
  const [filter, setFilter] = useState<Filter>('all');
  const expenses = useExpenses();
  const members = useMembers();
  const refresh = useRefreshHousehold();
  const summary = useQuery({ queryKey: ['expense-summary', workspaceId], queryFn: () => fetchExpenseSummary(workspaceId), enabled: isOwner, refetchInterval: 30_000 });

  const all = useMemo(() => expenses.data ?? [], [expenses.data]);
  const shown = all.filter((e) => matches(e, filter));
  const sum = (status: ExpenseStatus) => all.filter((e) => e.status === status).reduce((t, e) => t + (e.current?.amount_centavos ?? 0), 0);
  const s = summary.data;

  const comparison = (() => {
    if (!s) return null;
    const c = compareSpending(Number(s.month_to_date_total), Number(s.previous_same_days_total));
    const prev = dateParts(s.previous_through);
    const basis = `the first ${prev.day} ${prev.day === 1 ? 'day' : 'days'} of ${prev.monthLong}`;
    if (c.kind === 'none') return 'Nothing spent yet this month.';
    if (c.kind === 'new') return `Nothing was spent in ${basis}, so there is no comparison yet.`;
    if (c.kind === 'same') return `The same as ${basis}.`;
    return `${c.percent}% ${c.kind === 'up' ? 'more' : 'less'} than ${basis}.`;
  })();

  return (
    <Screen
      title={isOwner ? 'Expenses' : 'My claims'}
      onRefresh={refresh}
      edges={['top']}
      tabbed
      right={<Button label="Add" icon="plus" compact onPress={() => router.push('/expense/new')} accessibilityHint={isOwner ? 'Record a household expense' : 'Ask to be paid back for something you bought'} />}>
      {isOwner ? (
        summary.isPending ? (
          <LoadingRows rows={1} label="Loading this month" />
        ) : s ? (
          <Card style={{ gap: space[4], padding: space[5], borderRadius: radius.lg }}>
            <View style={{ gap: 2 }}>
              <SectionLabel>{`Spent in ${dateParts(s.month_start).monthLong}`}</SectionLabel>
              <Text variant="figure">{formatPeso(Number(s.month_total))}</Text>
              {comparison ? (
                <Text variant="small" tone="muted">
                  {comparison}
                </Text>
              ) : null}
            </View>
            <WeekBars weeks={s.weeks} today={today} />
            <Text variant="small" tone="muted">
              Approved and paid expenses, by the date of purchase. Pending and declined ones are not counted.
            </Text>
          </Card>
        ) : (
          <Banner tone="waiting" message={asApiError(summary.error).app.message} actionLabel="Try again" onAction={() => void summary.refetch()} />
        )
      ) : all.length > 0 ? (
        <Card style={{ gap: space[3], padding: space[5], borderRadius: radius.lg }}>
          <View style={{ gap: 2 }}>
            <SectionLabel>To be paid back to you</SectionLabel>
            <Text variant="figure">{formatPeso(sum('approved'))}</Text>
            <Text variant="small" tone="muted">
              Approved by the owner and not yet paid. {formatPeso(sum('pending'))} more is waiting for review.
            </Text>
          </View>
        </Card>
      ) : null}

      {isOwner && s && s.pending_count > 0 ? (
        <LinkRow
          icon="timer-sand"
          tint={color.waitingTint}
          ink={color.waiting}
          title={`${s.pending_count} ${s.pending_count === 1 ? 'expense' : 'expenses'} to review · ${formatPeso(Number(s.pending_total))}`}
          detail="Check the receipt, then approve or send it back."
          onPress={() => setFilter('pending')}
        />
      ) : null}
      {isOwner && s && s.unpaid_count > 0 ? (
        <LinkRow
          icon="cash-clock"
          tint={color.infoTint}
          ink={color.info}
          title={`${s.unpaid_count} approved, not yet paid · ${formatPeso(Number(s.unpaid_total))}`}
          detail="Record the payment once you have paid it."
          onPress={() => setFilter('approved')}
        />
      ) : null}

      <ChipRow label="Filter expenses" value={filter} onChange={setFilter} options={FILTERS.map((f) => ({ value: f, label: LABEL[f] }))} />

      {expenses.isPending ? (
        <LoadingRows rows={3} label="Loading expenses" />
      ) : expenses.isError && all.length === 0 ? (
        <ErrorState message={asApiError(expenses.error).app.message} onRetry={() => void expenses.refetch()} />
      ) : shown.length === 0 ? (
        <EmptyState
          icon="receipt-text-outline"
          title={all.length === 0 ? (isOwner ? 'No expenses yet' : 'Wala pang claim.') : `Nothing under ${LABEL[filter]}`}
          body={
            all.length === 0
              ? isOwner
                ? 'Record what the household spent, or wait for a helper to send a receipt.'
                : 'Bought something for the house? Send the receipt here to be paid back.'
              : 'Try another filter.'
          }
          actionLabel={all.length === 0 ? (isOwner ? 'Record an expense' : 'Send a receipt') : undefined}
          onAction={() => router.push('/expense/new')}
        />
      ) : (
        <View style={{ gap: space[2] }}>
          {expenses.isError ? <Banner tone="waiting" message="Could not refresh. This list may be a little old." actionLabel="Try again" onAction={() => void expenses.refetch()} /> : null}
          {shown.map((e) => (
            <ExpenseRow key={e.id} expense={e} forOwner={isOwner} who={isOwner ? shortName(members.byId.get(e.submitter_membership_id)?.display_name) || null : null} />
          ))}
        </View>
      )}
      {!isOwner ? (
        <Text variant="small" tone="muted">
          You see only your own claims. Household totals are visible to the owner only.
        </Text>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[3], paddingHorizontal: space[4], backgroundColor: color.sunken, borderRadius: radius.md },
});
