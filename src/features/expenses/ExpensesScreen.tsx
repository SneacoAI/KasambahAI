import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';

import { dateParts, formatDate } from '@/domain/dates';
import { CATEGORY_LABEL, compareSpending, type ExpenseCategory, EXPENSE_STATUS_LABEL, type ExpenseStatus, formatPeso } from '@/domain/money';
import { shortName } from '@/domain/greeting';
import { useMembers, useRefreshHousehold } from '@/features/chores/data';
import { asApiError, type Expense, fetchExpenseSummary, listExpenses } from '@/lib/api';
import { useMember } from '@/lib/session';
import { color, theme } from '@/theme';
import { Art } from '@/ui/art';
import { Badge, type BadgeTone, Banner, Button, ChipRow, EmptyState, ErrorState, Icon, type IconName, LoadingRows, Screen, styles as core, Text } from '@/ui/core';
import { Tappable } from '@/ui/motion';

import { WeekBars } from './WeekBars';

const { space, radius, border } = theme;
/** The month card's corner drawing; the words keep 92 clear on the right while it shows. */
const FOCAL_ART = 80;

type Filter = 'all' | 'pending' | 'approved' | 'paid';
const FILTERS: Filter[] = ['all', 'pending', 'approved', 'paid'];
const LABEL: Record<Filter, string> = { all: 'All', pending: 'Pending', approved: 'Approved', paid: 'Paid' };
const matches = (e: Expense, f: Filter) => f === 'all' || (f === 'pending' ? e.status === 'pending' || e.status === 'needs_correction' : e.status === f);

/** Each category's outline glyph, shown in a small marigold tile at the start of a row. */
export const CATEGORY_ICON: Record<ExpenseCategory, IconName> = {
  groceries: 'cart-outline',
  market: 'basket-outline',
  utilities: 'lightning-bolt-outline',
  transport: 'ticket-outline',
  household: 'home-outline',
  kids: 'account-child-outline',
  medicine: 'pill',
  other: 'tag-outline',
};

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
  const quiet = expense.status === 'voided' || expense.status === 'declined';
  return (
    <Tappable
      accessibilityRole="button"
      accessibilityLabel={`${r ? formatPeso(r.amount_centavos) : 'Expense'}. ${r?.description ?? ''}. ${label}. ${meta}`}
      onPress={() => router.push({ pathname: '/expense/[id]', params: { id: expense.id } })}
      style={({ pressed, focused }: { pressed: boolean; focused?: boolean }) => [styles.row, pressed && { backgroundColor: color.sunken }, focused && core.focus]}>
      <View style={[styles.tile, quiet && { backgroundColor: color.sunken }]}>
        <Icon name={r ? CATEGORY_ICON[r.category] : 'receipt-text-outline'} size={22} tint={quiet ? color.inkMuted : color.expensesInk} />
      </View>
      {/* Two lines on one grid, like the pantry: what it was with the amount at the top right, then who and when with the status under the amount. */}
      <View style={{ flex: 1, gap: 2 }}>
        <View style={styles.line}>
          <Text variant="bodyStrong" numberOfLines={2} tone={quiet ? 'muted' : 'ink'} style={styles.lead}>
            {r?.description || 'Expense'}
          </Text>
          <Text variant="title" accessibilityRole="none" tone={quiet ? 'muted' : 'ink'} style={styles.end}>
            {r ? formatPeso(r.amount_centavos) : '—'}
          </Text>
        </View>
        <View style={styles.line}>
          <Text variant="small" tone="muted" style={styles.lead}>
            {meta}
          </Text>
          <View style={styles.end}>
            <Badge label={label} tone={EXPENSE_TONE[expense.status]} icon={expense.status === 'paid' ? 'check' : undefined} />
          </View>
        </View>
      </View>
    </Tappable>
  );
}

