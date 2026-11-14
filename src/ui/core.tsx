import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { router } from 'expo-router';
import { type ComponentProps, type PropsWithChildren, type ReactNode, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text as RNText,
  type StyleProp,
  type TextProps as RNTextProps,
  type TextStyle,
  View,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { color, type TextVariant, theme } from '@/theme';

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

/** All text goes through here so type roles stay consistent and system font scaling is respected. */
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

type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'danger' | 'dark';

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
};

export function Button({ label, onPress, variant = 'primary', icon, disabled, busyLabel, compact, accessibilityHint, testID }: ButtonProps) {
  const busy = Boolean(busyLabel);
  const blocked = disabled || busy;
  const fg =
    blocked && !busy
      ? color.inkMuted
      : variant === 'dark'
        ? color.paper
        : variant === 'primary'
        ? color.onPrimary
        : variant === 'secondary'
          ? color.primaryInk
          : variant === 'danger'
            ? color.danger
            : color.ink;
  return (
    <Pressable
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
        variant === 'dark' && { backgroundColor: pressed ? color.inkMuted : color.ink },
        variant === 'secondary' && { backgroundColor: pressed ? color.primaryTint : color.surface, borderColor: color.primaryInk },
        variant === 'quiet' && { backgroundColor: pressed ? color.line : color.sunken },
        variant === 'danger' && { backgroundColor: pressed ? color.dangerTint : color.surface, borderColor: color.danger },
        blocked && !busy && styles.buttonDisabled,
        focused && styles.focus,
      ]}>
      {busy ? <ActivityIndicator color={fg} /> : icon ? <Icon name={icon} tint={fg} /> : null}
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
      style={({ pressed, focused }: { pressed: boolean; focused?: boolean }) => [styles.iconButton, pressed && { backgroundColor: color.line }, focused && styles.focus]}>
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

export type ChipOption<T extends string> = { value: T; label: string; count?: number };

/** Single-choice filter row. Scrolls sideways when it does not fit, instead of shrinking. */
export function ChipRow<T extends string>({ options, value, onChange, label }: { options: ChipOption<T>[]; value: T; onChange: (value: T) => void; label: string }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} accessibilityRole="tablist" accessibilityLabel={label} contentContainerStyle={styles.chipRow}>
      {options.map((option) => (
        <Chip
          key={option.value}
          label={option.count === undefined ? option.label : `${option.label} ${option.count}`}
          selected={option.value === value}
          onPress={() => onChange(option.value)}
          role="tab"
        />
      ))}
    </ScrollView>
  );
}

export function Chip({ label, selected, onPress, role = 'button' }: { label: string; selected: boolean; onPress: () => void; role?: 'tab' | 'button' | 'checkbox' }) {
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={role === 'checkbox' ? { checked: selected } : { selected }}
      onPress={onPress}
      style={({ pressed, focused }: { pressed: boolean; focused?: boolean }) => [
        styles.chip,
        selected && { backgroundColor: color.primary },
        pressed && { opacity: 0.8 },
        focused && styles.focus,
      ]}>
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

export function SectionLabel({ children }: { children: string }) {
  return (
    <Text variant="utility" tone="muted" accessibilityRole="header">
      {children}
    </Text>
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
  /** Leaves room for the floating tab bar. */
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

export function EmptyState({ title, body, actionLabel, onAction, icon = 'calendar-blank-outline' }: { title: string; body?: string; actionLabel?: string; onAction?: () => void; icon?: IconName }) {
  return (
    <View style={styles.empty}>
      <Icon name={icon} size={32} tint={color.inkMuted} />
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
      <Icon name={permission ? 'lock-outline' : 'cloud-alert'} size={32} tint={color.danger} />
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
  safe: { flex: 1, backgroundColor: color.paper },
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
  contentTabbed: { paddingBottom: 124 },
  contentBleed: { paddingHorizontal: 0, paddingTop: 0 },
  footer: {
    paddingHorizontal: space[4],
    paddingTop: space[3],
    paddingBottom: space[3],
    gap: space[2],
    backgroundColor: color.paper,
  },
  button: {
    minHeight: tap.primary,
    paddingHorizontal: space[5],
    paddingVertical: space[3],
    borderRadius: radius.pill,
    borderWidth: border.strong,
    borderColor: 'transparent',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[2],
  },
  buttonCompact: { minHeight: tap.min, paddingHorizontal: space[4], paddingVertical: space[2] },
  buttonDisabled: { backgroundColor: color.sunken, borderColor: 'transparent' },
  focus: Platform.select({
    web: { outlineStyle: 'solid', outlineWidth: border.strong, outlineColor: color.focus, outlineOffset: 2 } as unknown as ViewStyle,
    default: {},
  })!,
  link: { minHeight: tap.min, flexDirection: 'row', alignItems: 'center', gap: space[2], alignSelf: 'flex-start', paddingRight: space[2] },
  iconButton: {
    width: tap.min,
    height: tap.min,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: color.sunken,
  },
  badgeDot: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 4,
    borderRadius: radius.pill,
    backgroundColor: color.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipRow: { gap: space[2], paddingRight: space[4] },
  chip: {
    minHeight: tap.min,
    paddingHorizontal: space[4],
    borderRadius: radius.pill,
    backgroundColor: color.sunken,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
  card: {
    backgroundColor: color.sunken,
    borderRadius: radius.md,
    padding: space[4],
    gap: space[3],
  },
  empty: {
    alignItems: 'center',
    gap: space[2],
    paddingVertical: space[8],
    paddingHorizontal: space[5],
    backgroundColor: color.sunken,
    borderRadius: radius.lg,
  },
  skeletonRow: {
    flexDirection: 'row',
    gap: space[3],
    alignItems: 'center',
    padding: space[4],
    backgroundColor: color.sunken,
    borderRadius: radius.md,
  },
  skeletonThumb: { width: 14, height: 14, borderRadius: 7, backgroundColor: color.line },
  skeletonLine: { height: 14, borderRadius: radius.sm, backgroundColor: color.line },
});

export type { TextStyle };
