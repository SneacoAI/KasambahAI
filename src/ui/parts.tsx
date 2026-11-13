import { useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { isOverdue, type OccurrenceStatus, STATUS_LABEL } from '@/domain/chores';
import { dateParts, formatInstantTime, formatTime, type LocalDate, relativeDay } from '@/domain/dates';
import type { Occurrence } from '@/lib/api';
import { type LocalPhoto, signedPhotoUrl } from '@/lib/media';
import { color, theme } from '@/theme';

import { Badge, type BadgeTone, Icon, type IconName, styles as core, Text } from './core';

const { space, radius, border, tap } = theme;

// --- The calendar leaf: the app's one signature ---------------------------------

/**
 * A tear-off calendar leaf for the household's "today". One per screen, at the top.
 * Sundays are filled, as on a wall calendar.
 */
export function CalendarLeaf({ date }: { date: LocalDate }) {
  const p = dateParts(date);
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={`${p.weekdayLong}, ${p.monthLong} ${p.day}`}
      style={[leaf.frame, p.isSunday && { backgroundColor: color.primaryTint }]}>
      <View style={leaf.strip}>
        <View style={leaf.holes}>
          {[0, 1, 2, 3, 4].map((i) => (
            <View key={i} style={leaf.hole} />
          ))}
        </View>
        <Text variant="utility" tone="onPrimary" center>
          {p.weekdayShort}
        </Text>
      </View>
      <Text variant="leaf" tone="primary" center style={{ marginTop: space[1] }}>
        {p.day}
      </Text>
      <Text variant="utility" tone="muted" center style={{ marginBottom: space[2] }}>
        {p.monthShort}
      </Text>
    </View>
  );
}