/** A compact count that opens a filter: half a row each, side by side. */
function ActionStat({ tint, ink, icon, title, amount, onPress, hint }: { tint: string; ink: string; icon: IconName; title: string; amount: string; onPress: () => void; hint: string }) {
  return (
    <Tappable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${amount}`}
      accessibilityHint={hint}
      onPress={onPress}
      containerStyle={{ flexGrow: 1, flexBasis: 140 }}
      style={({ pressed, focused }: { pressed: boolean; focused?: boolean }) => [styles.stat, { backgroundColor: tint }, pressed && { opacity: 0.85 }, focused && core.focus]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space[1] }}>
        <Icon name={icon} size={18} tint={ink} />
        <Text variant="smallStrong" style={{ color: ink, flexShrink: 1 }}>
          {title}
        </Text>
      </View>
      <Text variant="title" accessibilityRole="none" style={{ color: ink }}>
        {amount}
      </Text>
    </Tappable>
  );
}

/** The owner sees the household's expenses and totals; a helper sees only their own claims. */
export function ExpensesScreen() {
  const { workspaceId, isOwner, today } = useMember();
  const params = useLocalSearchParams<{ filter?: string }>();
  // The route holds the filter: Home links set it, and a tapped chip writes it back, so a
  // Home link always applies. With no filter in the route (helper My claims) it is All.
  const filter: Filter = params.filter && (FILTERS as string[]).includes(params.filter) ? (params.filter as Filter) : 'all';
  const setFilter = (value: Filter) => router.setParams({ filter: value });
  const expenses = useExpenses();
  const members = useMembers();
  const refresh = useRefreshHousehold();
  // The drawing steps aside at large text and on narrow or zoomed layouts, so figures never sit on it.
  const { width, fontScale } = useWindowDimensions();
  const focalArt = fontScale < 1.35 && width / Math.max(1, fontScale) >= 300;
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
      right={<Button label="Add" variant="tint" icon="plus" compact onPress={() => router.push('/expense/new')} accessibilityHint={isOwner ? 'Record a household expense' : 'Ask to be paid back for something you bought'} />}>
      {isOwner ? (
        summary.isPending ? (
          <LoadingRows rows={1} label="Loading this month" />
        ) : s ? (
          <View style={styles.focal}>
            {focalArt ? (
              <View style={styles.focalArt}>
                <Art slot="expenses" width={FOCAL_ART} />
              </View>
            ) : null}
            <View style={[{ gap: 2 }, focalArt && styles.focalText]}>
              <Text variant="smallStrong" accessibilityRole="header" style={{ color: color.expensesInk }}>
                {`Spent in ${dateParts(s.month_start).monthLong}`}
              </Text>
              <Text variant="figure" style={{ color: color.expensesInk }}>
                {formatPeso(Number(s.month_total))}
              </Text>
              {comparison ? (
                <Text variant="small" style={{ color: color.expensesInk }}>
                  {comparison}
                </Text>
              ) : null}
            </View>
            <WeekBars weeks={s.weeks} today={today} ink={color.expensesInk} />
            <Text variant="small" style={{ color: color.expensesInk }}>
              Approved and paid expenses, by the date of purchase. Pending and declined ones are not counted.
            </Text>
          </View>
        ) : (
          <Banner tone="waiting" message={asApiError(summary.error).app.message} actionLabel="Try again" onAction={() => void summary.refetch()} />
        )
      ) : all.length > 0 ? (
        <View style={styles.focal}>
          {focalArt ? (
            <View style={styles.focalArt}>
              <Art slot="expenses" width={FOCAL_ART} />
            </View>
          ) : null}
          <View style={[{ gap: 2 }, focalArt && styles.focalText]}>
            <Text variant="smallStrong" accessibilityRole="header" style={{ color: color.expensesInk }}>
              To be paid back to you
            </Text>
            <Text variant="figure" style={{ color: color.expensesInk }}>
              {formatPeso(sum('approved'))}
            </Text>
            <Text variant="small" style={{ color: color.expensesInk }}>
              Approved by the owner and not yet paid. {formatPeso(sum('pending'))} more is waiting for review.
            </Text>
          </View>
        </View>
      ) : null}

      {isOwner && s && (s.pending_count > 0 || s.unpaid_count > 0) ? (
        <View style={styles.stats}>
          {s.pending_count > 0 ? (
            <ActionStat
              tint={color.waitingTint}
              ink={color.waiting}
              icon="timer-sand"
              title={`${s.pending_count} to review`}
              amount={formatPeso(Number(s.pending_total))}
              hint="Shows pending expenses. Check the receipt, then approve or send it back."
              onPress={() => setFilter('pending')}
            />
          ) : null}
          {s.unpaid_count > 0 ? (
            <ActionStat
              tint={color.infoTint}
              ink={color.info}
              icon="receipt-text-clock-outline"
              title={`${s.unpaid_count} approved, not paid`}
              amount={formatPeso(Number(s.unpaid_total))}
              hint="Shows approved expenses. Record the payment once you have paid it."
              onPress={() => setFilter('approved')}
            />
          ) : null}
        </View>
      ) : null}

      <ChipRow bleed label="Filter expenses" value={filter} onChange={setFilter} options={FILTERS.map((f) => ({ value: f, label: LABEL[f] }))} />

      {expenses.isPending ? (
        <LoadingRows rows={3} label="Loading expenses" />
      ) : expenses.isError && all.length === 0 ? (
        <ErrorState message={asApiError(expenses.error).app.message} onRetry={() => void expenses.refetch()} />
      ) : shown.length === 0 ? (
        <EmptyState
          art="emptyReceipts"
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
  row: { flexDirection: 'row', alignItems: 'center', gap: space[3], paddingVertical: space[3], paddingLeft: space[3], paddingRight: space[4], minHeight: 72, backgroundColor: color.surface, borderWidth: border.hairline, borderColor: color.line, borderRadius: radius.md },
  tile: { width: 40, height: 40, borderRadius: radius.sm + 2, backgroundColor: color.expenses, alignItems: 'center', justifyContent: 'center' },
  // Same wrapping rule as a pantry row: once the words would be squeezed, the amount or the status moves under them, still at the right.
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', columnGap: space[2], rowGap: space[1] },
  lead: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 96 },
  end: { flexShrink: 0, maxWidth: '100%', marginLeft: 'auto', textAlign: 'right' },
  focal: { backgroundColor: color.expenses, borderRadius: radius.lg, padding: space[5], gap: space[4], overflow: 'hidden' },
  focalArt: { position: 'absolute', top: space[3], right: -4 },
  // Card padding 20 + this 72 = 92 clear, beyond the drawing's 76 reach from the edge.
  focalText: { paddingRight: space[12] + space[6] },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  stat: { flexGrow: 1, minHeight: 76, gap: space[1], padding: space[3], paddingHorizontal: space[4], borderRadius: radius.md, justifyContent: 'center' },
});
