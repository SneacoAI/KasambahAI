import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { isOverdue, type OccurrenceStatus, STATUS_LABEL } from '@/domain/chores';
import { formatInstantTime, formatTime, type LocalDate, relativeDay } from '@/domain/dates';
import type { Occurrence } from '@/lib/api';
import { type LocalPhoto, signedPhotoUrl } from '@/lib/media';
import { color, theme } from '@/theme';

import { Badge, type BadgeTone, Icon, type IconName, styles as core, Text } from './core';

const { space, radius, tap, motion } = theme;

/** True when the person asked their phone for less motion. Animations then jump to their end. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let alive = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => alive && setReduced(value));
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return reduced;
}

// --- The greeting and the ring: what every dashboard opens with ---------------------

/** A hello by name, then the state of the day in one sentence. */
export function Greeting({ hello, line }: { hello: string; line: string }) {
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={`${hello} ${line}`}>
      <Text variant="display">{hello}</Text>
      <Text variant="display" tone="primary">
        {line}
      </Text>
    </View>
  );
}

/** Eases a number toward its target over a short time; jumps straight there when motion is reduced. */
function useEased(target: number, duration: number, skip: boolean): number {
  const [value, setValue] = useState(0);
  const last = useRef(0);
  useEffect(() => {
    if (skip) return;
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
 * The day's progress as a ring that fills. The app's signature: one per dashboard.
 * The count is written inside it, so the ring is never the only way to read progress.
 */
export function ProgressRing({ done, total, size = 124, caption = 'today' }: { done: number; total: number; size?: number; caption?: string }) {
  const stroke = 12;
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const ratio = total > 0 ? Math.min(1, done / total) : 0;
  const reduced = useReducedMotion();
  const shown = useEased(ratio, 900, reduced);
  const offset = circumference * (1 - shown);
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`${done} of ${total} done ${caption}`}
      accessibilityValue={{ min: 0, max: total, now: done }}
      style={{ width: size, height: size }}>
      <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={color.sunken} strokeWidth={stroke} fill="none" />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color.primary}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={offset}
        />
      </Svg>
      <View style={[StyleSheet.absoluteFill, parts.ringCentre]}>
        <Text variant="figure">
          {done}/{total}
        </Text>
        <Text variant="small" tone="muted">
          {caption}
        </Text>
      </View>
    </View>
  );
}

/** The ring beside the one thing that needs this person now. */
export function DaySummary({ done, total, children }: { done: number; total: number; children: ReactNode }) {
  return (
    <View style={parts.summary}>
      <ProgressRing done={done} total={total} />
      <View style={{ flex: 1, minWidth: 140, gap: space[1] }}>{children}</View>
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
  blocked: 'alert',
  needs_review: 'timer-sand',
  redo_requested: 'restore',
};

/** The owner reads "Needs review" for the same state a helper reads as "Waiting for review". */
export function StatusBadge({ status, forOwner, late }: { status: OccurrenceStatus; forOwner?: boolean; late?: boolean }) {
  if (late && (status === 'pending' || status === 'redo_requested')) {
    return <Badge label={status === 'redo_requested' ? 'Redo · late' : 'Late'} tone="danger" icon="clock-alert-outline" />;
  }
  const label = status === 'needs_review' && forOwner ? 'Needs review' : STATUS_LABEL[status];
  return <Badge label={label} tone={STATUS_TONE[status]} icon={STATUS_ICON[status]} />;
}

/** "Lorna · done 8:12 AM", "Due today 7:30 PM": who, then where it stands, in words. */
export function choreMeta(o: Occurrence, today: LocalDate, timezone: string, assignee?: string | null): string {
  let state: string;
  if (o.status === 'completed' && o.completed_at) state = `done ${formatInstantTime(o.completed_at, timezone)}`;
  else if (o.status === 'needs_review') state = `sent ${formatInstantTime(o.updated_at, timezone)}`;
  else if (o.status === 'skipped') state = 'skipped';
  else state = `due ${relativeDay(o.local_date, today).toLowerCase()} ${formatTime(o.due_local_time)}`;
  return assignee ? `${assignee} · ${state}` : state.charAt(0).toUpperCase() + state.slice(1);
}

export type RailPosition = { first: boolean; last: boolean };

/**
 * One chore. In a day's list it sits on a rail, morning to night: a filled dot is done,
 * a ringed dot is where the day is now. The state is always written out as well.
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

  const body = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${occurrence.title}. ${spoken}${late ? ', late' : ''}. ${meta}`}
      onPress={onPress}
      style={({ pressed, focused }: { pressed: boolean; focused?: boolean }) => [
        parts.row,
        current && { backgroundColor: color.primaryTint },
        pressed && { transform: [{ scale: 0.98 }], backgroundColor: current ? color.primaryTint : color.line },
        focused && core.focus,
      ]}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong" tone={quiet ? 'muted' : 'ink'}>
          {occurrence.title}
        </Text>
        <Text variant="small" tone="muted">
          {meta}
        </Text>
        {showBadge ? (
          <View style={{ marginTop: space[1] }}>
            <StatusBadge status={status} forOwner={forOwner} late={late} />
          </View>
        ) : null}
      </View>
      {done ? <Icon name="check" tint={color.success} /> : <Icon name="chevron-right" tint={color.inkMuted} />}
    </Pressable>
  );
  if (!rail) return body;

  return (
    <View style={parts.railRow}>
      <View style={parts.rail} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={[parts.railLine, rail.first && { top: 24 }, rail.last && { bottom: undefined, height: 24 }, rail.first && rail.last && { height: 0 }]} />
        <View style={[parts.dot, done && parts.dotDone, current && parts.dotNow, (status === 'blocked' || late) && !done && parts.dotAlert]} />
      </View>
      <View style={{ flex: 1 }}>{body}</View>
    </View>
  );
}

/** A full-width row that goes somewhere: a count that needs attention, a settings entry. */
export function LinkRow({ icon, title, detail, badge, onPress, tint = color.sunken, ink = color.ink }: { icon: IconName; title: string; detail?: string; badge?: { label: string; tone: BadgeTone }; onPress: () => void; tint?: string; ink?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[title, detail, badge?.label].filter(Boolean).join('. ')}
      onPress={onPress}
      style={({ pressed, focused }: { pressed: boolean; focused?: boolean }) => [parts.row, { backgroundColor: tint }, pressed && { transform: [{ scale: 0.98 }] }, focused && core.focus]}>
      <Icon name={icon} tint={ink} size={24} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong" style={{ color: ink }}>
          {title}
        </Text>
        {detail ? (
          <Text variant="small" style={{ color: ink }}>
            {detail}
          </Text>
        ) : null}
        {badge ? (
          <View style={{ marginTop: space[1] }}>
            <Badge label={badge.label} tone={badge.tone} />
          </View>
        ) : null}
      </View>
      <Icon name="chevron-right" tint={ink} />
    </Pressable>
  );
}

