import type { ComponentType } from 'react';
import { View } from 'react-native';

import type { PantryCategory } from '@/domain/quantity';

// The app's chosen pack (John, 30 Nov 2026): Neon's "Tahanan Cutout" alternate. Sol's pack in
// ./household-illustrations.generated stays in the tree as the untouched baseline; both export the
// same IDs and viewBoxes, so switching packs is this one import.
import * as Pack from './household-illustrations.neon-compare';

/*
  Katuwang Daylight illustrations by purpose (ADR-027). Screens name the job ("welcome", "pantry",
  "allClear"); this file picks the drawing from the chosen original pack, Neon's Tahanan Cutout in
  src/ui/household-illustrations.neon-compare.tsx (sources in assets/household-ui-neon-compare/,
  IDs A01–A29). A01, the Welcome scene, is Neon's people-free Sunlit Doorway & Entryway Nook.
  The pack prefixes every gradient and clip-path id per instance (React useId), so the same
  drawing can be mounted more than once on a web page, including in hidden tabs.
  Every drawing is decoration beside words that already say the same thing, so all of them are
  hidden from screen readers and never take touches.

  Not used on purpose: the editorial portrait avatars A11–A16. People in the app are real household
  members; a drawn face picked by hash would invent a likeness, so people keep a tinted monogram.
  Never place art on Kids Medicine, chore photo-proof capture, receipt review or confirmation sheets.
*/

export type ArtSlot =
  | 'welcome'
  | 'storyChores'
  | 'storyMoneyPantry'
  | 'storyKidsHelper'
  | 'house'
  | 'chores'
  | 'expenses'
  | 'pantry'
  | 'kids'
  | 'helpers'
  | 'allClear'
  | 'emptyReceipts'
  | 'joined'
  | 'offline';

type Drawing = ComponentType<{ size?: number }>;

const SLOT: Record<ArtSlot, { draw: Drawing }> = {
  welcome: { draw: Pack.A01 },
  storyChores: { draw: Pack.A02 },
  storyMoneyPantry: { draw: Pack.A03 },
  storyKidsHelper: { draw: Pack.A04 },
  house: { draw: Pack.A05 },
  chores: { draw: Pack.A06 },
  expenses: { draw: Pack.A07 },
  pantry: { draw: Pack.A08 },
  kids: { draw: Pack.A09 },
  helpers: { draw: Pack.A10 },
  allClear: { draw: Pack.A26 },
  emptyReceipts: { draw: Pack.A27 },
  joined: { draw: Pack.A28 },
  offline: { draw: Pack.A29 },
};

/** One illustration at a width; its height follows the drawing. Decorative only. */
export function Art({ slot, width }: { slot: ArtSlot; width: number }) {
  const { draw: Draw } = SLOT[slot];
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Draw size={width} />
    </View>
  );
}

/*
  Pantry category marks (A17–A25). The pack drew nine shelf groups from the research list; the app's
  own categories differ slightly, so snacks share the canned-and-dry mark and drinks share "other".
  Laundry (A22) and baby/kids (A24) have no matching category yet and stay unused.
*/
const CATEGORY_MARK: Record<PantryCategory, Drawing> = {
  rice_grains: Pack.A17,
  condiments: Pack.A18,
  fresh: Pack.A19,
  canned: Pack.A20,
  snacks: Pack.A20,
  cleaning: Pack.A21,
  toiletries: Pack.A23,
  drinks: Pack.A25,
  other: Pack.A25,
};

export function CategoryMark({ category, size = 28 }: { category: PantryCategory; size?: number }) {
  const Draw = CATEGORY_MARK[category];
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Draw size={size} />
    </View>
  );
}
