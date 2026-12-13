import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { type ComponentProps, type PropsWithChildren, type ReactNode, type Ref, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text as RNText,
  type StyleProp,
  type TextProps as RNTextProps,
  type TextStyle,
  View,
  type ViewInstance,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { color, type TextVariant, theme } from '@/theme';

import { Art, type ArtSlot } from './art';

const { space, radius, border, tap, type } = theme;

// --- Text ---------------------------------------------------------------------

type Tone = 'ink' | 'muted' | 'primary' | 'onPrimary' | 'danger' | 'success' | 'waiting' | 'info';
const toneColor: Record<Tone, string> = {
  ink: color.ink,
  muted: color.inkMuted,
  primary: color.primaryInk,
  onPrimary: color.onPrimary,
  danger: color.danger,
  success: color.success,
  waiting: color.waiting,
  info: color.info,
};

export type TextProps = RNTextProps & { variant?: TextVariant; tone?: Tone; center?: boolean };

/**
 * All text goes through here so type roles stay consistent and system font scaling is respected.
 * `heading` and `title` announce as headings. Inside a button, a tile or a radio the large text is
 * only a size, so those callers pass `accessibilityRole="none"`; the control's own label speaks.
 */
export function Text({ variant = 'body', tone = 'ink', center, style, ...rest }: TextProps) {
  const heading = variant === 'heading' || variant === 'title';
  return (
    <RNText
      accessibilityRole={heading ? 'header' : undefined}
      maxFontSizeMultiplier={variant === 'display' || variant === 'figure' ? 1.3 : 2}
      {...rest}
      style={[type[variant], { color: toneColor[tone] }, center && styles.center, style]}
    />
  );
}

// --- Motion preference ------------------------------------------------------------

// Known at once on the web; on a phone the first answer is asked for when the app loads and
// kept, so later screens start with it instead of animating for a frame before it arrives.
let reduceMotionKnown: boolean | null =
  Platform.OS === 'web' && typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : null;
if (reduceMotionKnown === null) {
  void AccessibilityInfo.isReduceMotionEnabled()
    .then((value) => {
      reduceMotionKnown = value;
    })
    .catch(() => undefined);
}

/**
 * True when the person asked their phone for less motion. Animations then jump to their end.
 * Until the phone has answered it also reads true, so nothing moves before the answer is in.
 */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState<boolean | null>(reduceMotionKnown);
  useEffect(() => {
    let alive = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      reduceMotionKnown = value;
      if (alive) setReduced(value);
    });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (value) => {
      reduceMotionKnown = value;
      setReduced(value);
    });
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);
  return reduced ?? true;
}

// --- Icon ----------------------------------------------------------------------

export type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

/** Icons are decoration beside a word. They are hidden from screen readers; the label speaks. */
export function Icon({ name, size = 22, tint = color.ink }: { name: IconName; size?: number; tint?: string }) {
  return (
    <MaterialCommunityIcons
      name={name}
      size={size}
      color={tint}
      accessibilityElementsHidden
      importantForAccessibility="no"
    />
  );
}

// --- Button ----------------------------------------------------------------------

/**
 * primary: the screen's main action, solid accent. secondary: outlined. quiet: grey.
 * tint: a header or utility action such as "Add", a light see-through wash of the accent.
 * danger: outlined red.
 */
type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'danger' | 'tint';

export type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: IconName;
  disabled?: boolean;
  /** Shown instead of the label while work is in flight, e.g. "Sending photo…". */
  busyLabel?: string | null;
  compact?: boolean;
  accessibilityHint?: string;
  testID?: string;
  /** Lets a screen move keyboard focus back to this button, e.g. after the panel it opened closes. */
  ref?: Ref<ViewInstance>;
};

