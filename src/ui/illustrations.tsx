import type { ReactElement } from 'react';
import { View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, Ellipse, G, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';

import { theme } from '@/theme';

/*
  The household objects from the approved asset-led style tile
  (output/design-preview/asset-led-style-tile/), redrawn for react-native-svg.

  These are illustrations, not icons. They never carry meaning on their own: every place that
  shows one also says the same thing in words, so they are hidden from screen readers. Their
  colours are part of the drawing, so they are written here rather than taken from the tokens.
  Functional icons stay in one outlined family (MaterialCommunityIcons, see `Icon` in core.tsx).
*/

export type ArtName = 'house' | 'helpers' | 'expenses' | 'pantry' | 'kids' | 'cup';

const SHADOW = '#101A2E';

function Grad({ id, from, to }: { id: string; from: string; to: string }) {
  return (
    <LinearGradient id={id} x1="0" y1="0" x2="1" y2="1">
      <Stop offset="0" stopColor={from} />
      <Stop offset="1" stopColor={to} />
    </LinearGradient>
  );
}

/** A soft floor shadow. The style tile blurred it; a flat, faint ellipse reads the same at this size. */
function Floor({ cx, cy, rx }: { cx: number; cy: number; rx: number }) {
  return <Ellipse cx={cx} cy={cy} rx={rx} ry={5} fill={SHADOW} opacity={0.1} />;
}

function House() {
  return (
    <>
      <Defs>
        <Grad id="hSun" from="#FFF0AE" to="#FFB637" />
        <Grad id="hCream" from="#FFF9EF" to="#E6D1B0" />
        <Grad id="hTerra" from="#F6AA80" to="#C25A37" />
        <Grad id="hAqua" from="#8FE5EC" to="#2A9BAC" />
        <Grad id="hWood" from="#DDA972" to="#985F31" />
        <Grad id="hLeaf" from="#A4DC8B" to="#3A8738" />
      </Defs>
      <Circle cx={120} cy={32} r={22} fill="url(#hSun)" />
      <Floor cx={80} cy={108} rx={60} />
      <Rect x={40} y={52} width={72} height={54} rx={8} fill="url(#hCream)" />
      <Path d="M30 58 L72 22 a6 6 0 0 1 8 0 L122 58 a5 5 0 0 1 -3 8 H33 a5 5 0 0 1 -3 -8z" fill="url(#hTerra)" />
      <Path d="M44 56 L74 30" stroke="#fff" strokeWidth={3} strokeLinecap="round" opacity={0.35} />
      <Rect x={50} y={72} width={22} height={18} rx={4} fill="url(#hAqua)" />
      <Path d="M61 72 v18 M50 81 h22" stroke="#fff" strokeWidth={2} opacity={0.6} />
      <Rect x={82} y={72} width={19} height={34} rx={5} fill="url(#hWood)" />
      <Circle cx={97} cy={90} r={1.8} fill="#FFE395" />
      <Path d="M14 70 c-6 -14 4 -24 14 -26 c2 12 -3 22 -14 26z" fill="url(#hLeaf)" />
      <Path d="M30 72 c2 -14 14 -20 22 -18 c-3 11 -11 17 -22 18z" fill="url(#hLeaf)" />
      <Path d="M24 82 c-12 -6 -14 -18 -10 -24 c9 4 13 14 10 24z" fill="url(#hLeaf)" />
      <Path d="M16 84 h22 l-3 20 a4 4 0 0 1 -4 3 h-8 a4 4 0 0 1 -4 -3z" fill="url(#hTerra)" />
    </>
  );
}

function Helpers() {
  return (
    <>
      <Defs>
        <Grad id="tRose" from="#FCCBC3" to="#DE8479" />
        <Grad id="tCream" from="#FFF9EF" to="#E6D1B0" />
        <Grad id="tWhite" from="#FFFFFF" to="#D3DDE5" />
        <Grad id="tAqua" from="#8FE5EC" to="#2A9BAC" />
      </Defs>
      <Floor cx={60} cy={104} rx={48} />
      <Rect x={8} y={76} width={70} height={25} rx={11} fill="url(#tRose)" />
      <Path d="M14 88 h58" stroke="#fff" strokeWidth={2.5} strokeLinecap="round" opacity={0.45} />
      <Rect x={14} y={58} width={60} height={21} rx={10} fill="url(#tCream)" />
      <Path d="M20 66 h46" stroke="#fff" strokeWidth={2.5} strokeLinecap="round" opacity={0.7} />
      <Rect x={80} y={30} width={14} height={14} rx={3} fill="url(#tWhite)" />
      <Path d="M84 36 q-7 9 -2 17" stroke="#B5C4CF" strokeWidth={4} fill="none" strokeLinecap="round" />
      <Path d="M74 21 h30 a6 6 0 0 1 6 6 v4 a4 4 0 0 1 -4 4 h-30 a6 6 0 0 1 -6 -6 v-2 a6 6 0 0 1 4 -6z" fill="url(#tWhite)" />
      <Rect x={64} y={23} width={11} height={7} rx={3} fill="#C7D4DD" />
      <Rect x={72} y={42} width={33} height={60} rx={12} fill="url(#tAqua)" />
      <Rect x={78} y={60} width={21} height={22} rx={5} fill="#fff" opacity={0.88} />
      <Rect x={82} y={66} width={13} height={3} rx={1.5} fill="#2A9BAC" opacity={0.6} />
      <Rect x={82} y={72} width={9} height={3} rx={1.5} fill="#2A9BAC" opacity={0.4} />
      <Rect x={76} y={47} width={5} height={44} rx={2.5} fill="#fff" opacity={0.45} />
    </>
  );
}

function Expenses() {
  return (
    <>
      <Defs>
        <Grad id="ePaper" from="#FFFFFF" to="#E4DDD1" />
        <Grad id="eMari" from="#FFDA8E" to="#E0952A" />
        <Grad id="eGold" from="#FFEBAA" to="#D5921C" />
      </Defs>
      <Floor cx={62} cy={106} rx={48} />
      <G transform="rotate(-9 46 58)">
        <Path d="M24 16 h44 a6 6 0 0 1 6 6 v68 l-6 -5 -6 5 -6 -5 -6 5 -6 -5 -6 5 -6 -5 -6 5 V22 a6 6 0 0 1 6 -6z" fill="url(#ePaper)" />
        <Rect x={32} y={28} width={28} height={4} rx={2} fill="#C6CED6" />
        <Rect x={32} y={40} width={20} height={4} rx={2} fill="#C6CED6" />
        <Rect x={32} y={52} width={24} height={4} rx={2} fill="#C6CED6" />
        <Rect x={32} y={66} width={30} height={5} rx={2.5} fill="#8A97A6" />
      </G>
      <Path d="M66 63 q12 -6 24 0 l-3 -13 q-9 7 -18 0z" fill="url(#eMari)" />
      <Path d="M64 62 c-17 6 -23 22 -17 32 c5 9 18 12 31 12 c12 0 25 -3 29 -12 c6 -10 0 -26 -17 -32z" fill="url(#eMari)" />
      <Rect x={62} y={57} width={31} height={8} rx={4} fill="#B06A16" />
      <Ellipse cx={60} cy={82} rx={4} ry={10} fill="#fff" opacity={0.35} />
      <Circle cx={80} cy={86} r={12} fill="url(#eGold)" />
      <Circle cx={80} cy={86} r={8.5} fill="none" stroke="#B87A12" strokeWidth={1.5} opacity={0.55} />
      <SvgText x={80} y={90.5} textAnchor="middle" fontFamily={theme.fonts.bodyBold} fontWeight="700" fontSize={12} fill="#7E4E08">
        ₱
      </SvgText>
      <Ellipse cx={106} cy={102} rx={9} ry={4} fill="#C68715" />
      <Ellipse cx={106} cy={100} rx={9} ry={4} fill="url(#eGold)" />
    </>
  );
}

function Pantry() {
  return (
    <>
      <Defs>
        <Grad id="pSoy" from="#A3643C" to="#4B2614" />
        <Grad id="pLeaf" from="#A4DC8B" to="#3A8738" />
        <Grad id="pEgg" from="#FFF8EA" to="#E0C59E" />
        <Grad id="pStraw" from="#F2D39E" to="#B7813D" />
        <ClipPath id="pBasket">
          <Path d="M18 52 h84 a4 4 0 0 1 4 5 l-8 40 a8 8 0 0 1 -8 7 H30 a8 8 0 0 1 -8 -7 l-8 -40 a4 4 0 0 1 4 -5z" />
        </ClipPath>
      </Defs>
      <Floor cx={60} cy={106} rx={48} />
      <Path d="M28 54 C30 18 90 18 92 54" stroke="#9E6A33" strokeWidth={6} fill="none" strokeLinecap="round" />
      <Rect x={68} y={20} width={14} height={36} rx={5} fill="url(#pSoy)" />
      <Rect x={70} y={14} width={10} height={8} rx={2} fill="#D9483A" />
      <Rect x={71} y={26} width={3} height={20} rx={1.5} fill="#fff" opacity={0.35} />
      <Path d="M38 50 c-9 -18 3 -31 14 -36 c3 15 -2 27 -14 36z" fill="url(#pLeaf)" />
      <Path d="M86 50 c4 -18 18 -22 26 -21 c-4 13 -13 20 -26 21z" fill="url(#pLeaf)" />
      <Ellipse cx={54} cy={47} rx={9} ry={11} fill="url(#pEgg)" />
      <Path d="M18 52 h84 a4 4 0 0 1 4 5 l-8 40 a8 8 0 0 1 -8 7 H30 a8 8 0 0 1 -8 -7 l-8 -40 a4 4 0 0 1 4 -5z" fill="url(#pStraw)" />
      <G clipPath="url(#pBasket)">
        <Rect x={0} y={70} width={120} height={7} fill="#D9573F" opacity={0.85} />
        <Rect x={0} y={79} width={120} height={3} fill="#2A9BAC" opacity={0.8} />
        <Path d="M0 64 h120 M0 90 h120" stroke="#946224" strokeWidth={2} opacity={0.4} />
      </G>
      <Rect x={14} y={49} width={92} height={10} rx={5} fill="#C48D4A" />
      <Rect x={20} y={51} width={40} height={3} rx={1.5} fill="#fff" opacity={0.35} />
    </>
  );
}

function Kids() {
  return (
    <>
      <Defs>
        <Grad id="kBlue" from="#9CC4F4" to="#3D6DBD" />
        <Grad id="kCoral" from="#FBAC96" to="#D35E48" />
        <Grad id="kYellow" from="#FFE395" to="#D99C28" />
        <Grad id="kApple" from="#FF9B86" to="#CF4535" />
        <Grad id="kLeaf" from="#A4DC8B" to="#3A8738" />
      </Defs>
      <Floor cx={60} cy={104} rx={48} />
      <Rect x={12} y={78} width={80} height={22} rx={6} fill="url(#kBlue)" />
      <Rect x={80} y={82} width={9} height={14} rx={2} fill="#FFF8EC" />
      <Rect x={18} y={59} width={72} height={20} rx={6} fill="url(#kCoral)" />
      <Rect x={78} y={63} width={9} height={12} rx={2} fill="#FFF8EC" />
      <Rect x={24} y={43} width={62} height={17} rx={5} fill="url(#kYellow)" />
      <Rect x={74} y={46} width={9} height={11} rx={2} fill="#FFF8EC" />
      <Rect x={18} y={83} width={40} height={3} rx={1.5} fill="#fff" opacity={0.35} />
      <G transform="rotate(-16 58 36)">
        <Rect x={30} y={31} width={46} height={8} rx={2} fill="#4CC9D6" />
        <Path d="M76 31 l11 4 -11 4z" fill="#F0CF97" />
        <Path d="M84 34 l3 1 -3 1z" fill="#101A2E" />
        <Rect x={26} y={31} width={6} height={8} rx={2} fill="#F28C8C" />
      </G>
      <Circle cx={103} cy={86} r={13} fill="url(#kApple)" />
      <Path d="M103 74 q1 -6 5 -8" stroke="#6B3A1E" strokeWidth={2.5} fill="none" strokeLinecap="round" />
      <Path d="M104 72 c4 -6 10 -5 12 -3 c-3 4 -8 5 -12 3z" fill="url(#kLeaf)" />
      <Ellipse cx={98} cy={82} rx={3} ry={5} fill="#fff" opacity={0.4} />
    </>
  );
}

function Cup() {
  return (
    <>
      <Defs>
        <Grad id="cLinen" from="#D3F1F4" to="#86C6CF" />
        <Grad id="cWhite" from="#FFFFFF" to="#D3DDE5" />
        <Grad id="cLeaf" from="#A4DC8B" to="#3A8738" />
      </Defs>
      <Floor cx={80} cy={108} rx={62} />
      <Path d="M30 82 h104 a6 6 0 0 1 5 9 l-6 10 a6 6 0 0 1 -5 3 H24 a6 6 0 0 1 -5 -9 l6 -10 a6 6 0 0 1 5 -3z" fill="url(#cLinen)" />
      <Path d="M40 88 h86 M34 96 h86" stroke="#fff" strokeWidth={2} opacity={0.55} />
      <Ellipse cx={80} cy={86} rx={36} ry={8} fill="url(#cWhite)" />
      <Circle cx={108} cy={60} r={9} fill="none" stroke="#C9D5DD" strokeWidth={5} />
      <Path d="M56 50 h48 v18 a24 20 0 0 1 -48 0z" fill="url(#cWhite)" />
      <Ellipse cx={80} cy={50} rx={24} ry={5} fill="#B9773A" />
      <Rect x={61} y={56} width={4} height={16} rx={2} fill="#fff" opacity={0.7} />
      <Path d="M72 40 q-4 -6 0 -12 q4 -6 0 -12 M86 40 q-4 -6 0 -12" stroke="#7E95A3" strokeWidth={2.5} fill="none" strokeLinecap="round" opacity={0.45} />
      <Path d="M124 80 c-2 -12 8 -20 18 -20 c0 10 -8 18 -18 20z" fill="url(#cLeaf)" />
    </>
  );
}

const ART: Record<ArtName, { box: [number, number]; draw: () => ReactElement }> = {
  house: { box: [160, 120], draw: House },
  cup: { box: [160, 120], draw: Cup },
  helpers: { box: [120, 120], draw: Helpers },
  expenses: { box: [120, 120], draw: Expenses },
  pantry: { box: [120, 120], draw: Pantry },
  kids: { box: [120, 120], draw: Kids },
};

/** One household illustration at a given width; the height follows its own proportions. Decorative only. */
export function Illustration({ name, width }: { name: ArtName; width: number }) {
  const { box, draw: Draw } = ART[name];
  const height = Math.round((width * box[1]) / box[0]);
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width, height }}>
      <Svg width={width} height={height} viewBox={`0 0 ${box[0]} ${box[1]}`}>
        <Draw />
      </Svg>
    </View>
  );
}
