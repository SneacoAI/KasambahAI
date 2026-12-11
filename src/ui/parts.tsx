import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Pressable, type StyleProp, StyleSheet, useWindowDimensions, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

import { isOverdue, type OccurrenceStatus, STATUS_LABEL } from '@/domain/chores';
import { formatDate, formatInstantTime, formatTime, type LocalDate, relativeDay } from '@/domain/dates';
import type { Occurrence } from '@/lib/api';
import { type LocalPhoto, signedPhotoUrl } from '@/lib/media';
import { color, theme } from '@/theme';

import { Art, type ArtSlot } from './art';
import { Badge, type BadgeTone, Icon, type IconName, SectionLabel, styles as core, Text, useReducedMotion } from './core';
import { PopIn, Reveal, Tappable } from './motion';

const { space, radius, tap, motion, border } = theme;

// --- The hero and the ring: what every dashboard opens with ------------------------

/** Eases a number toward its target over a short time; jumps straight there when motion is reduced. */
function useEased(target: number, duration: number, skip: boolean): number {
  // While motion is off the value sits at its target, so a later switch to motion never replays from zero.
  const [value, setValue] = useState(() => (skip ? target : 0));
  const last = useRef(skip ? target : 0);
  useEffect(() => {
    if (skip) {
      last.current = target;
      return;
    }
    const from = last.current;
    const start = Date.now();
    let frame = 0;
    const tick = () => {
      const t = Math.min(1, (Date.now() - start) / duration);
      const next = from + (target - from) * (1 - Math.pow(1 - t, 3));
      last.current = next;
      setValue(next);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration, skip]);
  return skip ? target : value;
}

/**
 * What a dashboard opens with (Katuwang Daylight, ADR-027). On the canvas: the household, an
 * optional date, and the inbox/account controls in one compact row. Below them one deep-teal
 * focal panel holds the hello, the day in one line and whatever the screen adds (the ring, the
 * next chore). The sunlit house sits cropped into the panel's top-right corner, beside the hello,
 * and the heading keeps clear of it; the ring and status below get the full width, so white text
 * never sits on the drawing. The house steps aside at large text sizes and on narrow or zoomed
 * layouts so the words keep the room. White text on the teal is 6.2:1.
 */
export function Hero({ eyebrow, eyebrowDetail, hello, line, actions, art = 'house', children }: { eyebrow: string; eyebrowDetail?: string; hello: string; line: string; actions?: ReactNode; art?: ArtSlot | null; children?: ReactNode }) {
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const showArt = Boolean(art) && fontScale < 1.35 && width / Math.max(1, fontScale) >= 300;
  return (
    <View style={[parts.hero, { paddingTop: insets.top + space[2] }]}>
      <View style={parts.heroTop}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text variant="bodyStrong" numberOfLines={1}>
            {eyebrow}
          </Text>
          {eyebrowDetail ? (
            <Text variant="small" tone="muted" numberOfLines={1} style={theme.tabular}>
              {eyebrowDetail}
            </Text>
          ) : null}
        </View>
        {actions}
      </View>
      <Reveal>
        <View style={parts.heroPanel}>
          {showArt && art ? (
            <View style={parts.heroArt}>
              <Art slot={art} width={HERO_ART} />
            </View>
          ) : null}
          <View accessible accessibilityRole="header" accessibilityLabel={`${hello} ${line}`} style={[{ gap: 2 }, showArt && { paddingRight: HERO_ART - space[2] }, showArt && { minHeight: HERO_ART_HEIGHT - space[4] }]}>
            {/* The panel is the one heading; the hello must not be a second one inside it. */}
            <Text variant="small" accessibilityRole="none" style={{ color: color.onHeroMuted, fontFamily: theme.fonts.bodyMedium }}>
              {hello}
            </Text>
            <Text variant="display" style={{ color: color.onHero }}>
              {line}
            </Text>
          </View>
          {children}
        </View>
      </Reveal>
    </View>
  );
}

/**
 * The day's progress as a ring that fills. The app's signature: one per dashboard.
 * The count is written inside it, so the ring is never the only way to read progress.
 * When everything is done it closes and shows a tick. It fills in about a third of a second.
 * On the teal hero the arc is aqua on a translucent white track (3.1:1) and the count is white.
 */
export function ProgressRing({ done, total, size = 148, caption = 'today', onHero }: { done: number; total: number; size?: number; caption?: string; onHero?: boolean }) {
  const stroke = Math.round(size * 0.1);
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const ratio = total > 0 ? Math.min(1, done / total) : 0;
  const complete = total > 0 && done >= total;
  const reduced = useReducedMotion();
  const shown = useEased(ratio, motion.reveal, reduced);
  const offset = circumference * (1 - shown);
  const ink = onHero ? color.onHero : color.ink;
  // A compact ring writes its count at heading size so "12/15" still fits inside it;
  // a small one writes only the count, and its words sit beside it.
  const compact = size < 130;
  const small = size < 96;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={complete ? `All ${total} done ${caption}` : `${done} of ${total} done ${caption}`}
      accessibilityValue={{ min: 0, max: total, now: done }}
      style={{ width: size, height: size }}>
      <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={onHero ? color.heroTrack : color.sunken} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={onHero ? color.primary : color.primaryInk}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={offset}
        />
      </Svg>
      <View style={[StyleSheet.absoluteFill, parts.ringCentre]}>
        {complete ? (
          <Icon name="check" size={Math.round(size * 0.4)} tint={onHero ? color.primary : color.success} />
        ) : small ? (
          // Inside a small ring the count must fit, so it grows only a little with system text size.
          <Text variant="smallStrong" maxFontSizeMultiplier={1.2} style={{ color: ink, fontFamily: theme.fonts.bodyBold, fontVariant: ['tabular-nums'] }}>
            {done}/{total}
          </Text>
        ) : (
          <Text variant="figure" style={[{ color: ink }, compact && { fontSize: theme.type.heading.fontSize, lineHeight: theme.type.heading.lineHeight }]}>
            {done}/{total}
          </Text>
        )}
        {small ? null : (
          <Text variant="smallStrong" style={{ color: ink }}>
            {complete ? 'all done' : caption}
          </Text>
        )}
      </View>
    </View>
  );
}