export function Button({ label, onPress, variant = 'primary', icon, disabled, busyLabel, compact, accessibilityHint, testID, ref }: ButtonProps) {
  const busy = Boolean(busyLabel);
  const blocked = disabled || busy;
  const fg =
    blocked && !busy
      ? color.inkMuted
      : variant === 'primary'
        ? color.onPrimary
        : variant === 'secondary' || variant === 'tint'
          ? color.primaryInk
          : variant === 'danger'
            ? color.danger
            : color.ink;
  return (
    <Pressable
      ref={ref}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={busy ? busyLabel! : label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: blocked, busy }}
      disabled={blocked}
      onPress={onPress}
      style={({ pressed, focused }: { pressed: boolean; focused?: boolean }) => [
        styles.button,
        compact && styles.buttonCompact,
        variant === 'primary' && { backgroundColor: pressed ? color.primaryPressed : color.primary },
        variant === 'tint' && [styles.buttonTint, { backgroundColor: pressed ? color.primaryWashPressed : color.primaryWash }],
        variant === 'secondary' && { backgroundColor: pressed ? color.primaryTint : color.surface, borderColor: color.primaryInk },
        variant === 'quiet' && [styles.buttonQuiet, { backgroundColor: pressed ? color.sunken : color.surface }],
        variant === 'danger' && { backgroundColor: pressed ? color.dangerTint : color.surface, borderColor: color.danger },
        blocked && !busy && styles.buttonDisabled,
        focused && styles.focus,
      ]}>
      {busy ? <ActivityIndicator color={fg} /> : icon ? <Icon name={icon} size={compact ? 20 : 22} tint={fg} /> : null}
      <Text variant="bodyStrong" style={{ color: fg, flexShrink: 1 }} center>
        {busy ? busyLabel : label}
      </Text>
    </Pressable>
  );
}

/** A text-weight action, still a full 48pt target. */
export function LinkButton({ label, onPress, icon, tone = 'primary' }: { label: string; onPress: () => void; icon?: IconName; tone?: Tone }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed, focused }: { pressed: boolean; focused?: boolean }) => [styles.link, pressed && { opacity: 0.6 }, focused && styles.focus]}>
      {icon ? <Icon name={icon} size={20} tint={toneColor[tone]} /> : null}
      <Text variant="bodyStrong" tone={tone}>
        {label}
      </Text>
    </Pressable>
  );
}