/** The leaf with the single number this screen is about. */
export function DayHeader({ date, label, figure, caption }: { date: LocalDate; label: string; figure: string; caption?: string }) {
  return (
    <View style={leaf.header}>
      <CalendarLeaf date={date} />
      <View style={{ flex: 1, minWidth: 120 }} accessible accessibilityLabel={`${label}: ${figure}${caption ? `. ${caption}` : ''}`}>
        <Text variant="utility" tone="muted">
          {label}
        </Text>
        <Text variant="figure" tone="primary">
          {figure}
        </Text>
        {caption ? (
          <Text variant="small" tone="muted">
            {caption}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

export function ProgressBar({ done, total }: { done: number; total: number }) {
  const ratio = total > 0 ? Math.min(1, done / total) : 0;
  return (
    <View accessibilityRole="progressbar" accessibilityLabel={`${done} of ${total} done`} accessibilityValue={{ min: 0, max: total, now: done }} style={parts.bar}>
      <View style={[parts.barFill, { width: `${Math.round(ratio * 100)}%` }]} />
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

export function choreMeta(o: Occurrence, today: LocalDate, timezone: string, assignee?: string | null): string {
  const bits: string[] = [];
  if (o.status === 'completed' && o.completed_at) bits.push(`Done ${formatInstantTime(o.completed_at, timezone)}`);
  else if (o.status === 'needs_review') bits.push(`Sent ${formatInstantTime(o.updated_at, timezone)}`);
  else bits.push(`Due ${relativeDay(o.local_date, today).toLowerCase()} ${formatTime(o.due_local_time)}`);
  if (assignee) bits.push(assignee);
  return bits.join(' · ');
}

export function ChoreRow({ occurrence, today, timezone, assignee, forOwner, onPress }: { occurrence: Occurrence; today: LocalDate; timezone: string; assignee?: string | null; forOwner?: boolean; onPress: () => void }) {
  const late = isOverdue(occurrence);
  const meta = choreMeta(occurrence, today, timezone, assignee);
  const done = occurrence.status === 'completed';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${occurrence.title}. ${occurrence.status === 'needs_review' && forOwner ? 'Needs review' : STATUS_LABEL[occurrence.status]}${late ? ', late' : ''}. ${meta}`}
      onPress={onPress}
      style={({ pressed, focused }: { pressed: boolean; focused?: boolean }) => [parts.row, pressed && { backgroundColor: color.sunken }, focused && core.focus]}>
      <View style={[parts.tile, { backgroundColor: done ? color.successTint : color.chores }]}>
        {done ? (
          <Icon name="check-bold" tint={color.success} />
        ) : (
          <Text variant="title" style={{ color: color.choresInk }}>
            {occurrence.title.trim().charAt(0).toUpperCase()}
          </Text>
        )}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong">{occurrence.title}</Text>
        <Text variant="small" tone="muted">
          {meta}
        </Text>
        <View style={{ marginTop: space[1] }}>
          <StatusBadge status={occurrence.status} forOwner={forOwner} late={late} />
        </View>
      </View>
      <Icon name="chevron-right" tint={color.inkMuted} />
    </Pressable>
  );
}

/** A full-width row that goes somewhere: a count that needs attention, a settings entry. */
export function LinkRow({ icon, title, detail, badge, onPress, tint = color.sunken, ink = color.ink }: { icon: IconName; title: string; detail?: string; badge?: { label: string; tone: BadgeTone }; onPress: () => void; tint?: string; ink?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[title, detail, badge?.label].filter(Boolean).join('. ')}
      onPress={onPress}
      style={({ pressed, focused }: { pressed: boolean; focused?: boolean }) => [parts.row, pressed && { backgroundColor: color.sunken }, focused && core.focus]}>
      <View style={[parts.tile, { backgroundColor: tint }]}>
        <Icon name={icon} tint={ink} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong">{title}</Text>
        {detail ? (
          <Text variant="small" tone="muted">
            {detail}
          </Text>
        ) : null}
        {badge ? (
          <View style={{ marginTop: space[1] }}>
            <Badge label={badge.label} tone={badge.tone} />
          </View>
        ) : null}
      </View>
      <Icon name="chevron-right" tint={color.inkMuted} />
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
      style={({ pressed, focused }: { pressed: boolean; focused?: boolean }) => [parts.module, { backgroundColor: tint }, pressed && { opacity: 0.8 }, focused && core.focus]}>
      <Icon name={icon} tint={ink} />
      <View>
        <Text variant="utility" style={{ color: ink }}>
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

const leaf = StyleSheet.create({
  header: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[4] },
  frame: {
    width: 104,
    borderRadius: radius.md,
    borderWidth: border.hairline,
    borderColor: color.line,
    backgroundColor: color.surface,
    overflow: 'hidden',
  },
  strip: { backgroundColor: color.primary, paddingBottom: space[1] },
  holes: { flexDirection: 'row', justifyContent: 'space-evenly', paddingTop: 5, paddingBottom: 4 },
  hole: { width: 6, height: 6, borderRadius: 3, backgroundColor: color.paper },
});

const parts = StyleSheet.create({
  bar: { height: 10, borderRadius: radius.pill, backgroundColor: color.sunken, overflow: 'hidden' },
  barFill: { height: '100%', borderRadius: radius.pill, backgroundColor: color.primaryInk },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    padding: space[3],
    minHeight: 72,
    backgroundColor: color.surface,
    borderRadius: radius.md,
    borderWidth: border.hairline,
    borderColor: color.line,
  },
  tile: { width: 52, height: 52, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  module: { flex: 1, minHeight: 104, borderRadius: radius.md, padding: space[3], justifyContent: 'space-between' },
  strip: { flexDirection: 'row', flexWrap: 'wrap', gap: space[2] },
  photo: { borderRadius: radius.md, backgroundColor: color.sunken, overflow: 'hidden' },
  photoFull: { width: '100%', aspectRatio: 4 / 3 },
  photoMissing: { alignItems: 'center', justifyContent: 'center', gap: space[1], borderWidth: border.hairline, borderColor: color.line },
  remove: {
    position: 'absolute',
    top: space[2],
    right: space[2],
    width: tap.min,
    height: tap.min,
    borderRadius: radius.md,
    backgroundColor: color.dangerTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: { backgroundColor: color.kids, alignItems: 'center', justifyContent: 'center' },
});
