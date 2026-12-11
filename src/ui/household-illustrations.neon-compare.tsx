// Neon alternate illustration pack ("Tahanan Cutout").
// Isolated comparison build — source SVGs live in assets/household-ui-neon-compare/.
import { useId, type ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Line, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

/** Per-instance SVG id prefix safe for both Expo Web DOM url(#...) and react-native-svg. */
function useSvgIdPrefix(): string {
  return `k-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
}

/** Width in layout points. Height follows the source viewBox without cropping. */
export type HouseholdIllustrationProps = Readonly<{ size?: number }>;

type IllustrationFrameProps = {
  size: number;
  viewBoxWidth: number;
  viewBoxHeight: number;
  children: ReactNode;
};

/** Decorative beside existing text. Keep the meaningful label on the surrounding UI. */
function IllustrationFrame({ size, viewBoxWidth, viewBoxHeight, children }: IllustrationFrameProps) {
  const height = (size * viewBoxHeight) / viewBoxWidth;
  return (
    <View
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      pointerEvents="none"
      style={{ width: size, height }}
    >
      <Svg width={size} height={height} viewBox={`0 0 ${viewBoxWidth} ${viewBoxHeight}`} fill="none">
        {children}
      </Svg>
    </View>
  );
}

/** a01-welcome-home-scene. Welcome hero. Sunlit Filipino arched doorway & entryway nook with bayong, calamansi, folded linens and warm morning glow (no people/hands). */
export function A01({ size = 320 }: HouseholdIllustrationProps = {}) {
  const uid = useSvgIdPrefix();
  return (
    <IllustrationFrame size={size} viewBoxWidth={320} viewBoxHeight={210}>
      <Defs>
        <LinearGradient id={`${uid}-n-a01-wall`} x1={36} y1={14} x2={286} y2={190} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#FFF5E2" />
          <Stop offset="56%" stopColor="#F2EFE4" />
          <Stop offset="100%" stopColor="#CBEAF0" />
        </LinearGradient>
        <LinearGradient id={`${uid}-n-a01-sun`} x1={230} y1={22} x2={286} y2={78} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#FFF8E8" />
          <Stop offset="52%" stopColor="#FDE4A8" />
          <Stop offset="100%" stopColor="#F5B742" />
        </LinearGradient>
        <LinearGradient id={`${uid}-n-a01-glow`} x1={150} y1={44} x2={176} y2={164} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#FFFBF2" />
          <Stop offset="58%" stopColor="#FDE8B4" />
          <Stop offset="100%" stopColor="#F5C056" />
        </LinearGradient>
        <LinearGradient id={`${uid}-n-a01-beam`} x1={126} y1={160} x2={188} y2={196} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#FDE4A8" stopOpacity={0.78} />
          <Stop offset="100%" stopColor="#FFF6E6" stopOpacity={0.0} />
        </LinearGradient>
        <LinearGradient id={`${uid}-n-a01-roof`} x1={72} y1={22} x2={248} y2={66} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#EE9B74" />
          <Stop offset="48%" stopColor="#D96B43" />
          <Stop offset="100%" stopColor="#B24C28" />
        </LinearGradient>
        <LinearGradient id={`${uid}-n-a01-door`} x1={168} y1={54} x2={208} y2={162} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#118394" />
          <Stop offset="100%" stopColor="#062F3A" />
        </LinearGradient>
        <LinearGradient id={`${uid}-n-a01-bag`} x1={56} y1={138} x2={112} y2={184} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#F5B742" />
          <Stop offset="100%" stopColor="#D96B43" />
        </LinearGradient>
        <LinearGradient id={`${uid}-n-a01-bench`} x1={204} y1={146} x2={292} y2={178} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#E4845B" />
          <Stop offset="100%" stopColor="#C85B35" />
        </LinearGradient>
      </Defs>
      <Ellipse cx={160} cy={196} rx={136} ry={7} fill="#062F3A" opacity={0.13} />
      <Path d="M24 176V96C24 46 64 14 114 14h92c50 0 90 32 90 82v80c0 9-7 16-16 16H40c-9 0-16-7-16-16Z" fill={`url(#${uid}-n-a01-wall)`} />
      <Circle cx={254} cy={52} r={30} fill="#FDE4A8" opacity={0.42} />
      <Circle cx={254} cy={52} r={20} fill={`url(#${uid}-n-a01-sun)`} />
      <Path d="M24 156h272v20c0 9-7 16-16 16H40c-9 0-16-7-16-16Z" fill="#D4EFF3" />
      <Path d="M24 156h272" stroke="#9CE4EC" strokeWidth={1.3} />
      <Path d="M74 156l-14 36M122 156l-6 36M198 156l6 36M246 156l14 36" stroke="#0B6B7A" strokeWidth={0.9} opacity={0.14} />
      <Path d="M84 62L160 28L236 62v94H84Z" fill="#FFF8EC" opacity={0.72} />
      <Path d="M84 62L160 29L236 62v8L160 36L84 70Z" fill="#062F3A" opacity={0.11} />
      <Path d="M74 56L154 20.5c3.8-1.7 8.2-1.7 12 0L246 56c2.2 1 3 3.4 1.8 5.4-1 1.6-3 2.2-4.8 1.4L160 26 77 62.8c-1.8.8-3.8.2-4.8-1.4-1.2-2-.4-4.4 1.8-5.4Z" fill="#4CC9D6" opacity={0.88} />
      <Path d="M72 60L154 23.5c3.8-1.7 8.2-1.7 12 0L248 60c2.5 1.1 3.3 4 1.8 6.2-1.2 1.8-3.4 2.4-5.4 1.5L160 32.5 75.6 67.7c-2 .9-4.2.3-5.4-1.5-1.5-2.2-.7-5.1 1.8-6.2Z" fill={`url(#${uid}-n-a01-roof)`} />
      <Path d="M82 57.5L158 25.5" stroke="#FDE4A8" strokeWidth={1.5} strokeLinecap="round" opacity={0.72} />
      <G>
        <Path d="M107 162V92a53 53 0 0 1 106 0v70Z" fill="#C85B35" />
        <Path d="M111 162V92a49 49 0 0 1 98 0v70Z" fill="#EE9B74" opacity={0.35} />
        <Path d="M114 162V93a46 46 0 0 1 92 0v69Z" fill={`url(#${uid}-n-a01-glow)`} />
        <G transform="translate(122 76)">
          <Rect x={0} y={0} width={38} height={38} rx={3.5} fill="#D96B43" opacity={0.55} />
          <Rect x={2.5} y={2.5} width={33} height={33} rx={2} fill="#FFF8EC" />
          <Rect x={4} y={4} width={14} height={14} rx={1} fill="#FFFFFF" />
          <Rect x={20} y={4} width={14} height={14} rx={1} fill="#D8F3F6" />
          <Rect x={4} y={20} width={14} height={14} rx={1} fill="#FDE4A8" opacity={0.8} />
          <Rect x={20} y={20} width={14} height={14} rx={1} fill="#FFFFFF" />
          <Path d="M19 2.5v33M2.5 19h33" stroke="#C85B35" strokeWidth={1} opacity={0.4} />
        </G>
        <Rect x={120} y={138} width={44} height={4.5} rx={2} fill="#D96B43" opacity={0.65} />
        <Rect x={124} y={142.5} width={4} height={19.5} rx={1.5} fill="#B24C28" opacity={0.45} />
        <Path d="M132 138v-8a5 5 0 0 1 10 0v8Z" fill="#4CC9D6" opacity={0.85} />
        <Path d="M137 126c-3-4-2-7 1-9M138 126c3-3 6-4 8-3" stroke="#4FA353" strokeWidth={1.3} strokeLinecap="round" />
        <Line x1={158} y1={48} x2={158} y2={65} stroke="#062F3A" strokeWidth={1.3} opacity={0.55} />
        <Path d="M148 72c0-5 4.5-8 10-8s10 3 10 8Z" fill="#4CC9D6" />
        <Ellipse cx={158} cy={72} rx={10} ry={2.2} fill="#FFF8EC" />
        <Path d="M170 55l36 16v91h-36Z" fill={`url(#${uid}-n-a01-door)`} />
        <Rect x={177} y={74} width={22} height={29} rx={3.2} fill="#0B6B7A" opacity={0.58} />
        <Rect x={177} y={110} width={22} height={37} rx={3.2} fill="#0B6B7A" opacity={0.58} />
        <Path d="M170 55v107" stroke="#4CC9D6" strokeWidth={1.4} opacity={0.45} />
        <Circle cx={175.2} cy={112} r={2.3} fill="#F5B742" />
        <Rect x={102} y={159} width={116} height={7} rx={3.5} fill="#FFF8EC" />
        <Path d="M114 166h92l24 26H90Z" fill={`url(#${uid}-n-a01-beam)`} />
        <Path d="M126 172h68l6 13H120Z" fill="#4CC9D6" opacity={0.82} />
        <Path d="M132 176.5h56M129 181h62" stroke="#FFF6E6" strokeWidth={1.2} strokeLinecap="round" opacity={0.72} />
      </G>
      <G transform="translate(26 76)">
        <Path d="M27 58C13 48 6 33 10 18C21 21 30 34 31 55Z" fill="#2E7434" />
        <Path d="M31 55C29 34 36 18 49 11C52 27 45 43 34 56Z" fill="#4FA353" />
        <Path d="M34 58C42 45 53 38 63 39C58 51 47 58 35 61Z" fill="#4FA353" />
        <Path d="M25 57C13 51 4 49 0 54C8 60 17 62 27 60Z" fill="#6BBF6B" />
        <Path d="M31 54C33 40 37 28 44 19" stroke="#9CD89B" strokeWidth={1.25} strokeLinecap="round" />
        <Path d="M27 55C21 43 16 33 13 24" stroke="#6BBF6B" strokeWidth={1.05} strokeLinecap="round" />
        <Circle cx={20} cy={39} r={4.1} fill="#F5B742" />
        <Circle cx={19} cy={37.8} r={1.2} fill="#FFF6E6" opacity={0.78} />
        <Circle cx={44} cy={44} r={3.7} fill="#F5B742" />
        <Circle cx={43.2} cy={43} r={1.1} fill="#FFF6E6" opacity={0.75} />
        <Path d="M14 59h33l-4.6 28.5c-.6 3-3 5-6 5H24.6c-3 0-5.4-2-6-5Z" fill="#D96B43" />
        <Path d="M30.5 59h16.5l-4.6 28.5c-.6 3-3 5-6 5h-5.9Z" fill="#B24C28" opacity={0.28} />
        <Rect x={10} y={55} width={41} height={7} rx={3.5} fill="#EE9B74" />
        <Rect x={12} y={55} width={37} height={2} rx={1} fill="#FFF6E6" opacity={0.45} />
      </G>
      <G transform="translate(56 125)">
        <Ellipse cx={29} cy={54} rx={24} ry={3.5} fill="#062F3A" opacity={0.14} />
        <Path d="M21 22C13 16 9 9 12 1C20 3 25 11 25 22Z" fill="#2E7434" />
        <Path d="M27 21C26 10 31 3 40 1C41 11 37 18 29 22Z" fill="#4FA353" />
        <Rect x={40} y={7} width={6.5} height={15} rx={2} fill="#0B6B7A" />
        <Rect x={41.5} y={4.5} width={3.5} height={3} rx={1} fill="#D96B43" />
        <Circle cx={35} cy={18} r={4.4} fill="#D96B43" />
        <Circle cx={33.8} cy={16.8} r={1.2} fill="#FFF6E6" opacity={0.75} />
        <Path d="M14 21v-6a7.5 7.5 0 0 1 15 0v6M29 21v-6a7.5 7.5 0 0 1 15 0v6" stroke="#B24C28" strokeWidth={2.6} strokeLinecap="round" />
        <Path d="M4 20h49l-5.5 26a6.5 6.5 0 0 1-6.4 5.2H15.9a6.5 6.5 0 0 1-6.4-5.2Z" fill={`url(#${uid}-n-a01-bag)`} />
        <Path d="M8 36.5h41l-1.5 9.5a6.5 6.5 0 0 1-6.4 5.2H15.9a6.5 6.5 0 0 1-6.4-5.2Z" fill="#B24C28" opacity={0.32} />
        <Path d="M10 27h37M11.5 34.5h34M13.5 42h30" stroke="#FFF6E6" strokeWidth={1.15} opacity={0.48} />
        <Path d="M16 21l4 28M28.5 21l2 29M41 21l-4 28" stroke="#633402" strokeWidth={1.1} opacity={0.3} />
        <Rect x={3} y={18} width={51} height={5.5} rx={2.75} fill="#FFF8EC" />
        <Rect x={5} y={18} width={47} height={1.6} rx={0.8} fill="#FFFFFF" opacity={0.8} />
      </G>
      <G transform="translate(202 119)">
        <Ellipse cx={43} cy={64} rx={38} ry={3.5} fill="#062F3A" opacity={0.14} />
        <Rect x={10} y={21} width={44} height={11} rx={5.2} fill="#0B6B7A" />
        <Path d="M16 26.5h32" stroke="#4CC9D6" strokeWidth={1.2} strokeLinecap="round" opacity={0.45} />
        <Rect x={12} y={11.5} width={40} height={10.8} rx={5} fill="#FFF3DC" />
        <Path d="M18 16.8h28" stroke="#4CC9D6" strokeWidth={1.35} strokeLinecap="round" />
        <Rect x={15} y={3} width={34} height={9.5} rx={4.5} fill="#4CC9D6" />
        <Path d="M20 6h24" stroke="#D8F3F6" strokeWidth={1.3} strokeLinecap="round" opacity={0.75} />
        <G transform="translate(59 13)">
          <Rect x={-1} y={16.5} width={18} height={2.4} rx={1.2} fill="#FFF3DC" />
          <Path d="M14 5h4a3.5 3.5 0 0 1 0 7h-4" stroke="#0B6B7A" strokeWidth={2.2} strokeLinecap="round" />
          <Path d="M1 3h14v9.5a5 5 0 0 1-5 5H6a5 5 0 0 1-5-5Z" fill="#F5B742" />
          <Path d="M4.5 6.5v6.5" stroke="#FFF6E6" strokeWidth={1.5} strokeLinecap="round" opacity={0.55} />
          <Ellipse cx={8} cy={3} rx={7} ry={1.8} fill="#FFF8EC" />
          <Ellipse cx={8} cy={3.2} rx={5} ry={1} fill="#B24C28" opacity={0.7} />
          <Path d="M6 -2.2c-1.2-2.2 1-3.8 0-6M10.5 -2.8c-1-1.8.8-3.2.1-5" stroke="#0B6B7A" strokeWidth={1.05} strokeLinecap="round" opacity={0.48} />
        </G>
        <Rect x={2} y={31} width={83} height={9.2} rx={4} fill={`url(#${uid}-n-a01-bench)`} />
        <Path d="M6 33h75" stroke="#FDE4A8" strokeWidth={1.45} strokeLinecap="round" opacity={0.68} />
        <Rect x={10} y={40} width={7.2} height={23} rx={3} fill="#B24C28" />
        <Rect x={69.8} y={40} width={7.2} height={23} rx={3} fill="#B24C28" />
        <Rect x={14} y={50.5} width={59} height={4.5} rx={2} fill="#062F3A" opacity={0.28} />
      </G>
      <Path d="M214 78l1.6 4.2 4.2 1.6-4.2 1.6-1.6 4.2-1.6-4.2-4.2-1.6 4.2-1.6Z" fill="#F5B742" />
      <Path d="M74 88l1.1 2.8 2.8 1.1-2.8 1.1-1.1 2.8-1.1-2.8-2.8-1.1 2.8-1.1Z" fill="#FFFFFF" opacity={0.9} />
    </IllustrationFrame>
  );
}

/** a02-welcome-story-chores. Welcome story 1. Sculpted checklist card paired with a phone showing a sunlit room proof thumbnail. */
export function A02({ size = 88 }: HouseholdIllustrationProps = {}) {
  const uid = useSvgIdPrefix();
  return (
    <IllustrationFrame size={size} viewBoxWidth={88} viewBoxHeight={88}>
      <Defs>
        <LinearGradient id={`${uid}-n-a02-halo`} x1={12} y1={14} x2={72} y2={76} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#D8F3F6" />
          <Stop offset="100%" stopColor="#9CE4EC" />
        </LinearGradient>
        <LinearGradient id={`${uid}-n-a02-board`} x1={14} y1={14} x2={54} y2={74} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#118394" />
          <Stop offset="100%" stopColor="#062F3A" />
        </LinearGradient>
        <LinearGradient id={`${uid}-n-a02-phone`} x1={48} y1={34} x2={76} y2={76} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#8C6DD7" />
          <Stop offset="100%" stopColor="#5A3EA6" />
        </LinearGradient>
      </Defs>
      <Circle cx={42} cy={45} r={32} fill={`url(#${uid}-n-a02-halo)`} />
      <Ellipse cx={44} cy={76} rx={28} ry={4.5} fill="#062F3A" opacity={0.12} />
      <G transform="translate(15 13) rotate(-8 20 30)">
        <Rect x={0} y={5} width={40} height={56} rx={7} fill={`url(#${uid}-n-a02-board)`} />
        <Rect x={4} y={9} width={32} height={48} rx={4} fill="#FFF6E6" />
        <Rect x={4} y={9} width={32} height={48} rx={4} fill="#FFFFFF" opacity={0.55} />
        <Rect x={11} y={1} width={18} height={10} rx={4.5} fill="#F5B742" />
        <Rect x={14} y={3} width={12} height={3} rx={1.5} fill="#FFF6E6" opacity={0.7} />
        <Circle cx={11.5} cy={23} r={3.6} fill="#4CC9D6" />
        <Path d="M9.8 23l1.3 1.3 2.4-2.6" stroke="#062F3A" strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round" />
        <Rect x={18} y={21.5} width={13} height={2.8} rx={1.4} fill="#0B6B7A" opacity={0.8} />
        <Circle cx={11.5} cy={34.5} r={3.6} fill="#4CC9D6" />
        <Path d="M9.8 34.5l1.3 1.3 2.4-2.6" stroke="#062F3A" strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round" />
        <Rect x={18} y={33} width={11} height={2.8} rx={1.4} fill="#0B6B7A" opacity={0.65} />
        <Circle cx={11.5} cy={46} r={3.6} fill="#FDE4A8" />
        <Circle cx={11.5} cy={46} r={1.5} fill="#CC861C" />
        <Rect x={18} y={44.5} width={12} height={2.8} rx={1.4} fill="#64748B" opacity={0.55} />
      </G>
      <G transform="translate(47 34) rotate(9 14 20)">
        <Rect x={-1} y={2} width={28} height={41} rx={6} fill="#062F3A" opacity={0.14} />
        <Rect x={0} y={0} width={28} height={41} rx={6} fill={`url(#${uid}-n-a02-phone)`} />
        <Rect x={3} y={4.5} width={22} height={29} rx={3} fill="#FFFFFF" />
        <Rect x={5} y={6.5} width={18} height={19} rx={2} fill="#D8F3F6" />
        <Circle cx={17.5} cy={11.5} r={2.6} fill="#F5B742" />
        <Path d="M5 23.5c3-4 6-6 9-6s5 2 9 6v2H5Z" fill="#4CC9D6" />
        <Path d="M11 25.5c2.5-3.5 5-5 7.5-5 1.8 0 3.2 1 4.5 2.5v2.5H11Z" fill="#0B6B7A" opacity={0.72} />
        <Rect x={6} y={28.2} width={11} height={2.6} rx={1.3} fill="#4FA353" />
        <Circle cx={20.5} cy={29.5} r={1.6} fill="#4CC9D6" />
        <Rect x={10} y={36.2} width={8} height={1.8} rx={0.9} fill="#E0D6FA" opacity={0.8} />
      </G>
      <Path d="M67 15l1.6 4.4 4.4 1.6-4.4 1.6-1.6 4.4-1.6-4.4-4.4-1.6 4.4-1.6Z" fill="#F5B742" />
    </IllustrationFrame>
  );
}

/** a03-welcome-story-money-pantry. Welcome story 2. Crisp peso receipt paired with a sculpted woven bayong brimming with greens. */
export function A03({ size = 88 }: HouseholdIllustrationProps = {}) {
  const uid = useSvgIdPrefix();
  return (
    <IllustrationFrame size={size} viewBoxWidth={88} viewBoxHeight={88}>
      <Defs>
        <LinearGradient id={`${uid}-n-a03-halo`} x1={16} y1={12} x2={76} y2={74} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#FFF6E6" />
          <Stop offset="100%" stopColor="#FDE4A8" />
        </LinearGradient>
        <LinearGradient id={`${uid}-n-a03-bag`} x1={30} y1={44} x2={76} y2={76} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#F5B742" />
          <Stop offset="100%" stopColor="#D96B43" />
        </LinearGradient>
      </Defs>
      <Circle cx={46} cy={44} r={32} fill={`url(#${uid}-n-a03-halo)`} />
      <Ellipse cx={45} cy={76} rx={28} ry={4.5} fill="#062F3A" opacity={0.12} />
      <G transform="translate(12 12) rotate(-10 19 25)">
        <Path d="M2 3h35a2 2 0 0 1 2 2v44l-4.5-3-4.5 3-4.5-3-4.5 3-4.5-3-4.5 3-4.5-3-4.5 3V5a2 2 0 0 1 2-2Z" fill="#062F3A" opacity={0.10} transform="translate(2 2)" />
        <Path d="M2 3h35a2 2 0 0 1 2 2v44l-4.5-3-4.5 3-4.5-3-4.5 3-4.5-3-4.5 3-4.5-3-4.5 3V5a2 2 0 0 1 2-2Z" fill="#FFFFFF" />
        <Path d="M2 3h35a2 2 0 0 1 2 2v9H0V5a2 2 0 0 1 2-2Z" fill="#D8F3F6" />
        <Circle cx={13} cy={24} r={7} fill="#0B6B7A" />
        <Path d="M11 28.5V19.5h3.2a2.6 2.6 0 0 1 0 5.2H11M9.5 21.5h6.5M9.5 23.6h6.5" stroke="#FFFFFF" strokeWidth={1.35} strokeLinecap="round" strokeLinejoin="round" />
        <Rect x={23} y={20} width={11} height={2.4} rx={1.2} fill="#0B6B7A" opacity={0.7} />
        <Rect x={23} y={25} width={8} height={2.4} rx={1.2} fill="#4CC9D6" />
        <Rect x={8} y={35} width={16} height={2.2} rx={1.1} fill="#64748B" opacity={0.45} />
        <Rect x={27} y={35} width={7} height={2.2} rx={1.1} fill="#0B6B7A" opacity={0.7} />
      </G>
      <G transform="translate(46 22)">
        <Path d="M14 28C5 23 1 16 3 8C11 9 16 15 16 27Z" fill="#2E7434" />
        <Path d="M16 27C14 14 19 5 28 2C30 12 26 22 18 28Z" fill="#4FA353" />
        <Path d="M18 29C23 20 30 16 36 17C33 25 27 29 19 30Z" fill="#6BBF6B" />
        <Path d="M16 28C17 19 20 12 25 7" stroke="#CFEBC4" strokeWidth={1.1} strokeLinecap="round" />
        <Circle cx={8} cy={21} r={4} fill="#D96B43" />
        <Circle cx={7} cy={19.8} r={1.2} fill="#FFF6E6" opacity={0.7} />
      </G>
      <G transform="translate(30 40)">
        <Path d="M11 10V5a7 7 0 0 1 14 0v5M25 10V5a7 7 0 0 1 14 0v5" stroke="#B24C28" strokeWidth={2.6} strokeLinecap="round" />
        <Path d="M2 10h44l-5 21a6 6 0 0 1-5.8 4.6H12.8A6 6 0 0 1 7 31Z" fill={`url(#${uid}-n-a03-bag)`} />
        <Path d="M5.5 24h37l-1.5 7a6 6 0 0 1-5.8 4.6H12.8A6 6 0 0 1 7 31Z" fill="#B24C28" opacity={0.34} />
        <Path d="M8 16h32M9 22h30M11 28h26" stroke="#FFF6E6" strokeWidth={1.1} opacity={0.45} />
        <Path d="M13 12l4 21M24 12l2 22M35 12l-4 21" stroke="#633402" strokeWidth={1.15} opacity={0.32} />
        <Rect x={1} y={8} width={46} height={5} rx={2.5} fill="#FFF6E6" />
        <Rect x={3} y={8} width={42} height={1.6} rx={0.8} fill="#FFFFFF" opacity={0.8} />
      </G>
    </IllustrationFrame>
  );
}

/** a04-welcome-story-kids-helper. Welcome story 3. Weekly schedule card paired with a private helper shield pass. */
export function A04({ size = 88 }: HouseholdIllustrationProps = {}) {
  const uid = useSvgIdPrefix();
  return (
    <IllustrationFrame size={size} viewBoxWidth={88} viewBoxHeight={88}>
      <Defs>
        <LinearGradient id={`${uid}-n-a04-halo`} x1={14} y1={14} x2={74} y2={74} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#CFE3FC" />
          <Stop offset="100%" stopColor="#E0D6FA" />
        </LinearGradient>
        <LinearGradient id={`${uid}-n-a04-pass`} x1={48} y1={36} x2={76} y2={76} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#0B6B7A" />
          <Stop offset="100%" stopColor="#062F3A" />
        </LinearGradient>
      </Defs>
      <Path d="M14 66V38a28 28 0 0 1 28-28h6a26 26 0 0 1 26 26v30a8 8 0 0 1-8 8H22a8 8 0 0 1-8-8Z" fill={`url(#${uid}-n-a04-halo)`} />
      <Ellipse cx={44} cy={76} rx={28} ry={4.5} fill="#062F3A" opacity={0.12} />
      <G transform="translate(11 16) rotate(-7 24 26)">
        <Rect x={2} y={6} width={48} height={46} rx={7} fill="#062F3A" opacity={0.10} transform="translate(2 2)" />
        <Rect x={0} y={5} width={48} height={46} rx={7} fill="#FFFFFF" />
        <Path d="M0 12a7 7 0 0 1 7-7h34a7 7 0 0 1 7 7v6H0Z" fill="#5CA4E8" />
        <Rect x={11} y={1} width={4.5} height={9.5} rx={2.2} fill="#0B6B7A" />
        <Rect x={32.5} y={1} width={4.5} height={9.5} rx={2.2} fill="#0B6B7A" />
        <Rect x={6} y={23} width={16} height={6.5} rx={3} fill="#CFF1F4" />
        <Rect x={25} y={23} width={17} height={6.5} rx={3} fill="#FDE4A8" />
        <Rect x={6} y={32.5} width={22} height={6.5} rx={3} fill="#E0D6FA" />
        <Rect x={31} y={32.5} width={11} height={6.5} rx={3} fill="#CFEBC4" />
        <Rect x={6} y={42} width={14} height={4} rx={2} fill="#DCE5EC" />
      </G>
      <G transform="translate(48 34) rotate(8 14 20)">
        <Rect x={-1} y={2} width={29} height={40} rx={7} fill="#062F3A" opacity={0.16} />
        <Rect x={0} y={0} width={29} height={40} rx={7} fill={`url(#${uid}-n-a04-pass)`} />
        <Rect x={3.5} y={4} width={22} height={29} rx={4} fill="#FFFFFF" />
        <Path d="M14.5 9l8 3.2v6.6c0 5-3.4 8.6-8 10.2-4.6-1.6-8-5.2-8-10.2v-6.6Z" fill="#4CC9D6" />
        <Path d="M14.5 9l8 3.2v6.6c0 5-3.4 8.6-8 10.2Z" fill="#0B6B7A" opacity={0.24} />
        <Path d="M11.3 18.6l2.3 2.3 4.3-4.6" stroke="#062F3A" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
        <Rect x={10.5} y={35.6} width={8} height={1.8} rx={0.9} fill="#4CC9D6" opacity={0.8} />
      </G>
    </IllustrationFrame>
  );
}

/** a05-hero-sunlit-house. Owner Home and Helper Tasks hero. Sculpted tropical Filipino home engineered for Deep Teal #0B6B7A and white. */
export function A05({ size = 108 }: HouseholdIllustrationProps = {}) {
  const uid = useSvgIdPrefix();
  return (
    <IllustrationFrame size={size} viewBoxWidth={108} viewBoxHeight={84}>
      <Defs>
        <LinearGradient id={`${uid}-n-a05-sun`} x1={66} y1={6} x2={98} y2={38} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#FFF6E6" />
          <Stop offset="45%" stopColor="#FDE4A8" />
          <Stop offset="100%" stopColor="#F5B742" />
        </LinearGradient>
        <LinearGradient id={`${uid}-n-a05-roof`} x1={16} y1={14} x2={86} y2={42} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#EE9B74" />
          <Stop offset="50%" stopColor="#D96B43" />
          <Stop offset="100%" stopColor="#B24C28" />
        </LinearGradient>
        <LinearGradient id={`${uid}-n-a05-wall`} x1={22} y1={36} x2={82} y2={74} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#FFF7E8" />
          <Stop offset="100%" stopColor="#F1DFBF" />
        </LinearGradient>
      </Defs>
      <Circle cx={78} cy={25} r={18} fill="#FDE4A8" opacity={0.26} />
      <Circle cx={78} cy={25} r={13} fill={`url(#${uid}-n-a05-sun)`} />
      <Ellipse cx={54} cy={74} rx={44} ry={5.5} fill="#062F3A" opacity={0.22} />
      <Rect x={12} y={70} width={84} height={5.5} rx={2.75} fill="#4CC9D6" />
      <Rect x={16} y={70} width={76} height={2} rx={1} fill="#D8F3F6" opacity={0.7} />
      <Circle cx={19} cy={56} r={10} fill="#4FA353" />
      <Circle cx={15} cy={63} r={8} fill="#2E7434" />
      <Circle cx={24} cy={64} r={7} fill="#6BBF6B" />
      <Circle cx={90} cy={60} r={9.5} fill="#4FA353" />
      <Circle cx={94} cy={65} r={6.5} fill="#2E7434" />
      <Circle cx={84} cy={65} r={6.5} fill="#9CD89B" />
      <Path d="M24 38L52 19L80 38V71H24Z" fill={`url(#${uid}-n-a05-wall)`} />
      <Path d="M62 31L80 38V71H62Z" fill="#E8D8BC" opacity={0.55} />
      <Path d="M24 38L52 21L80 38V44L52 26L24 44Z" fill="#062F3A" opacity={0.16} />
      <Path d="M16 40.5L50 15.5c1.2-.9 2.8-.9 4 0L88 40.5c1.5 1.1 1.6 3.2.3 4.5-1.1 1.1-2.8 1.2-4.1.3L52 22.5 19.8 45.3c-1.3.9-3 .8-4.1-.3-1.3-1.3-1.2-3.4.3-4.5Z" fill={`url(#${uid}-n-a05-roof)`} />
      <Path d="M20 39.5L51 17.5" stroke="#FDE4A8" strokeWidth={1.6} strokeLinecap="round" opacity={0.7} />
      <Path d="M35 33l7 5M54 25l8 6M66 34l8 5" stroke="#FFF6E6" strokeWidth={1} strokeLinecap="round" opacity={0.35} />
      <Path d="M44 71V54a8 8 0 0 1 16 0v17Z" fill="#062F3A" />
      <Path d="M46.5 71V55a5.5 5.5 0 0 1 11 0v16Z" fill="#0B6B7A" />
      <Path d="M48.5 71V55.5a3.5 3.5 0 0 1 4-3.4V71Z" fill="#4CC9D6" opacity={0.35} />
      <Circle cx={55.2} cy={61.5} r={1.2} fill="#F5B742" />
      <Rect x={28} y={47} width={12} height={14} rx={2.5} fill="#0B6B7A" />
      <Rect x={29.6} y={48.6} width={8.8} height={10.8} rx={1.4} fill="#FDE4A8" />
      <Path d="M29.6 52h8.8M29.6 55.2h8.8M29.6 58h8.8" stroke="#0B6B7A" strokeWidth={0.95} opacity={0.65} />
      <Path d="M26.5 46.5h15l-1.2 2.8h-12.6Z" fill="#D96B43" />
      <Rect x={64} y={47} width={12} height={14} rx={2.5} fill="#0B6B7A" />
      <Rect x={65.6} y={48.6} width={8.8} height={10.8} rx={1.4} fill="#FDE4A8" />
      <Path d="M65.6 52h8.8M65.6 55.2h8.8M65.6 58h8.8" stroke="#0B6B7A" strokeWidth={0.95} opacity={0.65} />
      <Path d="M62.5 46.5h15l-1.2 2.8h-12.6Z" fill="#D96B43" />
      <Rect x={42} y={69} width={20} height={3} rx={1.5} fill="#FFF6E6" />
      <Circle cx={38} cy={66.5} r={3} fill="#4FA353" />
      <Rect x={35.8} y={67.5} width={4.4} height={3.8} rx={1} fill="#D96B43" />
    </IllustrationFrame>
  );
}

/** a06-module-chores-scene. Owner Home Chores tile / Chores header. Plush folded linens beside a sculpted spray bottle and daylight glints. */
export function A06({ size = 80 }: HouseholdIllustrationProps = {}) {
  const uid = useSvgIdPrefix();
  return (
    <IllustrationFrame size={size} viewBoxWidth={80} viewBoxHeight={80}>
      <Defs>
        <LinearGradient id={`${uid}-n-a06-bottle`} x1={46} y1={24} x2={70} y2={66} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#4CC9D6" />
          <Stop offset="100%" stopColor="#0B6B7A" />
        </LinearGradient>
        <LinearGradient id={`${uid}-n-a06-towel1`} x1={10} y1={52} x2={54} y2={66} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#0B6B7A" />
          <Stop offset="100%" stopColor="#062F3A" />
        </LinearGradient>
        <LinearGradient id={`${uid}-n-a06-towel3`} x1={14} y1={28} x2={48} y2={42} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#FDE4A8" />
          <Stop offset="100%" stopColor="#F5B742" />
        </LinearGradient>
      </Defs>
      <Ellipse cx={40} cy={67} rx={30} ry={5} fill="#062F3A" opacity={0.14} />
      <Rect x={10} y={52} width={44} height={14} rx={6.5} fill={`url(#${uid}-n-a06-towel1)`} />
      <Path d="M16 59h32" stroke="#4CC9D6" strokeWidth={1.3} strokeLinecap="round" opacity={0.45} />
      <Rect x={12} y={40} width={41} height={14} rx={6.5} fill="#FFF3DC" />
      <Path d="M12 47h41v1a6 6 0 0 1-6 6H18a6 6 0 0 1-6-6Z" fill="#D8EEF2" />
      <Path d="M18 46.5h29" stroke="#0B6B7A" strokeWidth={1.35} strokeLinecap="round" opacity={0.5} />
      <Rect x={15} y={29} width={35} height={13} rx={6} fill={`url(#${uid}-n-a06-towel3)`} />
      <Path d="M21 32.5h23" stroke="#FFF6E6" strokeWidth={1.5} strokeLinecap="round" opacity={0.75} />
      <G transform="translate(46 14)">
        <Path d="M8 6h14a3 3 0 0 1 3 3v3H8a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2Z" fill="#062F3A" />
        <Path d="M21 12l4 4.5-2.2 1.8-4.2-4.8Z" fill="#D96B43" />
        <Rect x={10} y={12} width={8} height={6} rx={1.5} fill="#FFF6E6" />
        <Path d="M8 18h12l4.5 9c1 2 1.5 4.2 1.5 6.5V46a6 6 0 0 1-6 6H8a6 6 0 0 1-6-6V33.5c0-2.3.5-4.5 1.5-6.5Z" fill={`url(#${uid}-n-a06-bottle)`} />
        <Rect x={6} y={30} width={16} height={13} rx={3} fill="#FFF6E6" />
        <Rect x={9} y={34} width={10} height={2.2} rx={1.1} fill="#0B6B7A" opacity={0.75} />
        <Rect x={9} y={38} width={7} height={2} rx={1} fill="#4CC9D6" />
        <Path d="M5.5 28v16" stroke="#FFFFFF" strokeWidth={1.8} strokeLinecap="round" opacity={0.45} />
      </G>
      <Path d="M32 13l1.5 4.2 4.2 1.5-4.2 1.5-1.5 4.2-1.5-4.2-4.2-1.5 4.2-1.5Z" fill="#F5B742" />
      <Path d="M20 20l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1Z" fill="#FFFFFF" />
    </IllustrationFrame>
  );
}

/** a07-module-expenses-scene. Owner Home Expenses tile / Expenses header. Crisp itemized receipt rising behind a sculpted terracotta & teal peso pouch. */
export function A07({ size = 80 }: HouseholdIllustrationProps = {}) {
  const uid = useSvgIdPrefix();
  return (
    <IllustrationFrame size={size} viewBoxWidth={80} viewBoxHeight={80}>
      <Defs>
        <LinearGradient id={`${uid}-n-a07-pouch`} x1={20} y1={36} x2={68} y2={68} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#E4845B" />
          <Stop offset="100%" stopColor="#C85B35" />
        </LinearGradient>
        <LinearGradient id={`${uid}-n-a07-flap`} x1={22} y1={34} x2={66} y2={48} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#0E7C8D" />
          <Stop offset="100%" stopColor="#062F3A" />
        </LinearGradient>
      </Defs>
      <Ellipse cx={42} cy={69} rx={28} ry={4.8} fill="#633402" opacity={0.16} />
      <G transform="translate(15 9) rotate(-11 19 24)">
        <Path d="M2 2h34a2 2 0 0 1 2 2v41H0V4a2 2 0 0 1 2-2Z" fill="#062F3A" opacity={0.12} transform="translate(2.5 2.5)" />
        <Path d="M2 2h34a2 2 0 0 1 2 2v41H0V4a2 2 0 0 1 2-2Z" fill="#FFF8EC" stroke="#E4D2B4" strokeWidth={0.9} />
        <Path d="M0 4l4.75-3 4.75 3 4.75-3 4.75 3 4.75-3 4.75 3 4.75-3L38 4" fill="#FFF8EC" />
        <Rect x={6} y={10} width={16} height={2.8} rx={1.4} fill="#0B6B7A" />
        <Rect x={26} y={10} width={6} height={2.8} rx={1.4} fill="#4CC9D6" />
        <Rect x={6} y={17} width={13} height={2.4} rx={1.2} fill="#64748B" opacity={0.55} />
        <Rect x={24} y={17} width={8} height={2.4} rx={1.2} fill="#0B6B7A" opacity={0.75} />
        <Rect x={6} y={23.5} width={18} height={2.4} rx={1.2} fill="#64748B" opacity={0.45} />
      </G>
      <G transform="translate(22 33)">
        <Rect x={0} y={6} width={46} height={29} rx={9} fill={`url(#${uid}-n-a07-pouch)`} />
        <Path d="M8 31h30" stroke="#FFF6E6" strokeWidth={1.1} strokeDasharray="2.5 2.5" strokeLinecap="round" opacity={0.45} />
        <Path d="M0 11a8 8 0 0 1 8-8h30a8 8 0 0 1 8 8v3c0 3.5-2.8 6-6.2 6H6.2C2.8 20 0 17.5 0 14Z" fill={`url(#${uid}-n-a07-flap)`} />
        <Circle cx={46.5} cy={9} r={3.4} fill="#F5B742" />
        <Circle cx={46.5} cy={9} r={1.4} fill="#633402" />
        <Circle cx={23} cy={20} r={9} fill="#FFF6E6" />
        <Circle cx={23} cy={20} r={7.4} fill="#F5B742" />
        <Path d="M21 24.4V15.6h3.2a2.5 2.5 0 0 1 0 5H21M19.5 17.6h6.4M19.5 19.6h6.4" stroke="#062F3A" strokeWidth={1.45} strokeLinecap="round" strokeLinejoin="round" />
      </G>
    </IllustrationFrame>
  );
}

/** a08-module-pantry-scene. Owner Home Pantry tile / Pantry header. Sculpted woven bayong basket with leafy produce, farm eggs and soy bottle. */
export function A08({ size = 80 }: HouseholdIllustrationProps = {}) {
  const uid = useSvgIdPrefix();
  return (
    <IllustrationFrame size={size} viewBoxWidth={80} viewBoxHeight={80}>
      <Defs>
        <LinearGradient id={`${uid}-n-a08-bag`} x1={14} y1={36} x2={66} y2={68} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#F5B742" />
          <Stop offset="100%" stopColor="#D96B43" />
        </LinearGradient>
        <LinearGradient id={`${uid}-n-a08-bottle`} x1={48} y1={12} x2={64} y2={40} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#118394" />
          <Stop offset="100%" stopColor="#062F3A" />
        </LinearGradient>
      </Defs>
      <Ellipse cx={40} cy={68} rx={28} ry={4.8} fill="#1B4D1A" opacity={0.16} />
      <Path d="M28 38C17 31 12 22 15 12C24 14 31 22 31 36Z" fill="#2E7434" />
      <Path d="M32 37C29 22 34 12 44 9C46 21 41 31 34 38Z" fill="#4FA353" />
      <Path d="M22 37C14 33 9 32 7 36C13 40 18 41 24 40Z" fill="#6BBF6B" />
      <Path d="M33 35C35 25 37 18 41 13" stroke="#CFEBC4" strokeWidth={1.2} strokeLinecap="round" />
      <G transform="translate(47 13)">
        <Rect x={4} y={0} width={7} height={5} rx={1.8} fill="#D96B43" />
        <Path d="M4.5 5h6l2.5 7v17H2V12Z" fill={`url(#${uid}-n-a08-bottle)`} />
        <Rect x={4} y={15} width={7} height={7} rx={1.5} fill="#FFF6E6" />
        <Rect x={5.5} y={17.5} width={4} height={2} rx={1} fill="#4CC9D6" />
      </G>
      <Ellipse cx={38} cy={34} rx={5.5} ry={7} fill="#FFF6E6" />
      <Ellipse cx={46} cy={35} rx={5} ry={6.4} fill="#FDE4A8" />
      <Circle cx={24} cy={34} r={5.4} fill="#D96B43" />
      <Circle cx={22.5} cy={32.2} r={1.5} fill="#FFF6E6" opacity={0.7} />
      <G transform="translate(12 34)">
        <Path d="M12 6V1a8 8 0 0 1 16 0v5M28 6V1a8 8 0 0 1 16 0v5" stroke="#B24C28" strokeWidth={2.8} strokeLinecap="round" />
        <Path d="M2 5h52l-6 23a7 7 0 0 1-6.8 5.2H14.8A7 7 0 0 1 8 28Z" fill={`url(#${uid}-n-a08-bag)`} />
        <Path d="M6.2 21h43.6L48 28a7 7 0 0 1-6.8 5.2H14.8A7 7 0 0 1 8 28Z" fill="#B24C28" opacity={0.34} />
        <Path d="M8 12h40M9.5 18.5h37M11.5 25h33" stroke="#FFF6E6" strokeWidth={1.1} opacity={0.48} />
        <Path d="M14 7l5 24M28 7l2 25M42 7l-5 24" stroke="#633402" strokeWidth={1.15} opacity={0.32} />
        <Rect x={1} y={3} width={54} height={5.5} rx={2.75} fill="#FFF6E6" />
        <Rect x={3} y={3} width={50} height={1.8} rx={0.9} fill="#FFFFFF" opacity={0.8} />
      </G>
    </IllustrationFrame>
  );
}

/** a09-module-kids-scene. Owner Home Kids tile / child profile header. Stacked schoolbooks and Filipino baunan lunchbox (never Medicine). */
export function A09({ size = 80 }: HouseholdIllustrationProps = {}) {
  const uid = useSvgIdPrefix();
  return (
    <IllustrationFrame size={size} viewBoxWidth={80} viewBoxHeight={80}>
      <Defs>
        <LinearGradient id={`${uid}-n-a09-book1`} x1={12} y1={14} x2={48} y2={62} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#118394" />
          <Stop offset="100%" stopColor="#062F3A" />
        </LinearGradient>
        <LinearGradient id={`${uid}-n-a09-box`} x1={34} y1={40} x2={68} y2={66} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#4CC9D6" />
          <Stop offset="100%" stopColor="#0B6B7A" />
        </LinearGradient>
      </Defs>
      <Ellipse cx={40} cy={68} rx={29} ry={4.8} fill="#153D70" opacity={0.16} />
      <G transform="translate(15 11) rotate(-9 16 24)">
        <Rect x={0} y={2} width={32} height={44} rx={5} fill={`url(#${uid}-n-a09-book1)`} />
        <Rect x={26} y={4} width={4} height={40} rx={1.5} fill="#FFF6E6" />
        <Rect x={0} y={2} width={6.5} height={44} rx={3} fill="#062F3A" opacity={0.45} />
        <Rect x={10} y={10} width={13} height={8} rx={2} fill="#FFF6E6" />
        <Rect x={12} y={13} width={9} height={2} rx={1} fill="#0B6B7A" opacity={0.7} />
        <Path d="M18 0h5v9l-2.5-2-2.5 2Z" fill="#F5B742" />
      </G>
      <G transform="translate(10 51)">
        <Rect x={0} y={0} width={42} height={14} rx={4.5} fill="#8C6DD7" />
        <Rect x={3} y={3} width={36} height={4} rx={1.8} fill="#FFFFFF" />
        <Rect x={0} y={7} width={42} height={7} rx={3.5} fill="#5A3EA6" opacity={0.45} />
      </G>
      <G transform="translate(35 33)">
        <Path d="M10 9V5a7 7 0 0 1 14 0v4" stroke="#062F3A" strokeWidth={2.6} strokeLinecap="round" />
        <Rect x={2} y={20} width={30} height={13} rx={4.5} fill={`url(#${uid}-n-a09-box)`} />
        <Rect x={2} y={10} width={30} height={12} rx={4.5} fill="#FFF6E6" />
        <Rect x={0} y={7} width={34} height={6.5} rx={3.2} fill="#F5B742" />
        <Rect x={3} y={7} width={28} height={2} rx={1} fill="#FFF6E6" opacity={0.75} />
        <Rect x={0} y={13} width={4} height={13} rx={2} fill="#D96B43" />
        <Rect x={30} y={13} width={4} height={13} rx={2} fill="#D96B43" />
      </G>
    </IllustrationFrame>
  );
}

/** a10-module-helpers-scene. Owner Home Helpers tile. Sunlit arched doorway with two equal adult silhouettes and a household access pass. */
export function A10({ size = 80 }: HouseholdIllustrationProps = {}) {
  const uid = useSvgIdPrefix();
  return (
    <IllustrationFrame size={size} viewBoxWidth={80} viewBoxHeight={80}>
      <Defs>
        <LinearGradient id={`${uid}-n-a10-door`} x1={20} y1={12} x2={58} y2={66} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#FFF6E6" />
          <Stop offset="100%" stopColor="#FDE4A8" />
        </LinearGradient>
        <LinearGradient id={`${uid}-n-a10-p1`} x1={14} y1={30} x2={40} y2={64} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#118394" />
          <Stop offset="100%" stopColor="#062F3A" />
        </LinearGradient>
        <LinearGradient id={`${uid}-n-a10-p2`} x1={36} y1={28} x2={60} y2={64} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#8C6DD7" />
          <Stop offset="100%" stopColor="#5A3EA6" />
        </LinearGradient>
      </Defs>
      <Ellipse cx={40} cy={68} rx={29} ry={4.6} fill="#3B2273" opacity={0.16} />
      <Path d="M13 65V32a25 25 0 0 1 50 0v33Z" fill="#D96B43" />
      <Path d="M17.5 65V33a20.5 20.5 0 0 1 41 0v32Z" fill={`url(#${uid}-n-a10-door)`} />
      <Path d="M49 16l9.5 5v44H49Z" fill="#B24C28" opacity={0.55} />
      <Circle cx={51.6} cy={43} r={1.4} fill="#FFF6E6" />
      <Circle cx={46} cy={37} r={6.8} fill="#D59A72" />
      <Path d="M40 35.5c1-4.8 4.8-6.6 8.5-5.2 2.8 1 4.5 3.8 4.1 7-2.8-2.2-8-2.8-12.6-1.8Z" fill="#101A2E" />
      <Path d="M35 65v-8c0-6.2 4.8-11 11-11s11 4.8 11 11v8Z" fill={`url(#${uid}-n-a10-p2)`} />
      <Circle cx={28} cy={37} r={7} fill="#E8B892" />
      <Path d="M21 36c.8-5.2 5.2-7.5 9.8-6.1 3.2 1 4.6 4 4.2 7.1-3.2-2.2-9-2.8-14-1Z" fill="#101A2E" />
      <Path d="M16 65v-8.5c0-6.5 5.4-11.5 12-11.5s12 5 12 11.5V65Z" fill={`url(#${uid}-n-a10-p1)`} />
      <Path d="M23.5 45.8c2.4 2.4 6.2 2.4 8.6 0" stroke="#FFF6E6" strokeWidth={1.5} strokeLinecap="round" />
      <G transform="translate(46 47) rotate(-6 12 9)">
        <Rect x={1} y={1.5} width={24} height={17} rx={3.8} fill="#3B2273" opacity={0.16} />
        <Rect x={0} y={0} width={24} height={17} rx={3.8} fill="#FFFFFF" stroke="#E0D6FA" strokeWidth={0.8} />
        <Rect x={0} y={0} width={24} height={5} rx={2.5} fill="#4CC9D6" />
        <Circle cx={6.5} cy={11} r={2.6} fill="#F5B742" />
        <Rect x={11.5} y={9} width={9} height={1.8} rx={0.9} fill="#0B6B7A" />
        <Rect x={11.5} y={12.2} width={6.5} height={1.6} rx={0.8} fill="#64748B" opacity={0.6} />
      </G>
    </IllustrationFrame>
  );
}

/** a11-avatar-editorial-01. Editorial adult portrait variant 01 (clipped circular medallion, legible at 48pt and 24pt). */
export function A11({ size = 48 }: HouseholdIllustrationProps = {}) {
  const uid = useSvgIdPrefix();
  return (
    <IllustrationFrame size={size} viewBoxWidth={64} viewBoxHeight={64}>
      <Defs>
        <LinearGradient id={`${uid}-n-a11-bg`} x1={8} y1={6} x2={56} y2={58} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#D8F3F6" />
          <Stop offset="100%" stopColor="#7ADCE4" />
        </LinearGradient>
        <ClipPath id={`${uid}-n-a11-clip`}>
          <Circle cx={32} cy={32} r={28} />
        </ClipPath>
      </Defs>
      <Circle cx={32} cy={32} r={28} fill={`url(#${uid}-n-a11-bg)`} />
      <G clipPath={`url(#${uid}-n-a11-clip)`}>
        <Circle cx={19} cy={31} r={6.5} fill="#101A2E" />
        <Path d="M10 62c2-11 10-17 22-17s20 6 22 17Z" fill="#0B6B7A" />
        <Path d="M23 45c3.5 4.5 14.5 4.5 18 0l-2 5c-4.5 3-9.5 3-14 0Z" fill="#FFF6E6" opacity={0.9} />
        <Rect x={27.5} y={36} width={9} height={11} rx={4} fill="#D59A72" />
        <Path d="M27.5 38c2.8 3.2 6.4 3.4 9 1.6V36h-9Z" fill="#B26F4C" opacity={0.45} />
        <Circle cx={32} cy={24} r={14} fill="#101A2E" />
        <Path d="M20.5 26c0-7.5 5-12.5 11.5-12.5S43.5 18.5 43.5 26c0 8.5-4.8 14.5-11.5 14.5S20.5 34.5 20.5 26Z" fill="#E4B08A" />
        <Circle cx={20.5} cy={28} r={2.6} fill="#D59A72" />
        <Circle cx={43.5} cy={28} r={2.6} fill="#D59A72" />
        <Circle cx={20.2} cy={30.6} r={1.2} fill="#FFF6E6" />
        <Circle cx={43.8} cy={30.6} r={1.2} fill="#FFF6E6" />
        <Path d="M19 25c.5-9.5 6.5-14 14-14 6.5 0 11.5 4.5 12 13-3.5-4-8.5-6.5-15-6.5-4.5 0-8 2.8-11 7.5Z" fill="#101A2E" />
        <Path d="M24 15.5c4.5-2.5 10-2.5 14.5 0" stroke="#4CC9D6" strokeWidth={1.2} strokeLinecap="round" opacity={0.45} />
        <Ellipse cx={25.5} cy={30.5} rx={2.6} ry={1.5} fill="#D96B43" opacity={0.24} />
        <Ellipse cx={38.5} cy={30.5} rx={2.6} ry={1.5} fill="#D96B43" opacity={0.24} />
        <Path d="M24.8 23.2c1.6-.9 3.4-.9 4.8 0M34.4 23.2c1.4-.9 3.2-.9 4.8 0" stroke="#101A2E" strokeWidth={1.15} strokeLinecap="round" />
        <Circle cx={27.2} cy={26.6} r={1.4} fill="#101A2E" />
        <Circle cx={36.8} cy={26.6} r={1.4} fill="#101A2E" />
        <Path d="M32 27.5v3" stroke="#B26F4C" strokeWidth={1} strokeLinecap="round" />
        <Path d="M28.6 34c2 1.8 4.8 1.8 6.8 0" stroke="#8C4930" strokeWidth={1.25} strokeLinecap="round" />
      </G>
      <Circle cx={32} cy={32} r={27.3} stroke="#FFFFFF" strokeWidth={1.2} opacity={0.5} />
    </IllustrationFrame>
  );
}

/** a12-avatar-editorial-02. Editorial adult portrait variant 02 (clipped circular medallion, legible at 48pt and 24pt). */
export function A12({ size = 48 }: HouseholdIllustrationProps = {}) {
  const uid = useSvgIdPrefix();
  return (
    <IllustrationFrame size={size} viewBoxWidth={64} viewBoxHeight={64}>
      <Defs>
        <LinearGradient id={`${uid}-n-a12-bg`} x1={8} y1={6} x2={56} y2={58} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#EDE7FC" />
          <Stop offset="100%" stopColor="#C4B3F4" />
        </LinearGradient>
        <ClipPath id={`${uid}-n-a12-clip`}>
          <Circle cx={32} cy={32} r={28} />
        </ClipPath>
      </Defs>
      <Circle cx={32} cy={32} r={28} fill={`url(#${uid}-n-a12-bg)`} />
      <G clipPath={`url(#${uid}-n-a12-clip)`}>
        <Path d="M14.5 45c-1-9.5.5-21 4.5-27 3-5 8-7 13-7s10 2 13 7c4 6 5.5 17.5 4.5 27Z" fill="#1B2336" />
        <Path d="M10 62c2-11 10-17 22-17s20 6 22 17Z" fill="#F5B742" />
        <Path d="M24 46l8 16 8-16Z" fill="#FFF6E6" />
        <Path d="M24 46l8 16 8-16" stroke="#CC861C" strokeWidth={1.1} opacity={0.45} />
        <Rect x={27.5} y={36} width={9} height={11} rx={4} fill="#DDA984" />
        <Path d="M27.5 38c2.8 3.2 6.4 3.4 9 1.6V36h-9Z" fill="#BC825C" opacity={0.4} />
        <Path d="M20.5 26c0-7.5 5-12 11.5-12s11.5 4.5 11.5 12c0 8.2-4.8 14-11.5 14S20.5 34.2 20.5 26Z" fill="#EEC49E" />
        <Path d="M19 25.5c1-8.5 6.8-13 13.5-13 6 0 11 4.2 11.5 12-4-4-10-6.2-16.5-5.2-3.6.5-6.2 2.8-8.5 6.2Z" fill="#1B2336" />
        <Ellipse cx={25.2} cy={31} rx={2.4} ry={1.4} fill="#D96B43" opacity={0.22} />
        <Ellipse cx={38.8} cy={31} rx={2.4} ry={1.4} fill="#D96B43" opacity={0.22} />
        <Rect x={22.4} y={23.6} width={8.2} height={6} rx={3} fill="#FFFFFF" opacity={0.34} stroke="#0B6B7A" strokeWidth={1.2} />
        <Rect x={33.4} y={23.6} width={8.2} height={6} rx={3} fill="#FFFFFF" opacity={0.34} stroke="#0B6B7A" strokeWidth={1.2} />
        <Path d="M30.6 26.2h2.8" stroke="#0B6B7A" strokeWidth={1.15} />
        <Circle cx={26.6} cy={26.6} r={1.3} fill="#101A2E" />
        <Circle cx={37.4} cy={26.6} r={1.3} fill="#101A2E" />
        <Path d="M28.8 34c2 1.7 4.4 1.7 6.4 0" stroke="#8C4930" strokeWidth={1.2} strokeLinecap="round" />
      </G>
      <Circle cx={32} cy={32} r={27.3} stroke="#FFFFFF" strokeWidth={1.2} opacity={0.5} />
    </IllustrationFrame>
  );
}

/** a13-avatar-editorial-03. Editorial adult portrait variant 03 (clipped circular medallion, legible at 48pt and 24pt). */
export function A13({ size = 48 }: HouseholdIllustrationProps = {}) {
  const uid = useSvgIdPrefix();
  return (
    <IllustrationFrame size={size} viewBoxWidth={64} viewBoxHeight={64}>
      <Defs>
        <LinearGradient id={`${uid}-n-a13-bg`} x1={8} y1={6} x2={56} y2={58} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#E1EFFD" />
          <Stop offset="100%" stopColor="#A9D2FA" />
        </LinearGradient>
        <ClipPath id={`${uid}-n-a13-clip`}>
          <Circle cx={32} cy={32} r={28} />
        </ClipPath>
      </Defs>
      <Circle cx={32} cy={32} r={28} fill={`url(#${uid}-n-a13-bg)`} />
      <G clipPath={`url(#${uid}-n-a13-clip)`}>
        <Path d="M8 62c2-11.5 11-17.5 24-17.5s22 6 24 17.5Z" fill="#2D6BB0" />
        <Path d="M24 45l8 9 8-9Z" fill="#FFF6E6" />
        <Path d="M21 45.5l5 7.5 4-4M43 45.5l-5 7.5-4-4" fill="#5CA4E8" />
        <Rect x={27} y={36} width={10} height={11} rx={4} fill="#C78E62" />
        <Path d="M27 38c3 3.2 7 3.4 10 1.6V36H27Z" fill="#9B5E3C" opacity={0.45} />
        <Circle cx={20} cy={27.5} r={2.7} fill="#C78E62" />
        <Circle cx={44} cy={27.5} r={2.7} fill="#C78E62" />
        <Path d="M20.5 25c0-7.5 4.8-12 11.5-12s11.5 4.5 11.5 12c0 8.5-4.5 15-11.5 15s-11.5-6.5-11.5-15Z" fill="#DFA77A" />
        <Path d="M19.5 24c-.5-7.5 4.5-14 12.5-14 7.5 0 13 5 12.5 13.5-1.2-3.2-3-5.2-6-6.2-4.5-1.4-11-.8-15.5 2.2-1.6 1-2.6 2.5-3.5 4.5Z" fill="#101A2E" />
        <Path d="M25 13.8c4.5-2 9.5-1.8 14 .5" stroke="#5CA4E8" strokeWidth={1.2} strokeLinecap="round" opacity={0.45} />
        <Path d="M24.2 22.8c1.7-.9 3.6-.9 5.2 0M34.6 22.8c1.6-.9 3.5-.9 5.2 0" stroke="#101A2E" strokeWidth={1.35} strokeLinecap="round" />
        <Circle cx={26.8} cy={26.4} r={1.45} fill="#101A2E" />
        <Circle cx={37.2} cy={26.4} r={1.45} fill="#101A2E" />
        <Path d="M32 27.2v3.4" stroke="#9B5E3C" strokeWidth={1.1} strokeLinecap="round" />
        <Path d="M28.2 34c2.2 2 5.4 2 7.6 0" stroke="#7A3C22" strokeWidth={1.3} strokeLinecap="round" />
      </G>
      <Circle cx={32} cy={32} r={27.3} stroke="#FFFFFF" strokeWidth={1.2} opacity={0.5} />
    </IllustrationFrame>
  );
}

/** a14-avatar-editorial-04. Editorial adult portrait variant 04 (clipped circular medallion, legible at 48pt and 24pt). */
export function A14({ size = 48 }: HouseholdIllustrationProps = {}) {
  const uid = useSvgIdPrefix();
  return (
    <IllustrationFrame size={size} viewBoxWidth={64} viewBoxHeight={64}>
      <Defs>
        <LinearGradient id={`${uid}-n-a14-bg`} x1={8} y1={6} x2={56} y2={58} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#FFF6E6" />
          <Stop offset="100%" stopColor="#FDE4A8" />
        </LinearGradient>
        <ClipPath id={`${uid}-n-a14-clip`}>
          <Circle cx={32} cy={32} r={28} />
        </ClipPath>
      </Defs>
      <Circle cx={32} cy={32} r={28} fill={`url(#${uid}-n-a14-bg)`} />
      <G clipPath={`url(#${uid}-n-a14-clip)`}>
        <Path d="M16 37c0-14 6-25 16-25s16 11 16 25c0 4-2 6-5 6H21c-3 0-5-2-5-6Z" fill="#101A2E" />
        <Path d="M10 62c2-11 10-17 22-17s20 6 22 17Z" fill="#8C6DD7" />
        <Path d="M25 45l7 10 7-10Z" fill="#FFF6E6" opacity={0.25} />
        <Rect x={27.5} y={36} width={9} height={11} rx={4} fill="#B5754F" />
        <Path d="M27.5 38c2.8 3 6.4 3.2 9 1.4V36h-9Z" fill="#8C4E2E" opacity={0.45} />
        <Path d="M21 26c0-7.2 4.8-12 11-12s11 4.8 11 12c0 8.2-4.6 14-11 14S21 34.2 21 26Z" fill="#CE8E66" />
        <Path d="M19 26c.5-9.5 6.5-14 13-14 6.5 0 12.5 4.5 13 14-2.5-5-6-8-10.5-8.5-2.5 4-7 6.5-15.5 8.5Z" fill="#101A2E" />
        <Path d="M26 15c4-2 8.5-2 12.5 0" stroke="#8C6DD7" strokeWidth={1.2} strokeLinecap="round" opacity={0.5} />
        <Ellipse cx={25.5} cy={31} rx={2.5} ry={1.4} fill="#D96B43" opacity={0.26} />
        <Ellipse cx={38.5} cy={31} rx={2.5} ry={1.4} fill="#D96B43" opacity={0.26} />
        <Path d="M24.8 23.4c1.5-.8 3.2-.8 4.6 0M34.6 23.4c1.4-.8 3.1-.8 4.6 0" stroke="#101A2E" strokeWidth={1.15} strokeLinecap="round" />
        <Circle cx={27.2} cy={26.8} r={1.4} fill="#101A2E" />
        <Circle cx={36.8} cy={26.8} r={1.4} fill="#101A2E" />
        <Path d="M28.8 34c2 1.7 4.4 1.7 6.4 0" stroke="#6E351D" strokeWidth={1.25} strokeLinecap="round" />
      </G>
      <Circle cx={32} cy={32} r={27.3} stroke="#FFFFFF" strokeWidth={1.2} opacity={0.5} />
    </IllustrationFrame>
  );
}

/** a15-avatar-editorial-05. Editorial adult portrait variant 05 (clipped circular medallion, legible at 48pt and 24pt). */
export function A15({ size = 48 }: HouseholdIllustrationProps = {}) {
  const uid = useSvgIdPrefix();
  return (
    <IllustrationFrame size={size} viewBoxWidth={64} viewBoxHeight={64}>
      <Defs>
        <LinearGradient id={`${uid}-n-a15-bg`} x1={8} y1={6} x2={56} y2={58} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#EAF6F8" />
          <Stop offset="100%" stopColor="#CBEAF0" />
        </LinearGradient>
        <ClipPath id={`${uid}-n-a15-clip`}>
          <Circle cx={32} cy={32} r={28} />
        </ClipPath>
      </Defs>
      <Circle cx={32} cy={32} r={28} fill={`url(#${uid}-n-a15-bg)`} />
      <G clipPath={`url(#${uid}-n-a15-clip)`}>
        <Path d="M8 62c2-11.5 11-17.5 24-17.5s22 6 24 17.5Z" fill="#D96B43" />
        <Path d="M25 45l7 8 7-8" stroke="#FFF6E6" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
        <Line x1={32} y1={53} x2={32} y2={61} stroke="#B24C28" strokeWidth={1.4} />
        <Rect x={27} y={36} width={10} height={11} rx={4} fill="#A96945" />
        <Path d="M27 38c3 3.2 7 3.4 10 1.6V36H27Z" fill="#7A3F22" opacity={0.45} />
        <Circle cx={20} cy={27.5} r={2.7} fill="#A96945" />
        <Circle cx={44} cy={27.5} r={2.7} fill="#A96945" />
        <Path d="M20.5 25c0-7.5 4.8-12 11.5-12s11.5 4.5 11.5 12c0 8.5-4.5 15-11.5 15s-11.5-6.5-11.5-15Z" fill="#C4835B" />
        <Path d="M21.2 30.2c.8 6 4.8 10 10.8 10s10-4 10.8-10c-1.8 3.2-4.6 4.8-7.2 4.8-1.6 0-2.2-1-3.6-1s-2 1-3.6 1c-2.6 0-5.4-1.6-7.2-4.8Z" fill="#1B2336" />
        <Path d="M19.5 23.5c-.5-7.5 4.5-13.5 12.5-13.5s13 6 12.5 13.5c-1.8-3.8-6-6-12.5-6s-10.7 2.2-12.5 6Z" fill="#101A2E" />
        <Path d="M24.2 22.8c1.7-.9 3.6-.9 5.2 0M34.6 22.8c1.6-.9 3.5-.9 5.2 0" stroke="#101A2E" strokeWidth={1.35} strokeLinecap="round" />
        <Circle cx={26.8} cy={26.4} r={1.45} fill="#101A2E" />
        <Circle cx={37.2} cy={26.4} r={1.45} fill="#101A2E" />
        <Path d="M29.2 34.4c1.8 1.3 3.8 1.3 5.6 0" stroke="#E49A7A" strokeWidth={1.25} strokeLinecap="round" />
      </G>
      <Circle cx={32} cy={32} r={27.3} stroke="#FFFFFF" strokeWidth={1.2} opacity={0.5} />
    </IllustrationFrame>
  );
}

/** a16-avatar-editorial-06. Editorial adult portrait variant 06 (clipped circular medallion, legible at 48pt and 24pt). */
export function A16({ size = 48 }: HouseholdIllustrationProps = {}) {
  const uid = useSvgIdPrefix();
  return (
    <IllustrationFrame size={size} viewBoxWidth={64} viewBoxHeight={64}>
      <Defs>
        <LinearGradient id={`${uid}-n-a16-bg`} x1={8} y1={6} x2={56} y2={58} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#E3F4DC" />
          <Stop offset="100%" stopColor="#B5E0A6" />
        </LinearGradient>
        <ClipPath id={`${uid}-n-a16-clip`}>
          <Circle cx={32} cy={32} r={28} />
        </ClipPath>
      </Defs>
      <Circle cx={32} cy={32} r={28} fill={`url(#${uid}-n-a16-bg)`} />
      <G clipPath={`url(#${uid}-n-a16-clip)`}>
        <Circle cx={32} cy={14} r={6} fill="#2A3548" />
        <Path d="M28.5 12.5c2.2-1.3 4.8-1.3 7 0" stroke="#CBD6E2" strokeWidth={1.25} strokeLinecap="round" />
        <Path d="M10 62c2-11 10-17 22-17s20 6 22 17Z" fill="#0B6B7A" />
        <Path d="M23 45l9 13 9-13Z" fill="#FFF6E6" />
        <Rect x={27.5} y={36} width={9} height={11} rx={4} fill="#CE926B" />
        <Path d="M27.5 38c2.8 3 6.4 3.2 9 1.4V36h-9Z" fill="#A66A46" opacity={0.42} />
        <Circle cx={20.5} cy={28} r={2.6} fill="#CE926B" />
        <Circle cx={43.5} cy={28} r={2.6} fill="#CE926B" />
        <Circle cx={20.3} cy={30.5} r={1.15} fill="#FFF6E6" />
        <Circle cx={43.7} cy={30.5} r={1.15} fill="#FFF6E6" />
        <Path d="M21 26.5c0-7 4.8-11.5 11-11.5s11 4.5 11 11.5c0 8-4.6 13.5-11 13.5S21 34.5 21 26.5Z" fill="#E1AB84" />
        <Path d="M19.5 26.5c.5-9 6-13.2 12.5-13.2s12 4.2 12.5 13.2c-3.5-4.3-7.5-6.6-12.5-6.6s-9 2.3-12.5 6.6Z" fill="#2A3548" />
        <Path d="M23 19c2.8-2.2 5.8-3.4 9-3.4 3.2 0 6.2 1.2 9 3.4" stroke="#CBD6E2" strokeWidth={1.5} strokeLinecap="round" />
        <Ellipse cx={25.5} cy={31} rx={2.5} ry={1.4} fill="#D96B43" opacity={0.22} />
        <Ellipse cx={38.5} cy={31} rx={2.5} ry={1.4} fill="#D96B43" opacity={0.22} />
        <Path d="M24.8 24c1.5-.8 3.2-.8 4.6 0M34.6 24c1.4-.8 3.1-.8 4.6 0" stroke="#2A3548" strokeWidth={1.1} strokeLinecap="round" />
        <Circle cx={27.2} cy={27.2} r={1.35} fill="#101A2E" />
        <Circle cx={36.8} cy={27.2} r={1.35} fill="#101A2E" />
        <Path d="M28.6 34.4c2.1 1.8 4.7 1.8 6.8 0" stroke="#8C4930" strokeWidth={1.25} strokeLinecap="round" />
      </G>
      <Circle cx={32} cy={32} r={27.3} stroke="#FFFFFF" strokeWidth={1.2} opacity={0.5} />
    </IllustrationFrame>
  );
}

/** a17-pantry-cat-01-rice-grains. Pantry stock row category mark: ceramic rice bowl heaped with white rice and golden palay stalks. */
export function A17({ size = 40 }: HouseholdIllustrationProps = {}) {
  return (
    <IllustrationFrame size={size} viewBoxWidth={40} viewBoxHeight={40}>
      <Ellipse cx={20} cy={33.5} rx={12} ry={2.2} fill="#062F3A" opacity={0.14} />
      <Path d="M14 19L10 8M26 19L30 8" stroke="#CC861C" strokeWidth={1.4} strokeLinecap="round" />
      <Ellipse cx={10.2} cy={9.5} rx={2} ry={3.2} transform="rotate(-22 10.2 9.5)" fill="#F5B742" />
      <Ellipse cx={29.8} cy={9.5} rx={2} ry={3.2} transform="rotate(22 29.8 9.5)" fill="#F5B742" />
      <Path d="M9 21c0-6.2 5-10.5 11-10.5S31 14.8 31 21Z" fill="#FFF3DC" stroke="#E4D2B4" strokeWidth={0.9} />
      <Path d="M20 10.5c6 0 11 4.3 11 10.5H20Z" fill="#F2DEC0" opacity={0.6} />
      <Circle cx={15.5} cy={15.5} r={1.1} fill="#D5C2A3" />
      <Circle cx={22.5} cy={14.5} r={1.1} fill="#D5C2A3" />
      <Circle cx={19} cy={18} r={1.1} fill="#D5C2A3" />
      <Path d="M7 20.5h26l-2 7.5a7.5 7.5 0 0 1-7.2 5.5h-7.6A7.5 7.5 0 0 1 9 28Z" fill="#0B6B7A" />
      <Path d="M7 20.5h26v3H7Z" fill="#4CC9D6" />
      <Rect x={14} y={32} width={12} height={2.4} rx={1.2} fill="#062F3A" />
    </IllustrationFrame>
  );
}

/** a18-pantry-cat-02-condiments-oil. Pantry stock row category mark: dark-teal soy bottle beside a golden cooking-oil cruet. */
export function A18({ size = 40 }: HouseholdIllustrationProps = {}) {
  return (
    <IllustrationFrame size={size} viewBoxWidth={40} viewBoxHeight={40}>
      <Ellipse cx={20} cy={34} rx={13} ry={2.2} fill="#062F3A" opacity={0.14} />
      <Rect x={11} y={6} width={5} height={3.5} rx={1.2} fill="#D96B43" />
      <Path d="M11.5 9.5h4l2.5 6.5v15a2.5 2.5 0 0 1-2.5 2.5h-4A2.5 2.5 0 0 1 9 31V16Z" fill="#0B6B7A" />
      <Rect x={10.2} y={19} width={6.6} height={8} rx={1.4} fill="#FFF6E6" />
      <Rect x={11.5} y={21.5} width={4} height={1.8} rx={0.9} fill="#0B6B7A" opacity={0.7} />
      <Rect x={24} y={10} width={4.4} height={3.5} rx={1.2} fill="#062F3A" />
      <Path d="M24.2 13.5h4l3.3 7.5v9.5a3 3 0 0 1-3 3h-4.6a3 3 0 0 1-3-3V21Z" fill="#F5B742" />
      <Path d="M23.5 22v7" stroke="#FFF6E6" strokeWidth={1.6} strokeLinecap="round" opacity={0.7} />
    </IllustrationFrame>
  );
}

/** a19-pantry-cat-03-fresh-produce. Pantry stock row category mark: twin glossy calamansi citrus fruits with leafy sprig. */
export function A19({ size = 40 }: HouseholdIllustrationProps = {}) {
  return (
    <IllustrationFrame size={size} viewBoxWidth={40} viewBoxHeight={40}>
      <Ellipse cx={20} cy={34} rx={12.5} ry={2.2} fill="#1B4D1A" opacity={0.16} />
      <Path d="M19 15C13 13 9 10 9 6c5 0 9 3 10 9Z" fill="#2E7434" />
      <Path d="M21 15c2-5 6-8 11-8-1 5-5 8-11 8Z" fill="#4FA353" />
      <Circle cx={25.5} cy={23.5} r={8.2} fill="#F5B742" />
      <Circle cx={27.5} cy={20.5} r={2.2} fill="#FFF6E6" opacity={0.65} />
      <Circle cx={15.5} cy={24.5} r={8.8} fill="#4FA353" />
      <Path d="M15.5 15.7a8.8 8.8 0 0 1 0 17.6" fill="#2E7434" opacity={0.22} />
      <Circle cx={12.6} cy={21.4} r={2.2} fill="#CFEBC4" opacity={0.8} />
    </IllustrationFrame>
  );
}

/** a20-pantry-cat-04-canned-dry. Pantry stock row category mark: ribbed pantry tin can paired with a folded kraft dry-goods packet. */
export function A20({ size = 40 }: HouseholdIllustrationProps = {}) {
  return (
    <IllustrationFrame size={size} viewBoxWidth={40} viewBoxHeight={40}>
      <Ellipse cx={20} cy={34} rx={13} ry={2.2} fill="#062F3A" opacity={0.14} />
      <Rect x={19} y={8} width={13} height={23} rx={3} fill="#F5B742" />
      <Path d="M19 11l2.2-2 2.2 2 2.2-2 2.2 2 2.2-2 2 2v3H19Z" fill="#CC861C" opacity={0.45} />
      <Rect x={8} y={13} width={17} height={20} rx={3} fill="#5CA4E8" />
      <Rect x={8} y={18} width={17} height={9} fill="#0B6B7A" />
      <Rect x={11} y={21} width={11} height={3} rx={1.5} fill="#FFF6E6" />
      <Ellipse cx={16.5} cy={13} rx={8.5} ry={2.6} fill="#FFFFFF" />
      <Ellipse cx={16.5} cy={13} rx={6.2} ry={1.4} fill="#DCE5EC" />
      <Circle cx={18.2} cy={12.8} r={1.2} fill="#0B6B7A" />
    </IllustrationFrame>
  );
}

/** a21-pantry-cat-05-cleaning. Pantry stock row category mark: sculpted aqua-and-teal trigger spray bottle with sparkle glints. */
export function A21({ size = 40 }: HouseholdIllustrationProps = {}) {
  return (
    <IllustrationFrame size={size} viewBoxWidth={40} viewBoxHeight={40}>
      <Ellipse cx={20} cy={34.5} rx={11} ry={2} fill="#062F3A" opacity={0.14} />
      <Path d="M14 7h10a2.2 2.2 0 0 1 2.2 2.2v2.3H14a1.6 1.6 0 0 1-1.6-1.6V8.6A1.6 1.6 0 0 1 14 7Z" fill="#062F3A" />
      <Path d="M23.5 11.5l3 3.2-1.6 1.3-3-3.4Z" fill="#D96B43" />
      <Rect x={15.5} y={11.5} width={5.5} height={3.5} rx={1} fill="#FFF6E6" />
      <Path d="M14.5 15h7.5l3.2 6.5V31a3.5 3.5 0 0 1-3.5 3.5h-6.8A3.5 3.5 0 0 1 11.4 31v-9.5Z" fill="#4CC9D6" />
      <Path d="M18.5 15H22l3.2 6.5V31a3.5 3.5 0 0 1-3.5 3.5h-3.2Z" fill="#0B6B7A" opacity={0.28} />
      <Rect x={14} y={22.5} width={8.5} height={6.5} rx={1.6} fill="#FFFFFF" />
      <Path d="M30 11l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1Z" fill="#F5B742" />
    </IllustrationFrame>
  );
}

/** a22-pantry-cat-06-laundry. Pantry stock row category mark: neat three-layer stack of folded household towels. */
export function A22({ size = 40 }: HouseholdIllustrationProps = {}) {
  return (
    <IllustrationFrame size={size} viewBoxWidth={40} viewBoxHeight={40}>
      <Ellipse cx={20} cy={33.5} rx={13} ry={2.2} fill="#062F3A" opacity={0.14} />
      <Rect x={7} y={24} width={26} height={8.5} rx={4} fill="#0B6B7A" />
      <Path d="M11 28.2h18" stroke="#4CC9D6" strokeWidth={1.2} strokeLinecap="round" opacity={0.5} />
      <Rect x={8.5} y={16.5} width={23} height={8.5} rx={4} fill="#FFF3DC" />
      <Path d="M12.5 20.8h15" stroke="#8C6DD7" strokeWidth={1.3} strokeLinecap="round" opacity={0.7} />
      <Rect x={10} y={9} width={20} height={8.5} rx={4} fill="#8C6DD7" />
      <Path d="M14 12.2h12" stroke="#EDE7FC" strokeWidth={1.2} strokeLinecap="round" opacity={0.75} />
    </IllustrationFrame>
  );
}

/** a23-pantry-cat-07-toiletries. Pantry stock row category mark: pump soap bottle beside a rounded bar of soap. */
export function A23({ size = 40 }: HouseholdIllustrationProps = {}) {
  return (
    <IllustrationFrame size={size} viewBoxWidth={40} viewBoxHeight={40}>
      <Ellipse cx={20} cy={34} rx={13} ry={2.2} fill="#062F3A" opacity={0.14} />
      <Path d="M13 8.5h7.5" stroke="#062F3A" strokeWidth={2.2} strokeLinecap="round" />
      <Rect x={14.5} y={9.5} width={3} height={5} fill="#062F3A" />
      <Rect x={10} y={14.5} width={12} height={19} rx={4} fill="#5CA4E8" />
      <Rect x={12.5} y={19.5} width={7} height={8} rx={1.8} fill="#FFFFFF" />
      <Circle cx={16} cy={23.5} r={1.8} fill="#4CC9D6" />
      <Rect x={21} y={25.5} width={12} height={8} rx={4} fill="#EE9B74" />
      <Rect x={23} y={27} width={8} height={2} rx={1} fill="#FFF6E6" opacity={0.7} />
      <Circle cx={28} cy={19} r={2.2} fill="#FFFFFF" />
      <Circle cx={31.5} cy={15.5} r={1.4} fill="#4CC9D6" />
    </IllustrationFrame>
  );
}

/** a24-pantry-cat-08-baby-kids. Pantry stock row category mark: clean utility feeding bottle with measurement marks. */
export function A24({ size = 40 }: HouseholdIllustrationProps = {}) {
  return (
    <IllustrationFrame size={size} viewBoxWidth={40} viewBoxHeight={40}>
      <Ellipse cx={20} cy={34.5} rx={9.5} ry={2} fill="#062F3A" opacity={0.14} />
      <Path d="M17.5 12V8.8a2.5 2.5 0 0 1 5 0V12Z" fill="#FDE4A8" />
      <Rect x={13} y={11.5} width={14} height={4.5} rx={2.2} fill="#D96B43" />
      <Rect x={13.5} y={15.5} width={13} height={18.5} rx={4} fill="#E6F5F7" stroke="#A8D5DC" strokeWidth={0.9} />
      <Path d="M13.5 23.5h13v6.5a4 4 0 0 1-4 4h-5a4 4 0 0 1-4-4Z" fill="#9CE4EC" />
      <Path d="M16 19.5h4M16 23h5.5M16 26.5h4M16 30h5.5" stroke="#0B6B7A" strokeWidth={1.25} strokeLinecap="round" />
    </IllustrationFrame>
  );
}

/** a25-pantry-cat-09-other. Pantry stock row category mark: tidy lidded household storage organizer bin. */
export function A25({ size = 40 }: HouseholdIllustrationProps = {}) {
  return (
    <IllustrationFrame size={size} viewBoxWidth={40} viewBoxHeight={40}>
      <Ellipse cx={20} cy={33.5} rx={13} ry={2.2} fill="#062F3A" opacity={0.14} />
      <Path d="M9 15.5h22l-1.8 14.2a3.5 3.5 0 0 1-3.5 3H14.3a3.5 3.5 0 0 1-3.5-3Z" fill="#0B6B7A" />
      <Rect x={15} y={18.5} width={10} height={2.6} rx={1.3} fill="#4CC9D6" />
      <Rect x={14} y={23.5} width={12} height={5.5} rx={1.6} fill="#FFF6E6" />
      <Rect x={16.5} y={25.6} width={7} height={1.5} rx={0.75} fill="#0B6B7A" opacity={0.65} />
      <Rect x={7} y={11} width={26} height={5.2} rx={2.6} fill="#F5B742" />
      <Rect x={10} y={11} width={20} height={1.6} rx={0.8} fill="#FFF6E6" opacity={0.7} />
    </IllustrationFrame>
  );
}

/** a26-state-all-clear-cup. Owner Home all-clear, Helper Tasks all-done or Chores empty. Sculpted glazed ceramic mug on woven linen beside calamansi leaves. */
export function A26({ size = 112 }: HouseholdIllustrationProps = {}) {
  const uid = useSvgIdPrefix();
  return (
    <IllustrationFrame size={size} viewBoxWidth={112} viewBoxHeight={84}>
      <Defs>
        <LinearGradient id={`${uid}-n-a26-halo`} x1={20} y1={10} x2={90} y2={74} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#FFF6E6" />
          <Stop offset="100%" stopColor="#D8F3F6" />
        </LinearGradient>
        <LinearGradient id={`${uid}-n-a26-mug`} x1={30} y1={30} x2={68} y2={66} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#4CC9D6" />
          <Stop offset="55%" stopColor="#118394" />
          <Stop offset="100%" stopColor="#0B6B7A" />
        </LinearGradient>
      </Defs>
      <Path d="M18 68C14 48 26 16 58 14c26-2 42 18 38 42-2 10-9 16-20 16H28c-6 0-9-1-10-4Z" fill={`url(#${uid}-n-a26-halo)`} />
      <Ellipse cx={56} cy={73} rx={40} ry={5.2} fill="#062F3A" opacity={0.12} />
      <Rect x={16} y={61} width={76} height={11} rx={5.5} fill="#FFF3DC" />
      <Path d="M16 66.5h76v.5a5 5 0 0 1-5 5H21a5 5 0 0 1-5-5Z" fill="#D8EEF2" />
      <Path d="M24 65.8h60" stroke="#0B6B7A" strokeWidth={1.5} strokeLinecap="round" opacity={0.55} />
      <G transform="translate(65 28)">
        <Path d="M2 34C8 23 16 14 27 8" stroke="#2E7434" strokeWidth={1.6} strokeLinecap="round" />
        <Path d="M11 22C9 14 12 8 18 5c2 7 0 13-7 17Z" fill="#4FA353" />
        <Path d="M16 20c5-6 12-9 19-7-3 7-10 11-19 7Z" fill="#2E7434" />
        <Path d="M11 28c6-4 13-5 19-2-4 5-11 7-19 2Z" fill="#6BBF6B" />
        <Circle cx={14} cy={28} r={4.6} fill="#F5B742" />
        <Circle cx={12.6} cy={26.5} r={1.4} fill="#FFF6E6" opacity={0.75} />
        <Circle cx={24} cy={31} r={3.4} fill="#F5B742" />
      </G>
      <G transform="translate(29 30)">
        <Path d="M34 9h6a8 8 0 0 1 0 16h-6" stroke="#0B6B7A" strokeWidth={4.6} strokeLinecap="round" />
        <Path d="M34 9h6a8 8 0 0 1 0 16h-6" stroke="#4CC9D6" strokeWidth={1.6} strokeLinecap="round" opacity={0.45} />
        <Path d="M2 5h34v18a12 12 0 0 1-12 12H14A12 12 0 0 1 2 23Z" fill={`url(#${uid}-n-a26-mug)`} />
        <Path d="M8 12v13c0 3 2 5 4.5 6" stroke="#FFFFFF" strokeWidth={2.4} strokeLinecap="round" opacity={0.38} />
        <Path d="M2 22h34v3H2Z" fill="#FFF6E6" opacity={0.24} />
        <Ellipse cx={19} cy={5.5} rx={17} ry={4.6} fill="#FFF6E6" />
        <Ellipse cx={19} cy={6} rx={13.2} ry={2.8} fill="#B24C28" />
        <Path d="M12 5.4c3-1 7-1.2 11-.4" stroke="#FDE4A8" strokeWidth={1.1} strokeLinecap="round" opacity={0.65} />
      </G>
      <Path d="M43 26c-3-4 2-7.5 0-12M51 25c-2.5-3.8 2.2-6.8.4-11M58 27c-2-3 1.5-5.5 0-8.5" stroke="#0B6B7A" strokeWidth={1.45} strokeLinecap="round" opacity={0.5} />
    </IllustrationFrame>
  );
}

/** a27-state-empty-envelope. Expenses empty or filtered empty. Sculpted open receipt folder with crisp blank sheet and deep-teal paperclip. */
export function A27({ size = 104 }: HouseholdIllustrationProps = {}) {
  const uid = useSvgIdPrefix();
  return (
    <IllustrationFrame size={size} viewBoxWidth={104} viewBoxHeight={80}>
      <Defs>
        <LinearGradient id={`${uid}-n-a27-halo`} x1={16} y1={10} x2={88} y2={70} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#FFF6E6" />
          <Stop offset="100%" stopColor="#FDE4A8" />
        </LinearGradient>
        <LinearGradient id={`${uid}-n-a27-front`} x1={18} y1={32} x2={84} y2={68} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#F5B742" />
          <Stop offset="100%" stopColor="#D96B43" />
        </LinearGradient>
      </Defs>
      <Ellipse cx={52} cy={42} rx={38} ry={28} fill={`url(#${uid}-n-a27-halo)`} opacity={0.72} />
      <Ellipse cx={52} cy={69} rx={34} ry={4.8} fill="#633402" opacity={0.14} />
      <Path d="M18 27a6 6 0 0 1 6-6h18c3 0 5 1.8 6.5 4.2L51 29h29a6 6 0 0 1 6 6v28a6 6 0 0 1-6 6H24a6 6 0 0 1-6-6Z" fill="#B24C28" />
      <G transform="translate(30 14) rotate(-5 22 18)">
        <Rect x={0} y={0} width={44} height={36} rx={4} fill="#FFFFFF" />
        <Rect x={6} y={8} width={18} height={2.6} rx={1.3} fill="#4CC9D6" />
        <Rect x={6} y={14} width={26} height={2.2} rx={1.1} fill="#DCE5EC" />
        <Rect x={6} y={19.5} width={20} height={2.2} rx={1.1} fill="#DCE5EC" />
        <Path d="M34 -3v12a3.5 3.5 0 0 1-7 0V3a2 2 0 0 1 4 0v5.5" stroke="#0B6B7A" strokeWidth={2} strokeLinecap="round" />
      </G>
      <Path d="M15 39a5 5 0 0 1 5-5h64a5 5 0 0 1 5 5l-3 24a6 6 0 0 1-6 5.5H24a6 6 0 0 1-6-5.5Z" fill={`url(#${uid}-n-a27-front)`} />
      <Path d="M18 35.5h68" stroke="#FFF6E6" strokeWidth={1.6} strokeLinecap="round" opacity={0.6} />
      <Rect x={38} y={47} width={28} height={10} rx={3} fill="#FFF6E6" opacity={0.92} />
      <Rect x={44} y={51} width={16} height={2.2} rx={1.1} fill="#B24C28" opacity={0.5} />
    </IllustrationFrame>
  );
}

/** a28-state-qr-welcome. Invite joined success or Join header. Sunlit arched doorway with two hands bridging a QR scan. */
export function A28({ size = 120 }: HouseholdIllustrationProps = {}) {
  const uid = useSvgIdPrefix();
  return (
    <IllustrationFrame size={size} viewBoxWidth={120} viewBoxHeight={88}>
      <Defs>
        <LinearGradient id={`${uid}-n-a28-door`} x1={36} y1={10} x2={84} y2={74} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#FFF6E6" />
          <Stop offset="100%" stopColor="#FDE4A8" />
        </LinearGradient>
        <LinearGradient id={`${uid}-n-a28-p1`} x1={20} y1={26} x2={46} y2={68} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#118394" />
          <Stop offset="100%" stopColor="#062F3A" />
        </LinearGradient>
        <LinearGradient id={`${uid}-n-a28-p2`} x1={74} y1={30} x2={100} y2={70} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#8C6DD7" />
          <Stop offset="100%" stopColor="#5A3EA6" />
        </LinearGradient>
      </Defs>
      <Ellipse cx={60} cy={77} rx={44} ry={5} fill="#062F3A" opacity={0.12} />
      <Path d="M36 74V36a24 24 0 0 1 48 0v38Z" fill="#D96B43" />
      <Path d="M41 74V37a19 19 0 0 1 38 0v37Z" fill={`url(#${uid}-n-a28-door)`} />
      <Path d="M66 19l13 7v48H66Z" fill="#0B6B7A" />
      <Circle cx={69.5} cy={49} r={1.6} fill="#F5B742" />
      <Path d="M51 35c5-4 13-4 18 0" stroke="#4CC9D6" strokeWidth={2} strokeDasharray="2.5 3.5" strokeLinecap="round" />
      <Path d="M60 22l1.4 3.6 3.6 1.4-3.6 1.4-1.4 3.6-1.4-3.6-3.6-1.4 3.6-1.4Z" fill="#F5B742" />
      <G transform="translate(22 28) rotate(-14 13 20)">
        <Rect x={0} y={0} width={26} height={40} rx={5.5} fill={`url(#${uid}-n-a28-p1)`} />
        <Rect x={3} y={4} width={20} height={29} rx={2.5} fill="#FFFFFF" />
        <Rect x={5.5} y={7.5} width={15} height={15} rx={2} fill="#D8F3F6" />
        <Path d="M7.5 11.5V9.5h2M16.5 9.5h2v2M7.5 18.5v2h2M18.5 18.5v2h-2" stroke="#0B6B7A" strokeWidth={1.3} strokeLinecap="round" />
        <Rect x={10} y={12} width={3} height={3} rx={0.5} fill="#062F3A" />
        <Rect x={14.2} y={12} width={2.4} height={2.4} rx={0.5} fill="#0B6B7A" />
        <Rect x={10} y={16} width={2.4} height={2.4} rx={0.5} fill="#0B6B7A" />
        <Rect x={13.8} y={15.8} width={2.8} height={2.8} rx={0.5} fill="#4CC9D6" />
        <Rect x={9} y={35.5} width={8} height={1.8} rx={0.9} fill="#4CC9D6" opacity={0.75} />
      </G>
      <Path d="M9 65l12-12c3-3 6-2 7 1l2 4 7 4c3 2 2 6-1 8l-8 5c-5 3-11 2-15-2Z" fill="#E4B08A" />
      <Path d="M6 66l11 10-4 5-10-9Z" fill="#0B6B7A" />
      <G transform="translate(72 30) rotate(14 13 20)">
        <Rect x={0} y={0} width={26} height={40} rx={5.5} fill={`url(#${uid}-n-a28-p2)`} />
        <Rect x={3} y={4} width={20} height={29} rx={2.5} fill="#FFFFFF" />
        <Rect x={5.5} y={7.5} width={15} height={20} rx={2} fill="#4CC9D6" opacity={0.28} />
        <Path d="M8.5 14V11h3M14.5 11h3v3M8.5 21v3h3M17.5 21v3h-3" stroke="#0B6B7A" strokeWidth={1.5} strokeLinecap="round" />
        <Circle cx={13} cy={17.5} r={3.4} fill="#4FA353" />
        <Path d="M11.6 17.5l1 1 2-2.1" stroke="#FFFFFF" strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round" />
        <Rect x={9} y={35.5} width={8} height={1.8} rx={0.9} fill="#E0D6FA" opacity={0.8} />
      </G>
      <Path d="M111 67l-11-11c-3-3-6-2-7 1l-2 4-7 4c-3 2-2 6 1 8l8 5c5 3 11 2 15-2Z" fill="#CE8E66" />
      <Path d="M114 68l-11 9 4 5 10-8Z" fill="#5CA4E8" />
    </IllustrationFrame>
  );
}

/** a29-state-offline-cloud. Offline banner or ErrorState. Calm sunlit cloud above a disconnected pitched-roof house plug. */
export function A29({ size = 88 }: HouseholdIllustrationProps = {}) {
  const uid = useSvgIdPrefix();
  return (
    <IllustrationFrame size={size} viewBoxWidth={88} viewBoxHeight={68}>
      <Defs>
        <LinearGradient id={`${uid}-n-a29-cloud`} x1={22} y1={8} x2={72} y2={34} gradientUnits="userSpaceOnUse">
          <Stop offset="0%" stopColor="#D8F3F6" />
          <Stop offset="100%" stopColor="#7ADCE4" />
        </LinearGradient>
      </Defs>
      <Ellipse cx={44} cy={59} rx={30} ry={4} fill="#062F3A" opacity={0.10} />
      <Path d="M27 33h38a8.5 8.5 0 0 0 1-17 12.5 12.5 0 0 0-23.5-3.2A10 10 0 0 0 28 19.5a7 7 0 0 0-1 13.5Z" fill={`url(#${uid}-n-a29-cloud)`} />
      <Path d="M35 13.5a9.5 9.5 0 0 1 14-1.5" stroke="#FFFFFF" strokeWidth={2} strokeLinecap="round" opacity={0.8} />
      <G transform="translate(12 26)">
        <Path d="M2 14L17 3l15 11-2.5 3L17 8 4.5 17Z" fill="#4CC9D6" />
        <Path d="M5 15l12-8.5L29 15v10a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4Z" fill="#0B6B7A" />
        <Path d="M13.5 24v-4.5a3.5 3.5 0 0 1 7 0V24Z" fill="#FFF6E6" />
        <Rect x={11.5} y={29} width={3.2} height={6.5} rx={1.6} fill="#062F3A" />
        <Rect x={19.3} y={29} width={3.2} height={6.5} rx={1.6} fill="#062F3A" />
      </G>
      <Path d="M56 47h7a7 7 0 0 1 7 7v1.5a4 4 0 0 0 4 4h6" stroke="#0B6B7A" strokeWidth={2.6} strokeLinecap="round" />
      <Rect x={51} y={43.5} width={6.5} height={7} rx={2} fill="#062F3A" />
      <Circle cx={46} cy={43.5} r={1.6} fill="#4CC9D6" />
      <Circle cx={46} cy={50.5} r={1.6} fill="#4CC9D6" />
    </IllustrationFrame>
  );
}