/** A module shortcut in its own pastel: the label is the control, the icon only supports it. */
export function ModuleTile({ label, icon, tint, ink, onPress, detail }: { label: string; icon: IconName; tint: string; ink: string; onPress: () => void; detail?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={detail ? `${label}. ${detail}` : label}
      onPress={onPress}
      style={({ pressed, focused }: { pressed: boolean; focused?: boolean }) => [parts.module, { backgroundColor: tint }, pressed && { transform: [{ scale: 0.97 }] }, focused && core.focus]}>
      <Icon name={icon} tint={ink} size={26} />
      <View>
        <Text variant="title" style={{ color: ink }}>
          {label}
        </Text>
        {detail ? (
          <Text variant="small" style={{ color: ink }}>
            {detail}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

// --- Photos -------------------------------------------------------------------------

/**
 * A private photo. It asks the server for a short-lived link each time it is shown;
 * if access was removed since, the link is refused and the tile says so.
 */
export function PrivatePhoto({ objectPath, size = 96, label }: { objectPath: string; size?: number | 'full'; label: string }) {
  const [failed, setFailed] = useState(false);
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
        <Icon name="image-broken-variant" tint={color.inkMuted} />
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
      transition={motion.settle}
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

export function Initials({ name, size = tap.min }: { name: string | null | undefined; size?: number }) {
  const letters = (name ?? '?')
    .trim()
    .split(/\s+/)
    .slice(-2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('');
  return (
    <View style={[parts.initials, { width: size, height: size, borderRadius: size / 2 }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Text variant="bodyStrong" style={{ color: color.kidsInk }}>
        {letters || '?'}
      </Text>
    </View>
  );
}

const parts = StyleSheet.create({
  ringCentre: { alignItems: 'center', justifyContent: 'center' },
  summary: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[5] },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    paddingVertical: space[3],
    paddingHorizontal: space[4],
    minHeight: 68,
    backgroundColor: color.sunken,
    borderRadius: radius.md,
  },
  railRow: { flexDirection: 'row', alignItems: 'stretch', gap: space[2] },
  rail: { width: 20, alignItems: 'center' },
  railLine: { position: 'absolute', top: 0, bottom: -space[2], width: 2, backgroundColor: color.line },
  dot: { marginTop: 17, width: 14, height: 14, borderRadius: 7, backgroundColor: color.paper, borderWidth: 2, borderColor: color.line },
  dotDone: { backgroundColor: color.primaryInk, borderColor: color.primaryInk },
  dotNow: { borderColor: color.primaryInk, borderWidth: 3 },
  dotAlert: { borderColor: color.danger, borderWidth: 3 },
  module: { flex: 1, minHeight: 112, borderRadius: radius.lg, padding: space[4], justifyContent: 'space-between' },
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
  initials: { backgroundColor: color.kids, alignItems: 'center', justifyContent: 'center' },
});
