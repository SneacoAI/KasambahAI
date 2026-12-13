import { router } from 'expo-router';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';

import { Gate } from '@/features/gate';
import { isLocalStack, LOCAL_MAILPIT_URL } from '@/lib/supabase';
import { color, theme } from '@/theme';
import { Art, type ArtSlot } from '@/ui/art';
import { BrandLockup } from '@/ui/brand';
import { Banner, Button, Icon, Screen, Text } from '@/ui/core';
import { Reveal } from '@/ui/motion';

const { space, radius, border } = theme;

/** What the app does, in three short cards. They scroll sideways; nothing plays by itself. */
const STORY: { art: ArtSlot; tint: string; ink: string; title: string; body: string }[] = [
  { art: 'storyChores', tint: color.chores, ink: color.choresInk, title: 'Daily chores, with a photo', body: 'Who does what, by when. No more asking twice.' },
  { art: 'storyMoneyPantry', tint: color.expenses, ink: color.expensesInk, title: 'Receipts and pantry stock', body: 'Pay back what was bought. See what runs low.' },
  { art: 'storyKidsHelper', tint: color.kids, ink: color.kidsInk, title: 'Kids’ days, privately shared', body: 'Each helper sees only their own work and notes.' },
];

/**
 * First run (Katuwang Daylight, ADR-027). The household scene and the promise fill the top; three
 * story cards say what the app holds; the two ways in stay pinned in thumb reach the whole time,
 * so a helper standing beside the owner can scan at once. No video, no autoplay, no gate.
 */
export default function Welcome() {
  const { width, height, fontScale } = useWindowDimensions();
  const stage = Math.min(width, theme.maxContentWidth) - space[5] * 2;
  // The doorway scene (A01, 320×210) fills the column up to 400 wide, but never takes more than
  // about 28% of the screen's height, so on a short phone the headline and the first story card
  // still sit above the pinned buttons. It steps aside at large text, where the words need the room.
  const scene = Math.round(Math.min(stage, 400, (height * 0.28 * 320) / 210));
  // A story card is most of the column wide, so the next one peeks in; on a very narrow or zoomed
  // layout it takes the whole column, and its drawing steps aside once the words would be squeezed.
  const card = Math.min(272, Math.max(Math.min(stage, 180), Math.round(stage * 0.82)));
  const storyArt = fontScale < 1.35 && card >= 210;
  return (
    <Gate allow={['signedOut']}>
      <Screen
        footer={
          <>
            <Button label="Scan a household QR code" icon="qrcode-scan" onPress={() => router.push('/join')} accessibilityHint="For helpers joining a household" />
            <Button label="Sign in or start a household" variant="secondary" onPress={() => router.push('/sign-in')} accessibilityHint="For owners, with a code sent by email" />
          </>
        }>
        <View style={{ paddingTop: space[3], gap: space[4] }}>
          {/* The Katuwang Seal is never animated (ADR-026), so it sits outside every Reveal. */}
          <BrandLockup height={28} />
          {fontScale < 1.35 ? (
            <Reveal index={1} style={{ alignItems: 'center' }}>
              <Art slot="welcome" width={scene} />
            </Reveal>
          ) : null}
          <Reveal index={2} style={{ gap: space[2] }}>
            <View accessible accessibilityRole="header">
              <Text variant="display" accessibilityRole="none">
                Magandang araw.
              </Text>
              <Text variant="display" tone="primary" accessibilityRole="none">
                One clear place for the house.
              </Text>
            </View>
            <Text variant="body" tone="muted">
              Owners and helpers, working as katuwang: chores, receipts, pantry and the kids’ day in one app.
            </Text>
          </Reveal>
          <Reveal index={3}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              snapToInterval={card + space[2]}
              decelerationRate="fast"
              accessibilityLabel="What KasambahAI does"
              style={{ marginHorizontal: -space[5], flexGrow: 0 }}
              contentContainerStyle={{ gap: space[2], paddingHorizontal: space[5] }}>
              {STORY.map((s) => (
                <View key={s.title} accessible accessibilityLabel={`${s.title}. ${s.body}`} style={[styles.story, { width: card, backgroundColor: s.tint }]}>
                  {storyArt ? <Art slot={s.art} width={64} /> : null}
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text variant="bodyStrong" accessibilityRole="none" style={{ color: s.ink }}>
                      {s.title}
                    </Text>
                    <Text variant="small" style={{ color: s.ink }}>
                      {s.body}
                    </Text>
                  </View>
                </View>
              ))}
            </ScrollView>
          </Reveal>
          <View style={styles.tip}>
            <Icon name="qrcode-scan" tint={color.primaryInk} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="smallStrong">Joining as a helper?</Text>
              <Text variant="small" tone="muted">
                Ask the owner to show their QR code, then open it with your phone camera. No email or password needed. Kung may QR code na ang may-ari, i-scan ito.
              </Text>
            </View>
          </View>
          {isLocalStack ? (
            <Banner tone="info" message={`Local test stack. No real email is sent: sign-in emails land in the test inbox at ${LOCAL_MAILPIT_URL}.`} />
          ) : null}
        </View>
      </Screen>
    </Gate>
  );
}

const styles = StyleSheet.create({
  story: { flexDirection: 'row', alignItems: 'center', gap: space[3], minHeight: 96, padding: space[3], paddingRight: space[4], borderRadius: radius.lg },
  tip: { flexDirection: 'row', gap: space[3], alignItems: 'flex-start', padding: space[4], borderRadius: radius.md, backgroundColor: color.surface, borderWidth: border.hairline, borderColor: color.line },
});
