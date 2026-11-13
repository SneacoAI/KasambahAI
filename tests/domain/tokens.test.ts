import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import { tokens } from '@/theme/tokens';

import { parseTokens, render } from '../../scripts/sync-tokens.mjs';

function luminance(hex: string): number {
  const n = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(n.slice(i, i + 2), 16) / 255).map((c) =>
    c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe('design tokens', () => {
  it('the generated theme matches docs/design-tokens.css', () => {
    const css = readFileSync(resolve(__dirname, '../../docs/design-tokens.css'), 'utf8');
    const generated = readFileSync(resolve(__dirname, '../../src/theme/tokens.ts'), 'utf8').replace(/\r\n/g, '\n');
    expect(generated).toBe(render(parseTokens(css)));
  });

  // WCAG 2.2 AA: 4.5:1 for text. Checked with the real values, not by eye.
  it.each([
    ['ink on paper', tokens.colorInk, tokens.colorPaper],
    ['ink on surface', tokens.colorInk, tokens.colorSurface],
    ['ink on sunken', tokens.colorInk, tokens.colorSunken],
    ['muted ink on paper', tokens.colorInkMuted, tokens.colorPaper],
    ['muted ink on surface', tokens.colorInkMuted, tokens.colorSurface],
    ['muted ink on sunken', tokens.colorInkMuted, tokens.colorSunken],
    ['primary ink on paper', tokens.colorPrimaryInk, tokens.colorPaper],
    ['primary ink on sunken', tokens.colorPrimaryInk, tokens.colorSunken],
    ['primary ink on its tint', tokens.colorPrimaryInk, tokens.colorPrimaryTint],
    ['text on primary button', tokens.colorOnPrimary, tokens.colorPrimary],
    ['text on pressed primary', tokens.colorOnPrimary, tokens.colorPrimaryPressed],
    ['chores tile', tokens.colorChoresInk, tokens.colorChores],
    ['expenses tile', tokens.colorExpensesInk, tokens.colorExpenses],
    ['pantry tile', tokens.colorPantryInk, tokens.colorPantry],
    ['kids tile', tokens.colorKidsInk, tokens.colorKids],
    ['success badge', tokens.colorSuccess, tokens.colorSuccessTint],
    ['waiting badge', tokens.colorWaiting, tokens.colorWaitingTint],
    ['danger badge', tokens.colorDanger, tokens.colorDangerTint],
    ['danger text on surface', tokens.colorDanger, tokens.colorSurface],
    ['info badge', tokens.colorInfo, tokens.colorInfoTint],
  ])('%s passes 4.5:1', (_name, fg, bg) => {
    expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });

  // The focus ring is drawn outside the control with a gap, so it is always seen against
  // the page or a card, never directly against a primary fill.
  it('focus ring and control outlines pass 3:1 against the page', () => {
    expect(contrast(tokens.colorFocus, tokens.colorPaper)).toBeGreaterThanOrEqual(3);
    expect(contrast(tokens.colorFocus, tokens.colorSurface)).toBeGreaterThanOrEqual(3);
    expect(contrast(tokens.colorInkMuted, tokens.colorSurface)).toBeGreaterThanOrEqual(3);
  });

  // Non-text marks (progress bar, outlines, selected-tab line) need 3:1 against the page.
  it('thin primary marks use the deep ink, which passes 3:1 on white and on the track', () => {
    expect(contrast(tokens.colorPrimaryInk, tokens.colorPaper)).toBeGreaterThanOrEqual(3);
    expect(contrast(tokens.colorPrimaryInk, tokens.colorSunken)).toBeGreaterThanOrEqual(3);
  });

  it('keeps touch targets and reading text at or above the floor', () => {
    expect(tokens.tapMin).toBeGreaterThanOrEqual(48);
    expect(tokens.sizeBody).toBeGreaterThanOrEqual(16);
  });
});