/** A small ring beside the one thing that needs this person now. Sits inside the hero panel. */
export function DaySummary({ done, total, children }: { done: number; total: number; children: ReactNode }) {
  return (
    <View style={parts.summary}>
      <ProgressRing done={done} total={total} size={60} onHero />
      <View style={{ flex: 1, minWidth: 140, gap: space[1] }}>{children}</View>
    </View>
  );
}

/**
 * One member of the household today, as a compact card: their monogram inside a thin progress
 * arc, their name and where their day stands in words. No ranking and no percentages.
 */
export function HelperCard({ name, done, total, onPress, style }: { name: string; done: number; total: number; onPress: () => void; style?: StyleProp<ViewStyle> }) {
  const size = 48;
  const stroke = 3;
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const ratio = total > 0 ? Math.min(1, done / total) : 0;
  const reduced = useReducedMotion();
  const shown = useEased(ratio, motion.reveal, reduced);
  const state = total === 0 ? 'Free today' : done >= total ? 'All done' : `${done} of ${total} done`;
  return (
    <Tappable
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${state.toLowerCase()}`}
      onPress={onPress}
      containerStyle={style}
      style={({ pressed, focused }: { pressed: boolean; focused?: boolean }) => [parts.helperCard, pressed && { backgroundColor: color.sunken }, focused && core.focus]}>
      <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <Svg width={size} height={size} style={[StyleSheet.absoluteFill, { transform: [{ rotate: '-90deg' }] }]}>
          <Circle cx={size / 2} cy={size / 2} r={r} stroke={color.sunken} strokeWidth={stroke} fill="none" />
          {total > 0 ? (
            <Circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              stroke={done >= total ? color.success : color.primaryInk}
              strokeWidth={stroke}
              strokeLinecap="round"
              fill="none"
              strokeDasharray={`${circumference} ${circumference}`}
              strokeDashoffset={circumference * (1 - shown)}
            />
          ) : null}
        </Svg>
        <Initials name={name} size={size - 10} />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 0 }}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {name}
        </Text>
        <Text variant="small" tone={total > 0 && done >= total ? 'success' : 'muted'} numberOfLines={1} style={theme.tabular}>
          {state}
        </Text>
      </View>
    </Tappable>
  );
}

/** The moment after something went through: big, plain, and true only once the server confirmed it. The mark springs in once. */
export function SuccessMoment({ tone, icon, title, body }: { tone: 'done' | 'waiting'; icon: IconName; title: string; body: string }) {
  const tint = tone === 'done' ? color.successTint : color.waitingTint;
  const ink = tone === 'done' ? color.success : color.waiting;
  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={[parts.moment, { backgroundColor: tint }]}>
      <PopIn style={[parts.momentIcon, { backgroundColor: ink }]}>
        <Icon name={icon} size={32} tint={color.paper} />
      </PopIn>
      <Text variant="heading" center style={{ color: ink }}>
        {title}
      </Text>
      <Text variant="body" center style={{ color: ink }}>
        {body}
      </Text>
    </View>
  );
}

// --- Chore status and rows ---------------------------------------------------------

const STATUS_TONE: Record<OccurrenceStatus, BadgeTone> = {
  pending: 'neutral',
  blocked: 'danger',
  needs_review: 'waiting',
  completed: 'done',
  redo_requested: 'danger',
  skipped: 'neutral',
};
const STATUS_ICON: Partial<Record<OccurrenceStatus, IconName>> = {
  completed: 'check',
  blocked: 'alert-outline',
  needs_review: 'timer-sand',
  redo_requested: 'restore',
};

/**
 * The owner reads "Needs review" for the same state a helper reads as "Waiting for review".
 * A chore past its time is "Past due" in the calm amber: it can still be done. Red stays for a
 * reported problem and a redo, which need someone to act.
 */
export function StatusBadge({ status, forOwner, late }: { status: OccurrenceStatus; forOwner?: boolean; late?: boolean }) {
  if (late && status === 'pending') return <Badge label="Past due" tone="waiting" icon="clock-outline" />;
  if (late && status === 'redo_requested') return <Badge label="Redo · past due" tone="danger" icon="restore" />;
  const label = status === 'needs_review' && forOwner ? 'Needs review' : STATUS_LABEL[status];
  return <Badge label={label} tone={STATUS_TONE[status]} icon={STATUS_ICON[status]} />;
}

/** "today", "tomorrow" and "yesterday" read in lower case mid-line; a date such as "Tue, Dec 1" keeps its capitals. */
export function dueDay(date: LocalDate, today: LocalDate): string {
  const near = relativeDay(date, today);
  return near === formatDate(date) ? near : near.toLowerCase();
}

/** "Lorna · done 8:12 AM", "Due today 7:30 PM": who, then where it stands, in words. */
export function choreMeta(o: Occurrence, today: LocalDate, timezone: string, assignee?: string | null): string {
  let state: string;
  if (o.status === 'completed' && o.completed_at) state = `done ${formatInstantTime(o.completed_at, timezone)}`;
  else if (o.status === 'needs_review') state = `sent ${formatInstantTime(o.updated_at, timezone)}`;
  else if (o.status === 'skipped') state = 'skipped';
  else state = `due ${dueDay(o.local_date, today)} ${formatTime(o.due_local_time)}`;
  return assignee ? `${assignee} · ${state}` : state.charAt(0).toUpperCase() + state.slice(1);
}

/** A day heading that names the date too: "Tomorrow · Sun, Nov 30", or just "Mon, Dec 1". */
export function dayHeading(date: LocalDate, today: LocalDate): string {
  const near = relativeDay(date, today);
  const full = formatDate(date);
  return near === full ? full : `${near} · ${full}`;
}

/**
 * Days stacked as one list with one rhythm: 8 between rows inside a day, 16 between days,
 * so a short day never sits apart from the next one by a different gap.
 */
export function DayList({ children }: { children: ReactNode }) {
  return <View style={{ gap: space[4] }}>{children}</View>;
}

export type RailPosition = { first: boolean; last: boolean };

/**
 * One chore, as a white card on the canvas. In a day's list it sits on a rail, morning to night:
 * a filled dot is done, a ringed dot is where the day is now. The chore that is next takes the
 * pale aqua fill and a deep-teal edge so the eye lands on it. Anything that needs someone gets a
 * coloured edge on the left (red for a problem or a redo, amber for review or past due) and its
 * state is always written out in a badge as well.
 */
export function ChoreRow({ occurrence, today, timezone, assignee, forOwner, onPress, rail, current }: { occurrence: Occurrence; today: LocalDate; timezone: string; assignee?: string | null; forOwner?: boolean; onPress: () => void; rail?: RailPosition; current?: boolean }) {
  const late = isOverdue(occurrence);
  const meta = choreMeta(occurrence, today, timezone, assignee);
  const status = occurrence.status;
  const done = status === 'completed';
  const quiet = done || status === 'skipped';
  const spoken = status === 'needs_review' && forOwner ? 'Needs review' : STATUS_LABEL[status];
  // To do and done read from the dot and the line of text; anything else earns a badge.
  const showBadge = late || status === 'blocked' || status === 'needs_review' || status === 'redo_requested' || status === 'skipped';
  const alert = status === 'blocked' || status === 'redo_requested';
  const accent = alert ? color.danger : status === 'needs_review' || (late && !done) ? color.waiting : null;

  const body = (
    <Tappable
      accessibilityRole="button"
      accessibilityLabel={`${occurrence.title}. ${spoken}${late ? ', past due' : ''}. ${meta}`}
      onPress={onPress}
      style={({ pressed, focused }: { pressed: boolean; focused?: boolean }) => [
        parts.card,
        current && parts.cardNow,
        pressed && { backgroundColor: current ? color.primaryTint : color.sunken },
        focused && core.focus,
      ]}>
      {accent ? <View style={[parts.accent, { backgroundColor: accent }]} /> : null}
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong" tone={quiet ? 'muted' : 'ink'}>
          {occurrence.title}
        </Text>
        <Text variant="small" tone="muted" style={theme.tabular}>
          {meta}
        </Text>
        {showBadge ? (
          <View style={{ marginTop: space[1] }}>
            <StatusBadge status={status} forOwner={forOwner} late={late} />
          </View>
        ) : null}
      </View>
      {done ? <Icon name="check-circle-outline" tint={color.success} /> : <Icon name="chevron-right" tint={current ? color.primaryInk : color.inkMuted} />}
    </Tappable>
  );
  if (!rail) return body;

  return (
    <View style={parts.railRow}>
      <View style={parts.rail} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={[parts.railLine, rail.first && { top: 24 }, rail.last && { bottom: undefined, height: 24 }, rail.first && rail.last && { height: 0 }]} />
        {/* The dot matches the badge: red for a reported problem or a redo, on time or not; amber for past due. */}
        <View style={[parts.dot, done && parts.dotDone, current && parts.dotNow, late && !done && parts.dotLate, alert && parts.dotAlert]} />
      </View>
      <View style={{ flex: 1 }}>{body}</View>
    </View>
  );
}

type DayPart = 'earlier' | 'morning' | 'afternoon' | 'evening';
const DAY_PARTS: DayPart[] = ['earlier', 'morning', 'afternoon', 'evening'];
const DAY_PART_LABEL: Record<DayPart, string> = { earlier: 'From earlier days', morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening' };

/** Morning before noon, afternoon before six, evening after; anything from an earlier day leads. */
function dayPart(o: Pick<Occurrence, 'local_date' | 'due_local_time'>, today: LocalDate): DayPart {
  if (o.local_date < today) return 'earlier';
  const hour = Number(/^(\d{1,2})/.exec(o.due_local_time)?.[1] ?? 0);
  return hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening';
}

/**
 * A day's list read in parts: open work from earlier days first, then morning, afternoon and
 * evening, each with its count. Order inside a part is whatever order the caller passes in.
 * A caller that passes only part of a day sets `showCounts={false}`, so no heading claims a
 * total that the cut-off list does not hold.
 */
export function DayGroups({ items, today, renderRow, showCounts = true }: { items: Occurrence[]; today: LocalDate; renderRow: (o: Occurrence, index: number, list: Occurrence[]) => ReactNode; showCounts?: boolean }) {
  const groups = DAY_PARTS.map((part) => ({ part, list: items.filter((o) => dayPart(o, today) === part) })).filter((g) => g.list.length > 0);
  return (
    <View style={{ gap: space[4] }}>
      {groups.map(({ part, list }) => (
        <View key={part} style={{ gap: space[2] }}>
          <SectionLabel count={showCounts ? list.length : undefined}>{DAY_PART_LABEL[part]}</SectionLabel>
          {list.map((o, index) => renderRow(o, index, list))}
        </View>
      ))}
    </View>
  );
}

/**
 * A full-width row that goes somewhere: a settings entry, an inbox message. A white card with
 * a small tinted icon tile (`tint` and `ink` colour the tile), the words, then an arrow.
 * On a very narrow layout (browser zoom, very large text) the icon and the arrow move to a
 * line of their own above the words, so the words get the row's full width and wrap between
 * words instead of inside them.
 */
export function LinkRow({ icon, title, detail, badge, onPress, tint = color.primaryTint, ink = color.primaryInk }: { icon: IconName; title: string; detail?: string; badge?: { label: string; tone: BadgeTone }; onPress: () => void; tint?: string; ink?: string }) {
  const { width, fontScale } = useWindowDimensions();
  const stacked = width / Math.max(1, fontScale) < STACK_BELOW;
  const lead = (
    <View style={[parts.iconTile, { backgroundColor: tint }]}>
      <Icon name={icon} tint={ink} size={22} />
    </View>
  );
  const go = <Icon name="chevron-right" tint={color.inkMuted} />;
  return (
    <Tappable
      accessibilityRole="button"
      accessibilityLabel={[title, detail, badge?.label].filter(Boolean).join('. ')}
      onPress={onPress}
      style={({ pressed, focused }: { pressed: boolean; focused?: boolean }) => [parts.card, stacked && parts.rowStacked, pressed && { backgroundColor: color.sunken }, focused && core.focus]}>
      {stacked ? (
        <View style={parts.rowIcons}>
          {lead}
          {go}
        </View>
      ) : (
        lead
      )}
      <View style={stacked ? { gap: 2 } : { flex: 1, gap: 2 }}>
        <Text variant="bodyStrong" style={theme.tabular}>
          {title}
        </Text>
        {detail ? (
          <Text variant="small" tone="muted" style={theme.tabular}>
            {detail}
          </Text>
        ) : null}
        {badge ? (
          <View style={{ marginTop: space[1] }}>
            <Badge label={badge.label} tone={badge.tone} />
          </View>
        ) : null}
      </View>
      {stacked ? null : go}
    </Tappable>
  );
}

export type AttentionItem = { key: string; icon: IconName; tone: 'danger' | 'waiting' | 'info'; title: string; detail?: string; hint?: string; onPress: () => void };

const ATTENTION_TONE = {
  danger: { tint: color.dangerTint, ink: color.danger },
  waiting: { tint: color.waitingTint, ink: color.waiting },
  info: { tint: color.infoTint, ink: color.info },
} as const;

/**
 * Everything that waits on someone, grouped in one white card: one tight row each, the
 * semantic icon tile on the left, the count in words, an arrow. A row's longer explanation is
 * read out as its hint instead of taking a second line; only a reported problem keeps one.
 */
export function AttentionCard({ items }: { items: AttentionItem[] }) {
  // Like LinkRow: on a very narrow layout the icon and arrow take their own line above the words.
  const { width, fontScale } = useWindowDimensions();
  const stacked = width / Math.max(1, fontScale) < STACK_BELOW;
  return (
    // No overflow clipping here, so a row's keyboard focus outline is never cut off; the first
    // and last rows round their own corners to match the card instead.
    <View style={parts.group}>
      {items.map((item, index) => {
        const c = ATTENTION_TONE[item.tone];
        const lead = (
          <View style={[parts.iconTile, parts.iconTileSmall, { backgroundColor: c.tint }]}>
            <Icon name={item.icon} tint={c.ink} size={20} />
          </View>
        );
        const go = <Icon name="chevron-right" tint={color.inkMuted} />;
        return (
          <Pressable
            key={item.key}
            accessibilityRole="button"
            accessibilityLabel={[item.title, item.detail].filter(Boolean).join('. ')}
            accessibilityHint={item.hint}
            onPress={item.onPress}
            style={({ pressed, focused }: { pressed: boolean; focused?: boolean }) => [
              parts.groupRow,
              stacked && parts.rowStacked,
              index > 0 && parts.groupDivider,
              index === 0 && parts.groupFirst,
              index === items.length - 1 && parts.groupLast,
              pressed && { backgroundColor: color.sunken },
              focused && core.focus,
            ]}>
            {stacked ? (
              <View style={parts.rowIcons}>
                {lead}
                {go}
              </View>
            ) : (
              lead
            )}
            <View style={stacked ? { gap: 2 } : { flex: 1, gap: 2 }}>
              <Text variant="bodyStrong" style={theme.tabular}>
                {item.title}
              </Text>
              {item.detail ? (
                <Text variant="small" tone="muted">
                  {item.detail}
                </Text>
              ) : null}
            </View>
            {stacked ? null : go}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Corner art sizes. The words beside or above them keep at least this much clear room. */
const HERO_ART = 100;
const HERO_ART_HEIGHT = Math.round((HERO_ART * 84) / 108);

/** A Home tile's narrowest width at normal text size; it grows with the system text size. */
const TILE_BASIS = 132;

/** Below this width, in points at the person's text size, a LinkRow stacks. A 320pt phone at normal text stays in one line. */
const STACK_BELOW = 260;

/**
 * A module shortcut in its own colour, Bento style: the label, then one bold figure with a short
 * caption, then an optional word-status pill ("2 to buy"). The module's whole illustration has its
 * own space: a row above the words on a phone, a column to their right on a wide tile. It never
 * shares room with the words, and steps aside at large text sizes. Labels sit at one height across
 * a row of tiles; the whole tile is the control.
 */
export function ModuleTile({ label, art, tint, ink, onPress, figure, caption, status }: { label: string; art: ArtSlot; tint: string; ink: string; onPress: () => void; figure?: string; caption?: string; status?: string }) {
  const { width, fontScale } = useWindowDimensions();
  // Off at large text and on narrow or zoomed layouts (200% browser zoom on a phone).
  const showArt = fontScale < 1.35 && width / Math.max(1, fontScale) >= 300;
  // From this width a tile in a pair is over 200pt, enough for the words and the drawing side by side.
  const beside = width / Math.max(1, fontScale) >= 480;
  return (
    <Tappable
      accessibilityRole="button"
      accessibilityLabel={[label, [figure, caption].filter(Boolean).join(' '), status].filter(Boolean).join('. ')}
      onPress={onPress}
      containerStyle={[parts.moduleBox, { flexBasis: TILE_BASIS * Math.min(2, Math.max(1, fontScale)) }]}
      style={({ focused }: { pressed: boolean; focused?: boolean }) => [parts.module, beside && parts.moduleBeside, { backgroundColor: tint }, focused && core.focus]}>
      {showArt ? (
        <View style={beside ? parts.moduleArtBeside : parts.moduleArt}>
          <Art slot={art} width={beside ? 80 : width >= 360 ? 72 : 64} />
        </View>
      ) : null}
      <View style={[parts.moduleWords, beside && parts.moduleWordsBeside]}>
        <Text variant="title" accessibilityRole="none" style={{ color: ink }}>
          {label}
        </Text>
        <View>
          {figure ? (
            <Text variant="display" accessibilityRole="none" style={[parts.moduleFigure, figure.length > 7 && parts.moduleFigureLong, { color: ink }]}>
              {figure}
            </Text>
          ) : null}
          {caption ? (
            <Text variant="small" style={{ color: ink, fontFamily: theme.fonts.bodyMedium }}>
              {caption}
            </Text>
          ) : null}
        </View>
        {status ? (
          <View style={parts.modulePill}>
            <Text variant="utility" style={[{ color: ink }, theme.tabular]}>
              {status}
            </Text>
          </View>
        ) : null}
      </View>
    </Tappable>
  );
}

// --- Photos -------------------------------------------------------------------------

/**
 * A private photo. It asks the server for a short-lived link each time it is shown;
 * if access was removed since, the link is refused and the tile says so.
 */
export function PrivatePhoto({ objectPath, size = 96, label }: { objectPath: string; size?: number | 'full'; label: string }) {
  const [failed, setFailed] = useState(false);
  const reduced = useReducedMotion();
  const link = useQuery({
    queryKey: ['photo', objectPath],
    queryFn: () => signedPhotoUrl(objectPath),
    staleTime: 240_000,
    gcTime: 280_000,
    retry: 1,
  });
  const box = size === 'full' ? parts.photoFull : { width: size, height: size };

  if (link.isError || failed) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label} could not load. Try again.`}
        onPress={() => {
          setFailed(false);
          void link.refetch();
        }}
        style={[parts.photo, box, parts.photoMissing]}>
        <Icon name="image-off-outline" tint={color.inkMuted} />
        <Text variant="utility" tone="muted" center>
          Try again
        </Text>
      </Pressable>
    );
  }
  if (!link.data) return <View accessibilityLabel={`${label} loading`} style={[parts.photo, box]} />;
  return (
    <Image
      source={{ uri: link.data }}
      accessibilityLabel={label}
      contentFit="cover"
      // Never write private photos to a shared disk cache.
      cachePolicy="memory"
      transition={reduced ? 0 : motion.settle}
      onError={() => setFailed(true)}
      style={[parts.photo, box]}
    />
  );
}

