import { type PropsWithChildren, type ReactNode, useEffect, useId, useRef } from 'react';
import { Modal, Pressable, ScrollView, type ScrollViewInstance, StyleSheet, Switch, TextInput, type TextInputProps, useWindowDimensions, View } from 'react-native';

import { addDays, dateParts, formatDate, type LocalDate } from '@/domain/dates';
import { color, theme } from '@/theme';

import { Button, styles as coreStyles, Text, useReducedMotion } from './core';

const { space, radius, border, tap, type } = theme;

export type FieldProps = Omit<TextInputProps, 'style'> & {
  label: string;
  /** Short help under the label, e.g. the expected format. */
  hint?: string;
  /** Validation message. Says what to enter, not just that something is wrong. */
  error?: string | null;
  optional?: boolean;
};

/** A labelled input. The label is always visible; a placeholder never stands in for it. */
export function Field({ label, hint, error, optional, multiline, ...input }: FieldProps) {
  const id = useId();
  return (
    <View style={{ gap: space[1] }}>
      <Text variant="smallStrong" nativeID={`${id}-label`}>
        {label}
        {optional ? <Text variant="small" tone="muted">{'  optional'}</Text> : null}
      </Text>
      {hint ? (
        <Text variant="small" tone="muted">
          {hint}
        </Text>
      ) : null}
      <TextInput
        accessibilityLabel={label}
        accessibilityLabelledBy={`${id}-label`}
        aria-invalid={Boolean(error)}
        placeholderTextColor={color.inkMuted}
        multiline={multiline}
        {...input}
        style={[styles.input, multiline && styles.multiline, error ? styles.inputError : null]}
      />
      {error ? (
        <Text variant="small" tone="danger" accessibilityRole="alert" accessibilityLiveRegion="polite" style={{ fontFamily: theme.fonts.bodyMedium }}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

/** A setting with its consequence written out. The whole row toggles. */
export function ToggleRow({ label, description, value, onChange }: { label: string; description: string; value: boolean; onChange: (value: boolean) => void }) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={label}
      accessibilityHint={description}
      onPress={() => onChange(!value)}
      style={styles.toggle}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="bodyStrong">{label}</Text>
        <Text variant="small" tone="muted">
          {description}
        </Text>
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        // Both track colours stay visible on the tinted row in daylight (muted ink is about 6:1 on it).
        trackColor={{ true: color.primaryInk, false: color.inkMuted }}
        // iOS fills the off track from this, not from trackColor.false.
        ios_backgroundColor={color.inkMuted}
        thumbColor={color.surface}
        // The row already announces the switch; do not announce it twice.
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />
    </Pressable>
  );
}

/**
 * One choice in a short single-choice list, drawn as a bordered card with a radio ring.
 * The whole card is the target; the chosen card takes the deep teal edge and the pale tint.
 */
export function OptionCard({ label, selected, onPress, leading }: { label: string; selected: boolean; onPress: () => void; leading?: ReactNode }) {
  const reduced = useReducedMotion();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed, focused }: { pressed: boolean; focused?: boolean }) => [
        styles.option,
        selected && styles.optionOn,
        pressed && (reduced ? { backgroundColor: color.sunken } : { transform: [{ scale: 0.98 }] }),
        focused && coreStyles.focus,
      ]}>
      {leading}
      <Text variant="bodyStrong" style={{ flex: 1 }}>
        {label}
      </Text>
      <View style={[styles.radio, selected && styles.radioOn]}>{selected ? <View style={styles.radioDot} /> : null}</View>
    </Pressable>
  );
}

/**
 * Choose one day from the next two weeks: a row of equal date tiles, weekday over the day
 * number over the month, with one even gap between them. The row runs to the screen edges and
 * scrolls sideways, so a tile cut off at the edge shows there is more. The first and last tiles
 * keep the page margin, and a tile reached by keyboard, or already chosen, scrolls fully into
 * view. Every tile is the same width, wider as the system text grows, and names its whole date aloud.
 */