/** Square icon control. The label is required: it is what a screen reader says. */
export function IconButton({ icon, label, onPress, badge }: { icon: IconName; label: string; onPress: () => void; badge?: number }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={badge ? `${label}, ${badge} unread` : label}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed, focused }: { pressed: boolean; focused?: boolean }) => [styles.iconButton, pressed && { backgroundColor: color.sunken }, focused && styles.focus]}>
      <Icon name={icon} />
      {badge ? (
        <View style={styles.badgeDot}>
          <Text variant="utility" style={{ color: color.paper }}>
            {badge > 9 ? '9+' : badge}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

// --- Chips -----------------------------------------------------------------------

export type ChipOption<T extends string> = { value: T; label: string; count?: number; icon?: IconName };

/**
 * Single-choice filter row. One line that scrolls sideways when it does not fit, never wrapping
 * or shrinking a label. `bleed` lets a screen-level row run to the screen edges, so a chip cut
 * off at the edge shows there is more to scroll to; the first and last chips keep the page margin.
 */
export function ChipRow<T extends string>({ options, value, onChange, label, bleed }: { options: ChipOption<T>[]; value: T; onChange: (value: T) => void; label: string; bleed?: boolean }) {
  // Where each chip sits, so a chip reached by keyboard, or chosen from another screen, is
  // scrolled fully into view instead of being left half off the edge.
  const scroller = useRef<ScrollViewInstance>(null);
  const chips = useRef<Record<string, { x: number; width: number }>>({});
  const view = useRef({ x: 0, width: 0 });
  const reveal = (key: string) => {
    const chip = chips.current[key];
    const { x, width } = view.current;
    if (!chip || width === 0) return;
    // Matches the content padding below, so a revealed chip keeps its margin and its focus outline.
    const margin = bleed ? space[5] : space[1];
    let next: number | null = null;
    if (chip.x - margin < x) next = Math.max(0, chip.x - margin);
    else if (chip.x + chip.width + margin > x + width) next = chip.x + chip.width + margin - width;
    if (next === null) return;
    scroller.current?.scrollTo({ x: next, animated: false });
    // Scroll events arrive later and throttled; record the new offset now so a quick second reveal starts from it.
    view.current.x = next;
  };
  useEffect(() => {
    reveal(value);
    // Only when the chosen chip changes; reveal reads the latest layout through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <ScrollView
      ref={scroller}
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityRole="tablist"
      accessibilityLabel={label}
      onLayout={(e) => {
        view.current.width = e.nativeEvent.layout.width;
        reveal(value);
      }}
      onScroll={(e) => {
        view.current.x = e.nativeEvent.contentOffset.x;
      }}
      scrollEventThrottle={32}
      style={bleed ? styles.chipRowBleed : styles.chipRowPlain}
      contentContainerStyle={[styles.chipRow, bleed && styles.chipRowBleedContent]}>
      {options.map((option) => (
        <View
          key={option.value}
          onLayout={(e) => {
            chips.current[option.value] = { x: e.nativeEvent.layout.x, width: e.nativeEvent.layout.width };
            if (option.value === value) reveal(value);
          }}>
          <Chip
            label={option.count === undefined ? option.label : `${option.label} ${option.count}`}
            icon={option.icon}
            selected={option.value === value}
            onPress={() => onChange(option.value)}
            onFocus={() => reveal(option.value)}
            role="tab"
          />
        </View>
      ))}
    </ScrollView>
  );
}

/**
 * A filter or choice chip: a white capsule with a hairline on the canvas, filled with the accent
 * when chosen. An optional outline icon leads the word; the word always carries the meaning.
 */
export function Chip({ label, selected, onPress, onFocus, role = 'button', icon }: { label: string; selected: boolean; onPress: () => void; onFocus?: () => void; role?: 'tab' | 'button' | 'checkbox'; icon?: IconName }) {
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={role === 'checkbox' ? { checked: selected } : { selected }}
      onPress={onPress}
      onFocus={onFocus}
      style={({ pressed, focused }: { pressed: boolean; focused?: boolean }) => [
        styles.chip,
        selected && styles.chipOn,
        pressed && { backgroundColor: selected ? color.primaryPressed : color.sunken },
        focused && styles.focus,
      ]}>
      {icon ? <Icon name={icon} size={16} tint={selected ? color.onPrimary : color.inkMuted} /> : null}
      <Text variant="utility" tone={selected ? 'onPrimary' : 'ink'}>
        {label}
      </Text>
    </Pressable>
  );
}

// --- Badge, banner, card -----------------------------------------------------------

export type BadgeTone = 'neutral' | 'done' | 'waiting' | 'danger' | 'info';
const badgeColors: Record<BadgeTone, { bg: string; fg: string }> = {
  neutral: { bg: color.sunken, fg: color.ink },
  done: { bg: color.successTint, fg: color.success },
  waiting: { bg: color.waitingTint, fg: color.waiting },
  danger: { bg: color.dangerTint, fg: color.danger },
  info: { bg: color.infoTint, fg: color.info },
};

/** Status is always a word (optionally with an icon). Colour only supports it. */
export function Badge({ label, tone = 'neutral', icon }: { label: string; tone?: BadgeTone; icon?: IconName }) {
  const c = badgeColors[tone];
  return (
    <View style={[styles.badge, { backgroundColor: c.bg }]}>
      {icon ? <Icon name={icon} size={14} tint={c.fg} /> : null}
      <Text variant="utility" style={{ color: c.fg }}>
        {label}
      </Text>
    </View>
  );
}

export function Banner({ tone = 'danger', message, actionLabel, onAction }: { tone?: 'danger' | 'info' | 'waiting' | 'done'; message: string; actionLabel?: string; onAction?: () => void }) {
  const c = badgeColors[tone];
  const icon: IconName = tone === 'danger' ? 'alert-circle-outline' : tone === 'done' ? 'check-circle-outline' : 'information-outline';
  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.banner, { backgroundColor: c.bg }]}>
      <Icon name={icon} tint={c.fg} />
      <View style={{ flex: 1, gap: space[2] }}>
        <Text variant="body" style={{ color: c.fg, fontFamily: theme.fonts.bodyMedium }}>
          {message}
        </Text>
        {actionLabel && onAction ? (
          <Pressable accessibilityRole="button" onPress={onAction} style={styles.bannerAction}>
            <Text variant="bodyStrong" style={{ color: c.fg, textDecorationLine: 'underline' }}>
              {actionLabel}
            </Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

export function Card({ children, style }: PropsWithChildren<{ style?: StyleProp<ViewStyle> }>) {
  return <View style={[styles.card, style]}>{children}</View>;
}

/** A quiet section heading. With `count`, the number sits beside it in a small pill. */
export function SectionLabel({ children, count }: { children: string; count?: number }) {
  if (count === undefined) {
    return (
      <Text variant="utility" tone="muted" accessibilityRole="header">
        {children}
      </Text>
    );
  }
  return (
    <View style={styles.sectionLabel} accessible accessibilityRole="header" accessibilityLabel={`${children}, ${count}`}>
      <Text variant="utility" tone="muted">
        {children}
      </Text>
      <View style={styles.countPill}>
        <Text variant="utility">{String(count)}</Text>
      </View>
    </View>
  );
}

// --- Screen ----------------------------------------------------------------------

export type ScreenProps = PropsWithChildren<{
  title?: string;
  /** Shows a back control. Pass a function to override where it goes. */
  back?: boolean | (() => void);
  right?: ReactNode;
  /** Pinned below the scrolling content, in thumb reach: the screen's primary action. */
  footer?: ReactNode;
  onRefresh?: () => Promise<unknown>;
  scroll?: boolean;
  edges?: ('top' | 'bottom')[];
  /** The screen sits above the tab bar; it keeps a little extra room at the end of the scroll. */
  tabbed?: boolean;
  /** Content runs edge to edge; the screen's own blocks set their padding. */
  bleed?: boolean;
}>;

export function Screen({ title, back, right, footer, children, onRefresh, scroll = true, edges = ['top', 'bottom'], tabbed, bleed }: ScreenProps) {
  const [refreshing, setRefreshing] = useState(false);
  const refresh = onRefresh
    ? async () => {
        setRefreshing(true);
        try {
          await onRefresh();
        } finally {
          setRefreshing(false);
        }
      }
    : undefined;
  const goBack = typeof back === 'function' ? back : () => (router.canGoBack() ? router.back() : router.replace('/'));

  const body = scroll ? (
    <ScrollView
      style={{ flex: 1 }}
      contentContainerStyle={[styles.content, tabbed && styles.contentTabbed, bleed && styles.contentBleed]}
      keyboardShouldPersistTaps="handled"
      refreshControl={refresh ? <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={color.primaryInk} /> : undefined}>
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.content, { flex: 1 }]}>{children}</View>
  );

  return (
    <SafeAreaView style={styles.safe} edges={edges}>
      <KeyboardAvoidingView style={styles.frame} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {title || back || right ? (
          <View style={styles.header}>
            {back ? <IconButton icon="arrow-left" label="Back" onPress={goBack} /> : null}
            <View style={{ flex: 1 }}>
              {title ? (
                <Text variant="heading" numberOfLines={2}>
                  {title}
                </Text>
              ) : null}
            </View>
            {right}
          </View>
        ) : null}
        {body}
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// --- States ----------------------------------------------------------------------

/** Row-shaped placeholders: the list is coming, and this is roughly its shape. */
export function LoadingRows({ rows = 3, label = 'Loading' }: { rows?: number; label?: string }) {
  return (
    <View accessibilityRole="progressbar" accessibilityLabel={label} style={{ gap: space[3] }}>
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={styles.skeletonRow}>
          <View style={styles.skeletonThumb} />
          <View style={{ flex: 1, gap: space[2] }}>
            <View style={[styles.skeletonLine, { width: '70%' }]} />
            <View style={[styles.skeletonLine, { width: '40%' }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

/**
 * Nothing here yet, said plainly, with one way forward. A warm illustration (`art`) anchors the
 * card where it helps; operational surfaces (medicine, photo proof) pass only an icon.
 */
export function EmptyState({ title, body, actionLabel, onAction, icon = 'calendar-blank-outline', art }: { title: string; body?: string; actionLabel?: string; onAction?: () => void; icon?: IconName; art?: ArtSlot }) {
  return (
    <View style={styles.empty}>
      {art ? (
        <Art slot={art} width={104} />
      ) : (
        <View style={styles.emptyIcon}>
          <Icon name={icon} size={28} tint={color.primaryInk} />
        </View>
      )}
      <Text variant="title" center>
        {title}
      </Text>
      {body ? (
        <Text variant="body" tone="muted" center>
          {body}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <View style={{ alignSelf: 'stretch', marginTop: space[2] }}>
          <Button label={actionLabel} onPress={onAction} />
        </View>
      ) : null}
    </View>
  );
}

/** A failed load: what happened, that nothing was changed, and one way forward. */
export function ErrorState({ message, onRetry, permission }: { message: string; onRetry?: () => void; permission?: boolean }) {
  return (
    <View style={styles.empty}>
      {permission ? (
        <View style={[styles.emptyIcon, { backgroundColor: color.dangerTint }]}>
          <Icon name="lock-outline" size={28} tint={color.danger} />
        </View>
      ) : (
        <Art slot="offline" width={88} />
      )}
      <Text variant="title" center>
        {permission ? 'Not available to you' : 'Could not load this'}
      </Text>
      <Text variant="body" tone="muted" center>
        {message}
      </Text>
      {onRetry ? (
        <View style={{ alignSelf: 'stretch', marginTop: space[2] }}>
          <Button label="Try again" variant="secondary" icon="refresh" onPress={onRetry} />
        </View>
      ) : null}
    </View>
  );
}

export const styles = StyleSheet.create({
  center: { textAlign: 'center' },
  safe: { flex: 1, backgroundColor: color.canvas },
  frame: { flex: 1, width: '100%', maxWidth: theme.maxContentWidth, alignSelf: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[2],
    paddingHorizontal: space[5],
    paddingTop: space[3],
    paddingBottom: space[2],
    minHeight: tap.primary,
  },
  content: { paddingHorizontal: space[5], paddingTop: space[2], paddingBottom: space[8], gap: space[5] },
  contentTabbed: { paddingBottom: space[8] },
  contentBleed: { paddingHorizontal: 0, paddingTop: 0 },
  footer: {
    paddingHorizontal: space[4],
    paddingTop: space[3],
    paddingBottom: space[3],
    gap: space[2],
    backgroundColor: color.canvas,
  },
  // Buttons are soft rectangles, not capsules, so they read differently from chips and status badges.
  button: {
    minHeight: tap.primary,
    paddingHorizontal: space[5],
    paddingVertical: space[3],
    borderRadius: radius.md,
    borderWidth: border.strong,
    borderColor: 'transparent',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[2],
  },
  buttonCompact: { minHeight: tap.min, paddingHorizontal: space[4], paddingVertical: space[2], borderRadius: radius.sm, gap: space[1] },
  buttonTint: { borderWidth: border.hairline, borderColor: color.primaryEdge },
  buttonDisabled: { backgroundColor: color.sunken, borderColor: 'transparent' },
  // Quiet is white with a hairline, so it still reads as a button on the canvas and on sheets.
  buttonQuiet: { borderWidth: border.hairline, borderColor: color.line },
  focus: Platform.select({
    web: { outlineStyle: 'solid', outlineWidth: border.strong, outlineColor: color.focus, outlineOffset: 2 } as unknown as ViewStyle,
    default: {},
  })!,
  // Controls sitting on the deep-teal hero: the ink ring is only 2.8:1 against teal, so the ring
  // there is white (6.2:1 on the hero), drawn outside the control with the same gap.
  focusOnHero: Platform.select({
    web: { outlineStyle: 'solid', outlineWidth: border.strong, outlineColor: color.onHero, outlineOffset: 2 } as unknown as ViewStyle,
    default: {},
  })!,
  link: { minHeight: tap.min, flexDirection: 'row', alignItems: 'center', gap: space[2], alignSelf: 'flex-start', paddingRight: space[2] },
  iconButton: {
    width: tap.min,
    height: tap.min,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.surface,
    borderWidth: border.hairline,
    borderColor: color.line,
  },
  badgeDot: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 4,
    borderRadius: radius.pill,
    backgroundColor: color.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // A horizontal scroller clips anything outside it, so the content keeps room on every side for the
  // 2px focus outline drawn 2px out; matching negative margins keep the row where it was in the layout.
  chipRow: { gap: space[2], paddingVertical: space[1], paddingLeft: space[1], paddingRight: space[4] },
  chipRowPlain: { marginVertical: -space[1], marginLeft: -space[1], flexGrow: 0 },
  chipRowBleed: { marginVertical: -space[1], marginHorizontal: -space[5], flexGrow: 0 },
  // Both sides set explicitly: on the web build a shorthand here loses to chipRow's own paddingRight.
  chipRowBleedContent: { paddingLeft: space[5], paddingRight: space[5] },
  sectionLabel: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space[2] },
  countPill: { minWidth: 24, paddingHorizontal: space[2], paddingVertical: 2, borderRadius: radius.pill, backgroundColor: color.surface, borderWidth: border.hairline, borderColor: color.line, alignItems: 'center' },
  chip: {
    minHeight: tap.min,
    paddingHorizontal: space[4],
    borderRadius: radius.pill,
    backgroundColor: color.surface,
    borderWidth: border.hairline,
    borderColor: color.line,
    flexDirection: 'row',
    gap: space[1] + 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipOn: { backgroundColor: color.primary, borderColor: color.primary },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[1],
    paddingHorizontal: space[3],
    paddingVertical: space[1],
    borderRadius: radius.pill,
    alignSelf: 'flex-start',
  },
  banner: { flexDirection: 'row', gap: space[3], padding: space[4], borderRadius: radius.md, alignItems: 'flex-start' },
  bannerAction: { minHeight: tap.min, justifyContent: 'center', alignSelf: 'flex-start' },
  // Operational cards: white on the daylight canvas, set apart by one hairline, never a shadow.
  card: {
    backgroundColor: color.surface,
    borderWidth: border.hairline,
    borderColor: color.line,
    borderRadius: radius.md,
    padding: space[4],
    gap: space[3],
  },
  empty: {
    alignItems: 'center',
    gap: space[2],
    paddingTop: space[5],
    paddingBottom: space[6],
    paddingHorizontal: space[5],
    backgroundColor: color.surface,
    borderWidth: border.hairline,
    borderColor: color.line,
    borderRadius: radius.lg,
  },
  emptyIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: color.primaryTint, alignItems: 'center', justifyContent: 'center', marginBottom: space[1] },
  skeletonRow: {
    flexDirection: 'row',
    gap: space[3],
    alignItems: 'center',
    padding: space[4],
    minHeight: 68,
    backgroundColor: color.surface,
    borderWidth: border.hairline,
    borderColor: color.line,
    borderRadius: radius.md,
  },
  skeletonThumb: { width: 40, height: 40, borderRadius: radius.sm, backgroundColor: color.sunken },
  skeletonLine: { height: 14, borderRadius: radius.sm, backgroundColor: color.sunken },
});

export type { TextStyle };