export function PhotoStrip({ photos, label }: { photos: { id: string; object_path: string }[]; label: string }) {
  if (photos.length === 0) return null;
  return (
    <View style={parts.strip}>
      {photos.map((photo, index) => (
        <PrivatePhoto key={photo.id} objectPath={photo.object_path} label={`${label} ${index + 1} of ${photos.length}`} />
      ))}
    </View>
  );
}

/** Preview of a photo that has not been sent yet. */
export function LocalPhotoPreview({ photo, onRemove, label }: { photo: LocalPhoto; onRemove?: () => void; label: string }) {
  return (
    <View>
      <Image source={{ uri: photo.uri }} accessibilityLabel={label} contentFit="cover" style={[parts.photo, parts.photoFull]} />
      {onRemove ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Remove this photo" onPress={onRemove} style={parts.remove}>
          <Icon name="close" tint={color.danger} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** A person's monogram in one of the module colours, picked from their name so it stays the same everywhere. */
const MONOGRAM = [
  [color.chores, color.choresInk],
  [color.expenses, color.expensesInk],
  [color.pantry, color.pantryInk],
  [color.kids, color.kidsInk],
  [color.helpers, color.helpersInk],
] as const;

export function Initials({ name, size = tap.min }: { name: string | null | undefined; size?: number }) {
  const clean = (name ?? '').trim();
  const letters = (clean || '?')
    .split(/\s+/)
    .slice(-2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('');
  let hash = 0;
  for (const ch of clean) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const [bg, fg] = MONOGRAM[hash % MONOGRAM.length];
  return (
    <View style={[parts.initials, { width: size, height: size, borderRadius: size / 2, backgroundColor: bg }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Text variant={size >= 44 ? 'bodyStrong' : 'utility'} maxFontSizeMultiplier={1.3} style={{ color: fg }}>
        {letters || '?'}
      </Text>
    </View>
  );
}

const parts = StyleSheet.create({
  hero: { paddingHorizontal: space[5], paddingBottom: space[1], gap: space[3] },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: space[2], minHeight: tap.min },
  heroPanel: { backgroundColor: color.hero, borderRadius: radius.lg, paddingHorizontal: space[5], paddingTop: space[4], paddingBottom: space[4], gap: space[3], overflow: 'hidden' },
  heroArt: { position: 'absolute', right: -12, top: -6 },
  ringCentre: { alignItems: 'center', justifyContent: 'center' },
  summary: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[3] },
  helperCard: {
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    minHeight: 68,
    paddingVertical: space[3],
    paddingHorizontal: space[3],
    backgroundColor: color.surface,
    borderWidth: border.hairline,
    borderColor: color.line,
    borderRadius: radius.md,
  },
  moment: { borderRadius: radius.lg, paddingVertical: space[8], paddingHorizontal: space[5], alignItems: 'center', gap: space[2] },
  momentIcon: { width: 68, height: 68, borderRadius: 34, alignItems: 'center', justifyContent: 'center', marginBottom: space[2] },
  // The operational card: white on the canvas, one hairline, no shadow.
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    paddingVertical: space[3],
    paddingHorizontal: space[4],
    minHeight: 68,
    backgroundColor: color.surface,
    borderWidth: border.hairline,
    borderColor: color.line,
    borderRadius: radius.md,
    overflow: 'hidden',
  },
  // The next chore: pale aqua with a deep-teal edge; the padding absorbs the thicker edge.
  cardNow: { backgroundColor: color.primaryTint, borderColor: color.primaryInk, borderWidth: 1.5, paddingVertical: space[3] - 0.5, paddingHorizontal: space[4] - 0.5 },
  accent: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 4 },
  rowStacked: { flexDirection: 'column', alignItems: 'stretch', gap: space[2] },
  rowIcons: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  iconTile: { width: 40, height: 40, borderRadius: radius.sm + 2, alignItems: 'center', justifyContent: 'center' },
  iconTileSmall: { width: 36, height: 36, borderRadius: radius.sm },
  group: { backgroundColor: color.surface, borderWidth: border.hairline, borderColor: color.line, borderRadius: radius.md },
  // Every row is at least 60 tall, so one-line and two-line rows sit on the same rhythm.
  groupRow: { flexDirection: 'row', alignItems: 'center', gap: space[3], minHeight: 60, paddingVertical: space[3], paddingHorizontal: space[4] },
  groupFirst: { borderTopLeftRadius: radius.md - border.hairline, borderTopRightRadius: radius.md - border.hairline },
  groupLast: { borderBottomLeftRadius: radius.md - border.hairline, borderBottomRightRadius: radius.md - border.hairline },
  groupDivider: { borderTopWidth: border.hairline, borderTopColor: color.line },
  railRow: { flexDirection: 'row', alignItems: 'stretch', gap: space[2] },
  rail: { width: 20, alignItems: 'center' },
  railLine: { position: 'absolute', top: 0, bottom: -space[2], width: 2, backgroundColor: color.line },
  dot: { marginTop: 17, width: 14, height: 14, borderRadius: 7, backgroundColor: color.surface, borderWidth: 2, borderColor: color.controlEdge },
  dotDone: { backgroundColor: color.primaryInk, borderColor: color.primaryInk },
  dotNow: { borderColor: color.primaryInk, borderWidth: 4 },
  dotLate: { borderColor: color.waiting, borderWidth: 3 },
  dotAlert: { borderColor: color.danger, borderWidth: 3 },
  // Two to a row. The basis (set inline) is 132 times the text size, so a pair stacks once a tile
  // would be too narrow for its words: under browser zoom, or from about 1.3x system text on a 360pt phone.
  moduleBox: { flexGrow: 1, flexShrink: 1 },
  module: { flexGrow: 1, minHeight: 148, borderRadius: radius.lg, padding: space[3], gap: space[1] },
  // Reversed so the drawing, first in order, lands on the right.
  moduleBeside: { flexDirection: 'row-reverse', alignItems: 'center', padding: space[4], gap: space[2] },
  // The drawings carry their own margin, so they are pulled out a little to line up with the words.
  moduleArt: { alignSelf: 'flex-start', marginTop: -space[2], marginLeft: -space[2], marginBottom: -space[1] },
  moduleArtBeside: { marginRight: -space[2] },
  moduleWords: { flexGrow: 1, gap: space[1] },
  moduleWordsBeside: { flex: 1, alignSelf: 'stretch' },
  moduleFigure: { fontSize: 28, lineHeight: 32, ...theme.tabular },
  // A long peso total steps down so it stays on one line in a phone-width tile.
  moduleFigureLong: { fontSize: theme.type.title.fontSize },
  modulePill: { alignSelf: 'flex-start', maxWidth: '100%', marginTop: 'auto', backgroundColor: color.paper, borderRadius: radius.pill, paddingHorizontal: space[3], paddingVertical: space[1] },
  strip: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  photo: { borderRadius: radius.md, backgroundColor: color.sunken, overflow: 'hidden' },
  photoFull: { width: '100%', aspectRatio: 4 / 3 },
  photoMissing: { alignItems: 'center', justifyContent: 'center', gap: space[1] },
  remove: {
    position: 'absolute',
    top: space[2],
    right: space[2],
    width: tap.min,
    height: tap.min,
    borderRadius: radius.pill,
    backgroundColor: color.dangerTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: { alignItems: 'center', justifyContent: 'center' },
});