export function DateTiles({ days, value, onChange, today, label }: { days: LocalDate[]; value: LocalDate | null; onChange: (date: LocalDate) => void; today: LocalDate; label: string }) {
  const { fontScale } = useWindowDimensions();
  // Text in a tile grows with the system size up to twice; the tiles grow with it, all together.
  const width = Math.round(TILE_WIDTH * Math.min(2, Math.max(1, fontScale)));
  const scroller = useRef<ScrollViewInstance>(null);
  const view = useRef({ x: 0, width: 0 });
  const reveal = (d: LocalDate | null) => {
    const index = d ? days.indexOf(d) : -1;
    if (index < 0 || view.current.width === 0) return;
    const left = space[5] + index * (width + space[2]);
    const { x, width: shown } = view.current;
    let next: number | null = null;
    if (left - space[5] < x) next = Math.max(0, left - space[5]);
    else if (left + width + space[5] > x + shown) next = left + width + space[5] - shown;
    if (next === null) return;
    scroller.current?.scrollTo({ x: next, animated: false });
    view.current.x = next;
  };
  useEffect(() => {
    reveal(value);
    // Only when the chosen day changes; reveal reads the latest layout through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <ScrollView
      ref={scroller}
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      onLayout={(e) => {
        view.current.width = e.nativeEvent.layout.width;
        reveal(value);
      }}
      onScroll={(e) => {
        view.current.x = e.nativeEvent.contentOffset.x;
      }}
      scrollEventThrottle={32}
      style={styles.tilesScroller}
      contentContainerStyle={styles.tiles}>
      {days.map((d) => {
        const p = dateParts(d);
        const near = d === today ? 'Today' : d === addDays(today, 1) ? 'Tmrw' : p.weekdayShort;
        const spoken = d === today ? `Today, ${formatDate(d)}` : d === addDays(today, 1) ? `Tomorrow, ${formatDate(d)}` : formatDate(d);
        const selected = value === d;
        const ink = selected ? color.onPrimary : color.ink;
        return (
          <Pressable
            key={d}
            accessibilityRole="radio"
            accessibilityLabel={spoken}
            accessibilityState={{ checked: selected }}
            onPress={() => onChange(d)}
            onFocus={() => reveal(d)}
            style={({ pressed, focused }: { pressed: boolean; focused?: boolean }) => [styles.tile, { width }, selected && styles.tileOn, pressed && !selected && { backgroundColor: color.sunken }, focused && coreStyles.focus]}>
            <Text variant="utility" numberOfLines={1} style={{ color: selected ? color.onPrimary : color.inkMuted }}>
              {near}
            </Text>
            <Text variant="title" accessibilityRole="none" style={{ color: ink }}>
              {p.day}
            </Text>
            <Text variant="utility" numberOfLines={1} style={{ color: ink }}>
              {p.monthShort}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const TILE_WIDTH = 56;

export function FormSection({ title, children }: PropsWithChildren<{ title: string }>) {
  return (
    <View style={{ gap: space[3] }}>
      <Text variant="utility" tone="muted" accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

/**
 * Bottom sheet for a decision that needs a sentence of explanation or a reason:
 * skipping a chore, asking for a redo, turning off someone's access.
 */
export function Sheet({ visible, title, onClose, children, footer }: PropsWithChildren<{ visible: boolean; title: string; onClose: () => void; footer?: ReactNode }>) {
  const reduced = useReducedMotion();
  return (
    <Modal visible={visible} transparent animationType={reduced ? 'none' : 'fade'} onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.scrim}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" accessibilityRole="button" />
        <View style={styles.sheet} accessibilityViewIsModal>
          <View style={styles.grip} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
          <Text variant="heading">{title}</Text>
          {children}
          <View style={{ gap: space[2] }}>
            {footer}
            <Button label="Cancel" variant="quiet" onPress={onClose} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  // The row runs under the page margin to the screen edges; the content puts the margin back,
  // and keeps room above and below each tile for its focus outline, which the scroller would clip.
  tilesScroller: { flexGrow: 0, marginHorizontal: -space[5], marginVertical: -space[1] },
  // Both sides set explicitly: on the web build a shorthand loses to a single side.
  tiles: { gap: space[2], paddingVertical: space[1], paddingLeft: space[5], paddingRight: space[5] },
  tile: { minHeight: 72, paddingHorizontal: space[1], paddingVertical: space[2], borderRadius: radius.sm, backgroundColor: color.surface, borderWidth: border.hairline, borderColor: color.line, alignItems: 'center', justifyContent: 'center' },
  tileOn: { backgroundColor: color.primary, borderColor: color.primary },
  input: {
    ...type.body,
    minHeight: tap.primary,
    paddingHorizontal: space[4],
    paddingVertical: space[3],
    borderRadius: radius.md,
    // A white field with the control edge (4.8:1 on white), so it reads as a field in daylight.
    borderWidth: border.hairline,
    borderColor: color.controlEdge,
    backgroundColor: color.surface,
    color: color.ink,
  },
  // The error edge is thicker; padding shrinks by the same amount so the text does not move.
  inputError: { borderWidth: border.strong, borderColor: color.danger, paddingHorizontal: space[4] - (border.strong - border.hairline), paddingVertical: space[3] - (border.strong - border.hairline) },
  multiline: { minHeight: 112, textAlignVertical: 'top' },
  option: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    paddingVertical: space[3],
    paddingHorizontal: space[4],
    borderRadius: radius.md,
    borderWidth: border.hairline,
    borderColor: color.controlEdge,
    backgroundColor: color.surface,
  },
  // The chosen card's edge thickens to deep teal on the pale tint; padding absorbs the extra width so nothing shifts.
  optionOn: {
    borderWidth: border.strong,
    borderColor: color.primaryInk,
    backgroundColor: color.primaryTint,
    paddingVertical: space[3] - (border.strong - border.hairline),
    paddingHorizontal: space[4] - (border.strong - border.hairline),
  },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: border.strong, borderColor: color.inkMuted, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: color.primaryInk },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: color.primaryInk },
  toggle: {
    minHeight: tap.primary,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    padding: space[4],
    borderRadius: radius.md,
    backgroundColor: color.surface,
    borderWidth: border.hairline,
    borderColor: color.line,
  },
  scrim: { flex: 1, backgroundColor: color.scrim, justifyContent: 'flex-end', alignItems: 'center' },
  sheet: {
    width: '100%',
    maxWidth: theme.maxContentWidth,
    backgroundColor: color.paper,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    padding: space[5],
    paddingTop: space[3],
    paddingBottom: space[8],
    gap: space[4],
  },
  grip: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: color.line },
});
