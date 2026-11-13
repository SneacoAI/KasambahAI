import { Platform, type TextStyle } from 'react-native';

import { tokens } from './tokens';

/**
 * The app's theme. Every value comes from the generated tokens (docs/design-tokens.css).
 * Components read `theme`; no component hard-codes a colour, size, radius or font.
 */
export const fonts = {
  display: 'EncodeSansCondensed_800ExtraBold',
  utility: 'EncodeSansCondensed_600SemiBold',
  body: 'HankenGrotesk_400Regular',
  bodyMedium: 'HankenGrotesk_500Medium',
  bodyBold: 'HankenGrotesk_700Bold',
} as const;

export const color = {
  paper: tokens.colorPaper,
  surface: tokens.colorSurface,
  sunken: tokens.colorSunken,
  line: tokens.colorLine,
  ink: tokens.colorInk,
  inkMuted: tokens.colorInkMuted,
  primary: tokens.colorPrimary,
  primaryPressed: tokens.colorPrimaryPressed,
  primaryTint: tokens.colorPrimaryTint,
  onPrimary: tokens.colorOnPrimary,
  primaryInk: tokens.colorPrimaryInk,
  chores: tokens.colorChores,
  choresInk: tokens.colorChoresInk,
  expenses: tokens.colorExpenses,
  expensesInk: tokens.colorExpensesInk,
  pantry: tokens.colorPantry,
  pantryInk: tokens.colorPantryInk,
  kids: tokens.colorKids,
  kidsInk: tokens.colorKidsInk,
  success: tokens.colorSuccess,
  successTint: tokens.colorSuccessTint,
  waiting: tokens.colorWaiting,
  waitingTint: tokens.colorWaitingTint,
  danger: tokens.colorDanger,
  dangerTint: tokens.colorDangerTint,
  info: tokens.colorInfo,
  infoTint: tokens.colorInfoTint,
  focus: tokens.colorFocus,
  scrim: tokens.colorScrim,
} as const;

export const space = {
  1: tokens.space1,
  2: tokens.space2,
  3: tokens.space3,
  4: tokens.space4,
  5: tokens.space5,
  6: tokens.space6,
  8: tokens.space8,
  12: tokens.space12,
} as const;

export const radius = {
  sm: tokens.radiusSm,
  md: tokens.radiusMd,
  lg: tokens.radiusLg,
  pill: tokens.radiusPill,
} as const;

export const border = { hairline: tokens.borderHairline, strong: tokens.borderStrong } as const;
export const tap = { min: tokens.tapMin, primary: tokens.tapPrimary } as const;
export const motion = { press: tokens.motionPress, settle: tokens.motionSettle } as const;

const tabular: TextStyle = Platform.OS === 'web' ? ({ fontVariant: ['tabular-nums'] } as TextStyle) : { fontVariant: ['tabular-nums'] };

export type TextVariant = 'leaf' | 'figure' | 'heading' | 'title' | 'body' | 'bodyStrong' | 'small' | 'smallStrong' | 'utility';

export const type: Record<TextVariant, TextStyle> = {
  leaf: {
    fontFamily: fonts.display,
    fontSize: tokens.sizeLeaf,
    lineHeight: Math.round(tokens.sizeLeaf * tokens.leadingTight),
    letterSpacing: tokens.sizeLeaf * tokens.trackingDisplay,
    ...tabular,
  },
  figure: {
    fontFamily: fonts.display,
    fontSize: tokens.sizeFigure,
    lineHeight: Math.round(tokens.sizeFigure * 1.05),
    letterSpacing: tokens.sizeFigure * tokens.trackingDisplay,
    ...tabular,
  },
  heading: {
    fontFamily: fonts.display,
    fontSize: tokens.sizeHeading,
    lineHeight: Math.round(tokens.sizeHeading * tokens.leadingHeading),
  },
  title: { fontFamily: fonts.bodyBold, fontSize: tokens.sizeTitle, lineHeight: Math.round(tokens.sizeTitle * 1.25) },
  body: { fontFamily: fonts.body, fontSize: tokens.sizeBody, lineHeight: Math.round(tokens.sizeBody * tokens.leadingBody) },
  bodyStrong: {
    fontFamily: fonts.bodyBold,
    fontSize: tokens.sizeBody,
    lineHeight: Math.round(tokens.sizeBody * tokens.leadingBody),
  },
  small: { fontFamily: fonts.body, fontSize: tokens.sizeSmall, lineHeight: Math.round(tokens.sizeSmall * 1.4) },
  smallStrong: { fontFamily: fonts.bodyBold, fontSize: tokens.sizeSmall, lineHeight: Math.round(tokens.sizeSmall * 1.4) },
  utility: {
    fontFamily: fonts.utility,
    fontSize: tokens.sizeUtility,
    lineHeight: Math.round(tokens.sizeUtility * 1.3),
    letterSpacing: tokens.sizeUtility * tokens.trackingUtility,
    textTransform: 'uppercase',
  },
};

/** Content never stretches wider than a phone; on the web build it is centred. */
export const maxContentWidth = 520;

export const theme = { color, space, radius, border, tap, motion, type, fonts, maxContentWidth } as const;
