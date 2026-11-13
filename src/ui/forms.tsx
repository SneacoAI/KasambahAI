import { type PropsWithChildren, type ReactNode, useId } from 'react';
import { Modal, Pressable, StyleSheet, Switch, TextInput, type TextInputProps, View } from 'react-native';

import { color, theme } from '@/theme';

import { Button, Text } from './core';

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
        style={[styles.input, multiline && styles.multiline, error ? { borderColor: color.danger } : null]}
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
        trackColor={{ true: color.primaryInk, false: color.line }}
        thumbColor={color.surface}
        // The row already announces the switch; do not announce it twice.
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />
    </Pressable>
  );
}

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
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.scrim}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" accessibilityRole="button" />
        <View style={styles.sheet} accessibilityViewIsModal>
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
  input: {
    ...type.body,
    minHeight: tap.primary,
    paddingHorizontal: space[4],
    paddingVertical: space[3],
    borderRadius: radius.md,
    borderWidth: border.strong,
    borderColor: color.line,
    backgroundColor: color.surface,
    color: color.ink,
  },
  multiline: { minHeight: 112, textAlignVertical: 'top' },
  toggle: {
    minHeight: tap.primary,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space[3],
    padding: space[4],
    borderRadius: radius.md,
    borderWidth: border.hairline,
    borderColor: color.line,
    backgroundColor: color.surface,
  },
  scrim: { flex: 1, backgroundColor: color.scrim, justifyContent: 'flex-end', alignItems: 'center' },
  sheet: {
    width: '100%',
    maxWidth: theme.maxContentWidth,
    backgroundColor: color.paper,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    padding: space[5],
    paddingBottom: space[8],
    gap: space[4],
  },
});
