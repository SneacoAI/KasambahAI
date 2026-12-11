import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { type ReactNode, useMemo } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { isDueToday, isUnresolved } from '@/domain/chores';
import { formatDate, formatInstantTime, instantLocalDate, relativeDay } from '@/domain/dates';
import { greeting, ownerDayLine, shortName } from '@/domain/greeting';
import { formatPeso } from '@/domain/money';
import { matchesOwnerList, useMembers, useOccurrences, useRefreshHousehold } from '@/features/chores/data';
import { HeaderActions } from '@/features/header';
import { describeActivity } from '@/features/home/activity';
import { asApiError, fetchHomeSummary, fetchHouseholdOverview, listActivity, type Occurrence } from '@/lib/api';
import { useMember } from '@/lib/session';
import { color, theme } from '@/theme';
import { Art } from '@/ui/art';
import { Banner, Button, EmptyState, Icon, type IconName, LoadingRows, Screen, SectionLabel, styles as core, Text } from '@/ui/core';
import { Reveal, Tappable } from '@/ui/motion';
import { type AttentionItem, AttentionCard, ChoreRow, DayGroups, HelperCard, ModuleTile, ProgressRing } from '@/ui/parts';

const { space, radius, border } = theme;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const SHOWN = 5;

export default function OwnerHome() {
  const { workspaceId, householdName, profile, today, timezone } = useMember();
  // Side-by-side drawings step aside at large text and on narrow or zoomed layouts, so the words keep the row.
  const { width, fontScale } = useWindowDimensions();
  const sideArt = fontScale < 1.35 && width / Math.max(1, fontScale) >= 260;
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
  // The attention counts come from the same loaded list the Chores views show, so a number
  // here always matches the list its row opens.
  const list = occurrences.data ?? [];
  // A problem can be reported on a future chore; those sit under Upcoming, not Today.
  const blocked = list.filter((o) => o.status === 'blocked');
  const blockedNow = blocked.filter((o) => matchesOwnerList(o, 'today', today)).length;
  const blockedLater = blocked.length - blockedNow;
  const toReview = list.filter((o) => o.status === 'needs_review').length;
  // Open work from earlier days is not part of today's count, so it is called out on its own.
  // Blocked and needs-review chores have their own rows below, so they are not counted twice here.
  const earlier = list.filter((o) => o.local_date < today && isUnresolved(o.status) && o.status !== 'blocked' && o.status !== 'needs_review').length;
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

  // Everything across the household that waits on the owner, in one grouped card. Only nonzero
  // rows show. Each row's longer explanation is its screen-reader hint, so the card stays short.
  const attention: AttentionItem[] = [];
  if (blocked.length > 0)
    attention.push({
      key: 'blocked',
      icon: 'alert-outline',
      tone: 'danger',
      title: `${plural(blocked.length, 'problem', 'problems')} reported on chores`,
      detail:
        blockedNow > 0 && blockedLater > 0
          ? `A helper could not finish. ${blockedLater} more ${blockedLater === 1 ? 'is' : 'are'} on upcoming days, under Upcoming.`
          : 'A helper could not finish. Read why, then decide.',
      // Today holds today's and earlier days' problems; future ones are under Upcoming.
      onPress: () => router.push({ pathname: '/chores', params: { filter: blockedNow > 0 ? 'today' : 'upcoming' } }),
    });
  if (toReview > 0)
    attention.push({
      key: 'review',
      icon: 'eye-check-outline',
      tone: 'waiting',
      title: `${plural(toReview, 'chore', 'chores')} to review`,
      hint: 'Check the photo, then approve it or ask for a redo.',
      onPress: () => router.push({ pathname: '/chores', params: { filter: 'needs_review' } }),
    });
  if (m && m.expenses_pending_count > 0)
    attention.push({
      key: 'expenses',
      icon: 'receipt-text-outline',
      tone: 'waiting',
      title: `${plural(m.expenses_pending_count, 'expense', 'expenses')} to review · ${formatPeso(Number(m.expenses_pending_total))}`,
      hint: 'Check the receipt, then approve it or send it back.',
      onPress: () => router.push({ pathname: '/expenses', params: { filter: 'pending' } }),
    });
  if (earlier > 0)
    attention.push({
      key: 'earlier',
      icon: 'clock-outline',
      tone: 'waiting',
      title: `${plural(earlier, 'chore', 'chores')} still open from earlier days`,
      hint: earlier === 1 ? 'Open it to check in, or skip it if it no longer needs doing.' : 'Open each one to check in, or skip what no longer needs doing.',
      onPress: () => router.push({ pathname: '/chores', params: { filter: 'today' } }),
    });
  // "Nothing needs you" is said only once every source has loaded and come back empty.
  const allClear = attention.length === 0 && !!m && !!occurrences.data;

  const hello = greeting(timezone, profile?.display_name);
  const line = s ? ownerDayLine(s.chores_completed_today, s.chores_due_today) : summary.isError ? 'Today could not load.' : 'Checking on today.';

  // Bento figures: one number that matters per module, with a short caption in words.
  const expensesTile = m
    ? m.expenses_pending_count > 0
      ? { figure: formatPeso(Number(m.expenses_pending_total)), caption: 'waiting for review', status: `${m.expenses_pending_count} to review` }
      : m.expenses_unpaid_count > 0
        ? { figure: String(m.expenses_unpaid_count), caption: 'approved, not yet paid', status: 'To pay' }
        : { caption: 'Nothing to review' }
    : {};
  const pantryTile = m
    ? m.items === 0
      ? { caption: 'Nothing added yet' }
      : m.low_stock > 0
        ? { figure: String(m.low_stock), caption: 'running low', status: m.shopping_open > 0 ? `${m.shopping_open} to buy` : undefined }
        : { figure: String(m.items), caption: 'items, all stocked', status: m.shopping_open > 0 ? `${m.shopping_open} to buy` : undefined }
    : {};
  const kidsTile = m
    ? m.children === 0
      ? { caption: 'No child added yet' }
      : { figure: String(m.events_today), caption: 'planned today', status: m.events_open_today > 0 ? `${m.events_open_today} to do` : undefined }
    : {};

  return (
    <Screen onRefresh={refresh} edges={[]} tabbed bleed>
      <OwnerHero household={householdName} date={formatDate(today)} hello={hello} line={line}>
        {s ? (
          <View style={styles.progress}>
            <ProgressRing done={s.chores_completed_today} total={s.chores_due_today} size={52} />
            {/* The hero speaks only about today's chores; what needs the owner is listed below it. */}
            <Text variant="bodyStrong" style={styles.progressText}>
              {s.chores_due_today === 0
                ? 'No chores planned for today.'
                : s.chores_completed_today >= s.chores_due_today
                  ? 'All done for today. Salamat sa lahat.'
                  : `${s.chores_due_today - s.chores_completed_today} still to do today.`}
            </Text>
          </View>
        ) : null}
        {/* A failed load says so in the hero line ("Today could not load."); its Try again is the banner below, so it is not repeated here. */}
      </OwnerHero>

      <View style={{ paddingHorizontal: space[5], gap: space[5] }}>
        {summary.isError ? <Banner tone="waiting" message={s ? 'Could not refresh. These numbers may be a little old.' : asApiError(summary.error).app.message} actionLabel="Try again" onAction={() => void summary.refetch()} /> : null}

        {attention.length > 0 ? (
          <Reveal index={1} style={{ gap: space[2] }}>
            <SectionLabel count={attention.length}>Needs attention</SectionLabel>
            <AttentionCard items={attention} />
          </Reveal>
        ) : allClear ? (
          <Reveal index={1} style={styles.allClear}>
            {sideArt ? <Art slot="allClear" width={76} /> : null}
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="bodyStrong">All clear right now.</Text>
              <Text variant="small" tone="muted">
                Problems, photos and receipts to review will show here.
              </Text>
            </View>
          </Reveal>
        ) : null}

        {members.data ? (
          <View style={{ gap: space[2] }}>
            <SectionLabel>Your household today</SectionLabel>
            {helpers === 0 ? (
              <Tappable
                accessibilityRole="button"
                accessibilityLabel="Add your first helper. Show a QR code. They scan it, verify their number and join."
                onPress={() => router.push('/invite')}
                style={({ pressed, focused }: { pressed: boolean; focused?: boolean }) => [styles.invite, pressed && { opacity: 0.9 }, focused && core.focus]}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="title" accessibilityRole="none" style={{ color: color.helpersInk }}>
                    Add your first helper
                  </Text>
                  <Text variant="small" style={{ color: color.helpersInk }}>
                    Show a QR code. They scan it, verify their number and join.
                  </Text>
                </View>
                {sideArt ? <Art slot="joined" width={88} /> : null}
              </Tappable>
            ) : people.length <= 2 ? (
              // With one helper the spare half of the row offers Add helper; with two, both cards
              // fill it and adding stays on the Helpers tile, so the row never wraps.
              <View style={styles.people}>
                {people.map((p) => (
                  <HelperCard key={p.id} name={p.name} done={p.done} total={p.total} onPress={() => router.push('/helpers')} style={{ flexGrow: 1, flexBasis: 150 }} />
                ))}
                {people.length === 1 ? <AddHelper /> : null}
              </View>
            ) : (
              // Room above and below for a card's focus outline, which the scroller would otherwise clip.
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -space[5], marginVertical: -space[1] }} contentContainerStyle={{ gap: space[2], paddingHorizontal: space[5], paddingVertical: space[1] }}>
                {people.map((p) => (
                  <HelperCard key={p.id} name={p.name} done={p.done} total={p.total} onPress={() => router.push('/helpers')} style={{ width: 172 }} />
                ))}
              </ScrollView>
            )}
          </View>
        ) : null}

        <View style={{ gap: space[2] }}>
          <SectionLabel>Today, morning to night</SectionLabel>
          {occurrences.isPending ? (
            <LoadingRows rows={2} label="Loading today's chores" />
          ) : day.length === 0 ? (
            <EmptyState art="chores" title="Nothing planned for today" body="Add a chore and choose who does it and by when." actionLabel="Add a chore" onAction={() => router.push('/chore/new')} />
          ) : (
            <View style={{ gap: space[3] }}>
              <DayGroups
                items={day.slice(0, SHOWN)}
                today={today}
                // Past the cap, a part's count would only cover the rows shown; See all carries the total.
                showCounts={day.length <= SHOWN}
                renderRow={(o, index, list) => (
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
                )}
              />
              {day.length > SHOWN ? <Button label={`See all ${day.length} for today`} variant="quiet" compact onPress={() => router.push({ pathname: '/chores', params: { filter: 'today' } })} /> : null}
            </View>
          )}
        </View>

        <View style={{ gap: space[2] }}>
          <SectionLabel>Around the house</SectionLabel>
          <View style={styles.bento}>
            <ModuleTile label="Expenses" art="expenses" tint={color.expenses} ink={color.expensesInk} {...expensesTile} onPress={() => router.push('/expenses')} />
            <ModuleTile label="Pantry" art="pantry" tint={color.pantry} ink={color.pantryInk} {...pantryTile} onPress={() => router.push('/pantry')} />
          </View>
          <View style={styles.bento}>
            <ModuleTile label="Kids" art="kids" tint={color.kids} ink={color.kidsInk} {...kidsTile} onPress={() => router.push('/kids')} />
            <ModuleTile
              label="Helpers"
              art="helpers"
              tint={color.helpers}
              ink={color.helpersInk}
              figure={members.data ? String(helpers) : undefined}
              caption={members.data ? (helpers === 1 ? 'active helper' : 'active helpers') : undefined}
              onPress={() => router.push('/helpers')}
            />
          </View>
          {overview.isError && !m ? <Banner tone="waiting" message="These counts could not load." actionLabel="Try again" onAction={() => void overview.refetch()} /> : null}
        </View>

        {lines.length > 0 ? (
          <View style={{ gap: space[2] }}>
            <SectionLabel>Lately</SectionLabel>
            <View style={styles.lately}>
              {lines.map(({ e, text }, index) => {
                const look = activityLook(e.action);
                return (
                  <View key={e.id} style={[styles.latelyRow, index > 0 && styles.latelyDivider]}>
                    <View style={[styles.latelyIcon, { backgroundColor: look.tint }]}>
                      <Icon name={look.icon} size={18} tint={look.ink} />
                    </View>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text variant="body">{text}</Text>
                      <Text variant="small" tone="muted" style={theme.tabular}>
                        {relativeDay(instantLocalDate(e.created_at, timezone), today)} {formatInstantTime(e.created_at, timezone)}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

/**
 * The owner's header and hero. The household name leads with the date under it, level with the
 * 48pt inbox and account controls. Below, one light aqua card: the hello and the day in one line
 * beside the whole house drawing, then today's progress on a white inset. On very narrow or zoomed
 * layouts the controls drop under the name and the drawing steps aside.
 */
function OwnerHero({ household, date, hello, line, children }: { household: string; date: string; hello: string; line: string; children?: ReactNode }) {
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  // This drawing is wider than the ones further down the screen, so it needs more room to show.
  const showArt = fontScale < 1.35 && width / Math.max(1, fontScale) >= 300;
  return (
    <View style={[styles.top, { paddingTop: insets.top + space[3] }]}>
      <View style={styles.header}>
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 150 * Math.max(1, fontScale) }}>
          {/* The hero below is the screen's one heading. */}
          <Text variant="heading" accessibilityRole="none" numberOfLines={2}>
            {household}
          </Text>
          <Text variant="small" tone="muted" style={theme.tabular}>
            {date}
          </Text>
        </View>
        <HeaderActions />
      </View>
      <Reveal>
        <View style={styles.hero}>
          <View style={styles.heroDay}>
            <View accessible accessibilityRole="header" accessibilityLabel={`${hello} ${line}`} style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text variant="small" accessibilityRole="none" style={styles.hello}>
                {hello}
              </Text>
              <Text variant="display" accessibilityRole="none">
                {line}
              </Text>
            </View>
            {showArt ? <Art slot="house" width={width >= 360 ? 100 : 76} /> : null}
          </View>
          {children}
        </View>
      </Reveal>
    </View>
  );
}

/** The empty half of a short household row becomes a way to add someone. */
function AddHelper() {
  return (
    <Tappable
      accessibilityRole="button"
      accessibilityLabel="Add a helper"
      accessibilityHint="Shows a QR code for a new helper to scan"
      onPress={() => router.push('/invite')}
      containerStyle={{ flexGrow: 1, flexBasis: 120 }}
      style={({ pressed, focused }: { pressed: boolean; focused?: boolean }) => [styles.addHelper, pressed && { backgroundColor: color.helpers }, focused && core.focus]}>
      <Icon name="qrcode-plus" tint={color.helpersInk} />
      <Text variant="smallStrong" style={{ color: color.helpersInk }}>
        Add helper
      </Text>
    </Tappable>
  );
}

/** Each kind of recent event wears its module's colour, so the list scans by area at a glance. */
function activityLook(action: string): { icon: IconName; tint: string; ink: string } {
  if (action.startsWith('expense.')) return { icon: 'receipt-text-outline', tint: color.expenses, ink: color.expensesInk };
  if (action.startsWith('pantry.') || action.startsWith('shopping.')) return { icon: 'package-variant', tint: color.pantry, ink: color.pantryInk };
  if (action.startsWith('kids.')) return { icon: 'account-child-outline', tint: color.kids, ink: color.kidsInk };
  if (action.startsWith('member.') || action.startsWith('invitation.') || action.startsWith('workspace.')) return { icon: 'account-group-outline', tint: color.helpers, ink: color.helpersInk };
  if (action === 'chore.blocked') return { icon: 'alert-outline', tint: color.dangerTint, ink: color.danger };
  return { icon: 'clipboard-check-outline', tint: color.chores, ink: color.choresInk };
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: space[5], gap: space[3] },
  header: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2] },
  hero: { backgroundColor: color.primaryTint, borderRadius: radius.lg, padding: space[2], gap: space[2] },
  heroDay: { flexDirection: 'row', alignItems: 'center', gap: space[2], paddingLeft: space[3], paddingRight: space[1], paddingTop: space[1] },
  hello: { color: color.primaryInk, fontFamily: theme.fonts.bodySemi },
  // The text drops under the ring only when the layout is too narrow for both.
  progress: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[3], backgroundColor: color.surface, borderRadius: radius.md, paddingVertical: space[2], paddingHorizontal: space[3] },
  progressText: { flexGrow: 1, flexShrink: 1, flexBasis: 120 },
  allClear: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    paddingVertical: space[2],
    paddingHorizontal: space[4],
    backgroundColor: color.surface,
    borderWidth: border.hairline,
    borderColor: color.line,
    borderRadius: radius.md,
  },
  people: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  addHelper: {
    flexGrow: 1,
    minHeight: 68,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[2],
    paddingHorizontal: space[3],
    borderRadius: radius.md,
    borderWidth: border.strong,
    borderStyle: 'dashed',
    borderColor: color.helpersInk,
    backgroundColor: color.surface,
  },
  invite: { flexDirection: 'row', alignItems: 'center', gap: space[3], padding: space[4], paddingRight: space[2], borderRadius: radius.lg, backgroundColor: color.helpers, overflow: 'hidden' },
  bento: { flexDirection: 'row', flexWrap: 'wrap', gap: space[3] },
  lately: { backgroundColor: color.surface, borderWidth: border.hairline, borderColor: color.line, borderRadius: radius.md, paddingHorizontal: space[4] },
  latelyRow: { flexDirection: 'row', gap: space[3], alignItems: 'flex-start', paddingVertical: space[3] },
  latelyDivider: { borderTopWidth: border.hairline, borderTopColor: color.line },
  latelyIcon: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
});
