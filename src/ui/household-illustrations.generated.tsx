// Katuwang Daylight artwork. Source geometry lives in assets/household-ui-v2.
import type { ReactNode } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Rect } from 'react-native-svg';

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
  const height = size * viewBoxHeight / viewBoxWidth;
  return (
    <View
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      aria-hidden
      pointerEvents="none"
      style={{ width: size, height }}
    >
      <Svg width={size} height={height} viewBox={`0 0 ${viewBoxWidth} ${viewBoxHeight}`}>
        {children}
      </Svg>
    </View>
  );
}

/** welcome-home-scene. Two adults coordinate an invite together at a sunlit capiz-window table. */
export function A01({ size = 320 }: HouseholdIllustrationProps = {}) {
  return (
    <IllustrationFrame size={size} viewBoxWidth={320} viewBoxHeight={210}>
      <G strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M8 183V98C8 48 45 17 87 17h153c42 0 72 31 72 76v90Z" fill="#FFF6E6" />
        <Circle cx={262} cy={64} r={35} fill="#F5B742" />
        <Path d="M16 159h290v24H16Z" fill="#4CC9D6" />
        <Path d="M8 183h304M24 160h266" fill="none" stroke="#0B6B7A" strokeWidth={1.2} />
        <Path d="M33 39h88v85H33Z" fill="#D96B43" stroke="#101A2E" strokeWidth={2.3} />
        <Rect x={39} y={45} width={76} height={72} fill="#FFFFFF" stroke="#101A2E" strokeWidth={1.3} />
        <Path d="M40 60h29v19H40zm29 19h25v18H69zm25-34h21v15H94zM40 97h29v19H40z" fill="#F5B742" />
        <Path d="M69 45h25v15H69zm25 15h21v19H94zM40 79h29v18H40zM94 97h21v19H94z" fill="#4CC9D6" />
        <Path d="M40 60h75M40 79h75M40 97h75m-46-52v71m25-71v71" fill="none" stroke="#0B6B7A" strokeWidth={1.1} />
        <Path d="M28 118h98v7H28Z" fill="#D96B43" stroke="#101A2E" strokeWidth={1.65} />
        <Path d="m122 43 94 100 52 9-146-75Z" fill="#F5B742" />
        <Path d="m121 87 72 75 14-3-86-95Z" fill="#FFFFFF" />
        <Path d="M42 31h68m43 3h26m90 74h21" fill="none" stroke="#0B6B7A" strokeWidth={1.2} />
        <G transform="translate(268 102) scale(0.83)">
          <Path d="M18 37c-2-15-10-19-17-21 0 10 6 16 17 21Z" fill="#4FA353" stroke="#101A2E" />
          <Path d="M19 30c-1-13 5-22 14-26 1 13-3 22-14 26Z" fill="#4FA353" stroke="#101A2E" />
          <Path d="M20 41c1-11 9-17 18-17-2 11-9 16-18 17Z" fill="#4FA353" stroke="#101A2E" />
          <Path d="M20 43c-3-11-1-19 5-27" fill="none" stroke="#062F3A" strokeWidth={1.4} />
          <Circle cx={10} cy={27} r={3.2} fill="#F5B742" stroke="#101A2E" strokeWidth={1.2} />
          <Circle cx={29} cy={33} r={3.2} fill="#F5B742" stroke="#101A2E" strokeWidth={1.2} />
          <Path d="M7 42h27l-4 16H11Z" fill="#D96B43" stroke="#101A2E" />
          <Rect x={6} y={40} width={29} height={5} rx={2} fill="#FFF6E6" stroke="#101A2E" />
        </G>
        <Path d="M24 172h46l-3 18H28Z" fill="#F5B742" stroke="#101A2E" strokeWidth={1.8} />
        <Path d="M29 177h37m-36 6h35m-28-9 4 14m5-14 4 14m5-14 4 14" fill="none" stroke="#062F3A" strokeWidth={1.05} />
        <Path d="M31 172c1-7 2-8 9-8 5 0 8 4 9 8m1 0c0-4 4-8 9-8 5 0 7 4 7 8" fill="none" stroke="#101A2E" strokeWidth={1.7} />
        <Path d="M69 133c-2-15 3-24 15-31l21-10 24 5 12 10c8 5 14 16 17 26l-13 22 1 27H64l1-28Z" fill="#0B6B7A" stroke="#101A2E" strokeWidth={2.25} />
        <Path d="M65 163c12 0 21-4 26-11l5 30H65Z" fill="#062F3A" />
        <Path d="m94 117-8 15m43-21 6 12m-56 20 8 2" fill="none" stroke="#4CC9D6" strokeWidth={1.35} />
        <Path d="M104 84v13l-6 4c2 10 12 16 20 14 7-2 11-8 10-17l-6-3v-11Z" fill="#D96B43" stroke="#101A2E" strokeWidth={1.9} />
        <Path d="M103 88c5 7 14 11 19 9v-9Z" fill="#101A2E" />
        <Path d="M91 59c-2-16 8-26 21-28 14-3 24 4 27 17 1 6 0 13 5 21l-6 3-2 12c-3 8-14 10-22 6-11-3-20-15-23-31Z" fill="#D96B43" stroke="#101A2E" strokeWidth={2.15} />
        <Path d="M98 83c-10-4-15-14-15-26 0-16 10-29 27-31 13-2 25 5 29 18-10 2-22-2-27-7-2 10-6 15-13 21l1 7-5 7Z" fill="#101A2E" />
        <Path d="M88 55c-7-4-14-2-17 6-3 8 3 15 10 15 5 0 9-3 10-6Z" fill="#101A2E" />
        <Path d="M103 67c-5-7-11-3-10 3 0 5 4 9 9 9" fill="#D96B43" stroke="#101A2E" strokeWidth={1.55} />
        <Path d="M94 44c6-9 13-12 25-11" fill="none" stroke="#0B6B7A" strokeWidth={1.65} />
        <Path d="M124 57q4-2 8 0m-4 4v2m3 14q3 1 6 0" fill="none" stroke="#101A2E" strokeWidth={1.3} />
        <Path d="M116 73q5-3 9 0-2 5-8 5Z" fill="#F5B742" />
        <Path d="M171 177v-27c2-15 8-28 19-35l24-13 18-2 20 8c11 7 19 19 21 32l4 44Z" fill="#5CA4E8" stroke="#101A2E" strokeWidth={2.25} />
        <Path d="M241 119c4 10 14 34 32 40l4 24h-44Z" fill="#0B6B7A" />
        <Path d="m248 126 6 15m-65-18-6 13" fill="none" stroke="#062F3A" strokeWidth={1.55} />
        <Path d="M212 88v15l-6 4 5 16 14-6 12 3 1-13-8-8V86Z" fill="#F5B742" stroke="#101A2E" strokeWidth={1.9} />
        <Path d="M211 91v11c9 1 15-4 18-9v-8Z" fill="#D96B43" />
        <Path d="M196 58c4-14 16-20 28-16 14 4 20 16 17 31l-10 15c-6 8-15 15-25 11-7-3-8-9-8-16l-7-3c5-8 5-15 5-22Z" fill="#F5B742" stroke="#101A2E" strokeWidth={2.15} />
        <Path d="M232 84c10-3 16-14 15-27 0-14-9-22-21-25-14-4-29 2-33 15-2 6 0 9 3 13 2-8 7-11 12-12 5 5 10 8 18 9l-1 10 7 1Z" fill="#101A2E" />
        <Path d="M199 46c5-8 14-11 25-9 6 1 10 3 13 8-7-4-19-8-38 1Z" fill="#0B6B7A" />
        <Path d="M226 71c6-6 12-3 11 3-1 5-4 8-9 9" fill="#F5B742" stroke="#101A2E" strokeWidth={1.55} />
        <Path d="M200 65q4-2 8 1m-5 4v2m-4 16q3 1 7 0" fill="none" stroke="#101A2E" strokeWidth={1.3} />
        <Path d="M211 77q4-2 8 0-2 5-8 5Z" fill="#D96B43" />
        <Path d="m210 108 7 11 8-4 9 4 3-8" fill="none" stroke="#101A2E" strokeWidth={1.5} />
        <Path d="M75 138c13 0 18 5 22 11l29 4 22-11c8-4 17-6 19-1 1 4-7 8-11 9l11-1c8-1 9 4 3 7l-25 13c-5 3-11 4-22 1l-34-5c-12-2-17-8-16-17Z" fill="#D96B43" stroke="#101A2E" strokeWidth={2} />
        <Path d="m80 138 12 6m62 6-10 5m3 8 16-7" fill="none" stroke="#101A2E" strokeWidth={1.15} />
        <G transform="translate(143 116) scale(1.16)">
          <G transform="rotate(-13 12 18)">
            <Rect x={0} y={0} width={23} height={36} rx={4} fill="#0B6B7A" stroke="#101A2E" />
            <Rect x={3.5} y={4} width={16} height={25} rx={1.4} fill="#FFFFFF" />
            <Path d="M9 32h5" fill="none" stroke="#FFF6E6" strokeWidth={1.4} />
            <G transform="translate(4.8 9) scale(0.9)">
              <Path d="M1 5V1h4m5 0h4v4M1 10v4h4m9-4v4h-4" fill="none" stroke="#0B6B7A" strokeWidth={1.3} />
              <Rect x={4} y={4} width={3} height={3} fill="#101A2E" />
              <Rect x={9} y={4} width={2} height={2} fill="#101A2E" />
              <Rect x={4} y={9} width={2} height={2} fill="#101A2E" />
              <Path d="M8 8h3v3H8z" fill="#4CC9D6" />
            </G>
          </G>
        </G>
        <Path d="M256 139c-7-2-15 2-22 9l-27 3-17-12c-4-4-11-5-13-2-2 3 2 7 6 9l-11-1c-7 0-8 4-3 8l20 12c6 4 12 7 21 5l39-5c10-3 14-15 7-26Z" fill="#F5B742" stroke="#101A2E" strokeWidth={2} />
        <Path d="m184 147 9 6m-15 2 8 5m58-16 7-2" fill="none" stroke="#101A2E" strokeWidth={1.2} />
        <Path d="M36 177h249l17 11-6 7H24l-6-7Z" fill="#D96B43" stroke="#101A2E" strokeWidth={2.35} />
        <Path d="M24 187h272l-4 7H28Z" fill="#062F3A" />
        <Path d="M39 182h242" fill="none" stroke="#F5B742" strokeWidth={1.35} />
        <Path d="M95 164h12v6a5 5 0 0 1-5 5h-7Z" fill="#FFF6E6" stroke="#101A2E" strokeWidth={1.45} />
        <Path d="M80 160h19v12a5 5 0 0 1-5 5h-9a5 5 0 0 1-5-5Z" fill="#4CC9D6" stroke="#101A2E" strokeWidth={1.65} />
        <Ellipse cx={89.5} cy={160} rx={9.5} ry={2.8} fill="#FFF6E6" stroke="#101A2E" />
        <Path d="m222 172 23-4 22 3-21 6Z" fill="#FFF6E6" stroke="#101A2E" strokeWidth={1.45} />
        <Path d="M222 172v5l24 5 21-6v-5l-21 6Z" fill="#8C6DD7" stroke="#101A2E" strokeWidth={1.45} />
        <Path d="M246 177v5" fill="none" stroke="#101A2E" strokeWidth={1.1} />
      </G>
    </IllustrationFrame>
  );
}

/** welcome-story-chores. Daily checklist with a phone showing a generic proof-photo cue. */
export function A02({ size = 88 }: HouseholdIllustrationProps = {}) {
  return (
    <IllustrationFrame size={size} viewBoxWidth={88} viewBoxHeight={88}>
      <G strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <Circle cx={40} cy={43} r={30} fill="#4CC9D6" />
        <G transform="translate(13 12) scale(1)">
          <G transform="rotate(-10 20 30)">
            <Rect x={0} y={4} width={39} height={56} rx={5} fill="#0B6B7A" stroke="#101A2E" />
            <Rect x={4} y={8} width={31} height={48} rx={3} fill="#FFF6E6" stroke="#101A2E" />
            <Rect x={10} y={0} width={19} height={11} rx={4} fill="#F5B742" stroke="#101A2E" />
            <Path d="m9 24 3 3 5-6m-8 15 3 3 5-6m-8 15 3 3 5-6" fill="none" stroke="#0B6B7A" strokeWidth={2.2} />
            <Path d="M20 25h9m-9 12h9m-9 12h9" fill="none" stroke="#101A2E" strokeWidth={1.45} />
          </G>
        </G>
        <G transform="translate(49 36) scale(1.12)">
          <G transform="rotate(9 12 18)">
            <Rect x={0} y={0} width={23} height={36} rx={4} fill="#8C6DD7" stroke="#101A2E" />
            <Rect x={3.5} y={4} width={16} height={25} rx={1.4} fill="#FFFFFF" />
            <Path d="M9 32h5" fill="none" stroke="#FFF6E6" strokeWidth={1.4} />
            <Path d="M5 25v-7l4-4 4 4 2-2 3 4v5Z" fill="#4CC9D6" />
            <Circle cx={15} cy={10} r={2.4} fill="#F5B742" />
          </G>
        </G>
        <G transform="translate(61 17) scale(1)">
          <Path d="M0 6h12M6 0v12" fill="none" stroke="#F5B742" strokeWidth={2.4} />
        </G>
      </G>
    </IllustrationFrame>
  );
}

/** welcome-story-money-pantry. Peso receipt beside a stocked woven bayong. */
export function A03({ size = 88 }: HouseholdIllustrationProps = {}) {
  return (
    <IllustrationFrame size={size} viewBoxWidth={88} viewBoxHeight={88}>
      <G strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <Circle cx={47} cy={43} r={30} fill="#F5B742" />
        <G transform="translate(11 10) scale(0.93)">
          <G transform="rotate(-12 20 26)">
            <Path d="M0 1h39v51l-6-4-7 4-6-4-7 4-6-4-7 4Z" fill="#FFF6E6" stroke="#101A2E" />
            <Path d="M8 10h17M8 18h23M8 26h12M24 26h7M8 34h9" fill="none" stroke="#0B6B7A" strokeWidth={1.85} />
            <G transform="translate(10 33) scale(0.67)">
              <Path d="M2 18V1h6a4.8 4.8 0 0 1 0 9.6H2M0 4.5h14M0 8h14" fill="none" stroke="#0B6B7A" strokeWidth={1.75} />
            </G>
          </G>
        </G>
        <G transform="translate(54 29) scale(0.65)">
          <Path d="M16 31C6 27 1 21 1 11c9 0 15 6 15 20Z" fill="#4FA353" stroke="#101A2E" />
          <Path d="M17 29C13 14 17 5 26 1c3 12 0 21-9 28Z" fill="#4FA353" stroke="#101A2E" />
          <Path d="M18 33c4-10 11-13 19-12-3 8-9 13-19 12Z" fill="#4CC9D6" stroke="#101A2E" />
          <Path d="M17 42c0-10 1-20 5-30" fill="none" stroke="#062F3A" strokeWidth={1.45} />
        </G>
        <G transform="translate(30 30) scale(0.64)">
          <Path d="M17 43V27c0-10 16-10 16 0v17M43 44V26c0-10 16-10 16 0v16" fill="none" stroke="#101A2E" strokeWidth={4} />
          <Path d="M17 38V27c0-10 16-10 16 0v12M43 40V26c0-10 16-10 16 0v12" fill="none" stroke="#F5B742" strokeWidth={2} />
          <Path d="M4 40h66l-7 31a9 9 0 0 1-9 7H21a9 9 0 0 1-9-7Z" fill="#F5B742" stroke="#101A2E" />
          <Path d="M10 62h54l-2 9q-2 6-9 6H21q-8-1-9-7Z" fill="#D96B43" />
          <Path d="M10 53h56M12 61h52M14 69h48m-47-21 10 5-10 8 13 8-9 6m15-27 10 5-10 8 11 8-9 7m16-28 10 5-10 8 10 8" fill="none" stroke="#062F3A" strokeWidth={1.45} />
          <Rect x={4} y={38} width={66} height={8} rx={3} fill="#FFF6E6" stroke="#101A2E" />
        </G>
        <Path d="M20 77h49" fill="none" stroke="#0B6B7A" strokeWidth={1.3} />
      </G>
    </IllustrationFrame>
  );
}

/** welcome-story-kids-helper. Timetable and a small shield on a private helper dashboard. */
export function A04({ size = 88 }: HouseholdIllustrationProps = {}) {
  return (
    <IllustrationFrame size={size} viewBoxWidth={88} viewBoxHeight={88}>
      <G strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M12 64V38a26 26 0 0 1 26-26h14a22 22 0 0 1 22 22v30Z" fill="#5CA4E8" />
        <G transform="translate(10 15) scale(1)">
          <G transform="rotate(-8 25 27)">
            <Rect x={0} y={3} width={51} height={50} rx={5} fill="#FFF6E6" stroke="#101A2E" />
            <Path d="M1 11a7 7 0 0 1 7-7h35a7 7 0 0 1 7 7v7H1Z" fill="#5CA4E8" />
            <Path d="M1 18h49M13 0v9m25-9v9" fill="none" stroke="#101A2E" strokeWidth={2.6} />
            <Path d="M9 26h7m7 0h7m7 0h5M9 35h7m7 0h7m7 0h5M9 44h7" fill="none" stroke="#0B6B7A" strokeWidth={2} />
            <Rect x={22} y={39} width={9} height={8} rx={2} fill="#F5B742" />
          </G>
        </G>
        <G transform="translate(50 35) scale(1.09)">
          <G transform="rotate(8 12 18)">
            <Rect x={0} y={0} width={23} height={36} rx={4} fill="#0B6B7A" stroke="#101A2E" />
            <Rect x={3.5} y={4} width={16} height={25} rx={1.4} fill="#FFFFFF" />
            <Path d="M9 32h5" fill="none" stroke="#FFF6E6" strokeWidth={1.4} />
            <G transform="translate(5 8) scale(0.55)">
              <Path d="M12 0c3 3 7 4 11 4v8c0 7-5 13-11 16C6 25 1 19 1 12V4C5 4 9 3 12 0Z" fill="#0B6B7A" stroke="#101A2E" />
              <Path d="m7 13 3 3 7-8" fill="none" stroke="#FFF6E6" strokeWidth={2} />
            </G>
          </G>
        </G>
      </G>
    </IllustrationFrame>
  );
}

/** hero-sunlit-house. Sunlit house with jalousie window, terracotta awning and planted entry. */
export function A05({ size = 108 }: HouseholdIllustrationProps = {}) {
  return (
    <IllustrationFrame size={size} viewBoxWidth={108} viewBoxHeight={84}>
      <G strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round">
        <Circle cx={76} cy={27} r={20} fill="#F5B742" />
        <Path d="M4 73h100" fill="none" stroke="#FFF6E6" strokeWidth={2.3} />
        <Path d="M28 34h51v39H28Z" fill="#FFF6E6" stroke="#101A2E" />
        <Path d="M79 34l14 11v28H79Z" fill="#4CC9D6" stroke="#101A2E" />
        <Path d="M15 40 47 14l34 25-2 6H17Z" fill="#D96B43" stroke="#101A2E" />
        <Path d="m47 14 16 0 33 30-17 1Z" fill="#F5B742" stroke="#101A2E" />
        <Path d="m21 38 26-20m6 4 19 15" fill="none" stroke="#FFF6E6" strokeWidth={1.5} />
        <Rect x={35} y={48} width={20} height={15} rx={1.3} fill="#5CA4E8" stroke="#101A2E" />
        <Path d="M36 52h18m-18 5h18m-9-8v13" fill="none" stroke="#062F3A" strokeWidth={1.4} />
        <Path d="M62 73V54a7 7 0 0 1 14 0v19Z" fill="#0B6B7A" stroke="#101A2E" />
        <Circle cx={71} cy={62} r={1.6} fill="#F5B742" />
        <Path d="m80 52 8 5v8l-8-5Z" fill="#FFF6E6" stroke="#101A2E" strokeWidth={1.4} />
        <G transform="translate(7 43) scale(0.51)">
          <Path d="M18 37c-2-15-10-19-17-21 0 10 6 16 17 21Z" fill="#4FA353" stroke="#101A2E" />
          <Path d="M19 30c-1-13 5-22 14-26 1 13-3 22-14 26Z" fill="#4FA353" stroke="#101A2E" />
          <Path d="M20 41c1-11 9-17 18-17-2 11-9 16-18 17Z" fill="#4FA353" stroke="#101A2E" />
          <Path d="M20 43c-3-11-1-19 5-27" fill="none" stroke="#062F3A" strokeWidth={1.4} />
          <Circle cx={10} cy={27} r={3.2} fill="#F5B742" stroke="#101A2E" strokeWidth={1.2} />
          <Circle cx={29} cy={33} r={3.2} fill="#F5B742" stroke="#101A2E" strokeWidth={1.2} />
          <Path d="M7 42h27l-4 16H11Z" fill="#D96B43" stroke="#101A2E" />
          <Rect x={6} y={40} width={29} height={5} rx={2} fill="#FFF6E6" stroke="#101A2E" />
        </G>
      </G>
    </IllustrationFrame>
  );
}

/** module-chores-scene. Folded linens, spray bottle and a daylight glint. */
export function A06({ size = 80 }: HouseholdIllustrationProps = {}) {
  return (
    <IllustrationFrame size={size} viewBoxWidth={80} viewBoxHeight={80}>
      <G strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M8 67V45a27 27 0 0 1 54 0v22Z" fill="#4CC9D6" />
        <Path d="M9 56q3-5 9-5h43q5 0 5 5v8a6 6 0 0 1-6 6H16a8 8 0 0 1-8-8Z" fill="#0B6B7A" stroke="#101A2E" />
        <Path d="M6 48a7 7 0 0 1 7-7h40v14H13a7 7 0 0 1-7-7Z" fill="#FFF6E6" stroke="#101A2E" />
        <Path d="M12 38a6 6 0 0 1 6-6h34v13H18a6 6 0 0 1-6-7Z" fill="#5CA4E8" stroke="#101A2E" />
        <Path d="M19 36h24M14 49h30M14 62h33" fill="none" stroke="#062F3A" strokeWidth={1.45} />
        <Path d="M17 66h31" fill="none" stroke="#4CC9D6" strokeWidth={1.35} />
        <Path d="M59 30v-5h9v5c0 3 7 10 7 15v20a5 5 0 0 1-5 5H56a5 5 0 0 1-5-5V47c0-8 8-12 8-17Z" fill="#4CC9D6" stroke="#101A2E" />
        <Path d="M56 20h7l5-4h8v6h-6v5H56Z" fill="#F5B742" stroke="#101A2E" />
        <Rect x={56} y={48} width={14} height={13} rx={2} fill="#FFF6E6" stroke="#101A2E" />
        <Path d="M60 56h6" fill="none" stroke="#0B6B7A" strokeWidth={1.6} />
        <G transform="translate(31 11) scale(1)">
          <Path d="M0 6h12M6 0v12" fill="none" stroke="#F5B742" strokeWidth={2.4} />
        </G>
      </G>
    </IllustrationFrame>
  );
}

/** module-expenses-scene. Paper receipt tucked behind a marigold peso pouch. */
export function A07({ size = 80 }: HouseholdIllustrationProps = {}) {
  return (
    <IllustrationFrame size={size} viewBoxWidth={80} viewBoxHeight={80}>
      <G strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <Circle cx={45} cy={40} r={30} fill="#F5B742" />
        <G transform="translate(17 9) scale(0.92)">
          <G transform="rotate(-13 19 24)">
            <Path d="M0 1h39v51l-6-4-7 4-6-4-7 4-6-4-7 4Z" fill="#FFF6E6" stroke="#101A2E" />
            <Path d="M8 10h17M8 18h23M8 26h12M24 26h7M8 34h9" fill="none" stroke="#0B6B7A" strokeWidth={1.85} />
          </G>
        </G>
        <Path d="M33 43h34a6 6 0 0 1 6 6v14a9 9 0 0 1-9 9H36a9 9 0 0 1-9-9V49a6 6 0 0 1 6-6Z" fill="#D96B43" stroke="#101A2E" />
        <Path d="M32 44h36l-5 13H37Z" fill="#F5B742" stroke="#101A2E" />
        <Path d="M36 64h28" fill="none" stroke="#FFF6E6" strokeWidth={1.45} />
        <G transform="translate(45 48) scale(0.72)">
          <Path d="M2 18V1h6a4.8 4.8 0 0 1 0 9.6H2M0 4.5h14M0 8h14" fill="none" stroke="#101A2E" strokeWidth={1.75} />
        </G>
        <Path d="m15 65 7-3m-5 7 6-2" fill="none" stroke="#0B6B7A" strokeWidth={1.5} />
      </G>
    </IllustrationFrame>
  );
}

/** module-pantry-scene. Woven bayong with leafy produce, eggs and a soy bottle. */
export function A08({ size = 80 }: HouseholdIllustrationProps = {}) {
  return (
    <IllustrationFrame size={size} viewBoxWidth={80} viewBoxHeight={80}>
      <G strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <Circle cx={37} cy={39} r={29} fill="#4CC9D6" />
        <G transform="translate(7 12) scale(0.95)">
          <Path d="M16 31C6 27 1 21 1 11c9 0 15 6 15 20Z" fill="#4FA353" stroke="#101A2E" />
          <Path d="M17 29C13 14 17 5 26 1c3 12 0 21-9 28Z" fill="#4FA353" stroke="#101A2E" />
          <Path d="M18 33c4-10 11-13 19-12-3 8-9 13-19 12Z" fill="#4CC9D6" stroke="#101A2E" />
          <Path d="M17 42c0-10 1-20 5-30" fill="none" stroke="#062F3A" strokeWidth={1.45} />
        </G>
        <Path d="M56 13h10v12l5 8v20H51V33l5-8Z" fill="#0B6B7A" stroke="#101A2E" />
        <Rect x={55} y={8} width={12} height={7} rx={2} fill="#D96B43" stroke="#101A2E" />
        <Rect x={51} y={35} width={20} height={10} rx={1.2} fill="#FFF6E6" stroke="#101A2E" />
        <Path d="M56 40h10" fill="none" stroke="#062F3A" strokeWidth={1.4} />
        <Path d="M32 43c-3-9 2-19 7-19 6 0 11 12 7 19Z" fill="#FFF6E6" stroke="#101A2E" />
        <Path d="M40 46c-2-8 4-16 9-15 5 1 8 8 6 15Z" fill="#F5B742" stroke="#101A2E" />
        <G transform="translate(4 0) scale(0.93)">
          <Path d="M17 43V27c0-10 16-10 16 0v17M43 44V26c0-10 16-10 16 0v16" fill="none" stroke="#101A2E" strokeWidth={4} />
          <Path d="M17 38V27c0-10 16-10 16 0v12M43 40V26c0-10 16-10 16 0v12" fill="none" stroke="#F5B742" strokeWidth={2} />
          <Path d="M4 40h66l-7 31a9 9 0 0 1-9 7H21a9 9 0 0 1-9-7Z" fill="#F5B742" stroke="#101A2E" />
          <Path d="M10 62h54l-2 9q-2 6-9 6H21q-8-1-9-7Z" fill="#D96B43" />
          <Path d="M10 53h56M12 61h52M14 69h48m-47-21 10 5-10 8 13 8-9 6m15-27 10 5-10 8 11 8-9 7m16-28 10 5-10 8 10 8" fill="none" stroke="#062F3A" strokeWidth={1.45} />
          <Rect x={4} y={38} width={66} height={8} rx={3} fill="#FFF6E6" stroke="#101A2E" />
        </G>
      </G>
    </IllustrationFrame>
  );
}

/** module-kids-scene. School notebook and books beside a baunan lunchbox. Use only in the child profile and Home contexts. */
export function A09({ size = 80 }: HouseholdIllustrationProps = {}) {
  return (
    <IllustrationFrame size={size} viewBoxWidth={80} viewBoxHeight={80}>
      <G strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <Circle cx={37} cy={40} r={28} fill="#5CA4E8" />
        <Path d="M10 56h43v12H11a6 6 0 0 1-1-12Z" fill="#8C6DD7" stroke="#101A2E" />
        <Path d="M16 58h40v8H16a4 4 0 0 1 0-8Z" fill="#FFF6E6" stroke="#101A2E" strokeWidth={1.6} />
        <Path d="M15 45h38v13H15a6.5 6.5 0 0 1 0-13Z" fill="#0B6B7A" stroke="#101A2E" />
        <Path d="M18 48h38v7H18a3.5 3.5 0 0 1 0-7Z" fill="#FFF6E6" stroke="#101A2E" strokeWidth={1.4} />
        <G transform="translate(16 10) scale(1)">
          <G transform="rotate(-12 12 26)">
            <Rect x={0} y={0} width={29} height={39} rx={4} fill="#5CA4E8" stroke="#101A2E" />
            <Rect x={8} y={8} width={16} height={9} rx={2} fill="#FFF6E6" stroke="#101A2E" />
            <Path d="M5 4v31m6-22h9" fill="none" stroke="#0B6B7A" strokeWidth={1.35} />
          </G>
        </G>
        <Path d="M39 47h35v14a7 7 0 0 1-7 7H46a7 7 0 0 1-7-7Z" fill="#4CC9D6" stroke="#101A2E" />
        <Rect x={38} y={42} width={37} height={10} rx={4} fill="#F5B742" stroke="#101A2E" />
        <Rect x={52} y={49} width={9} height={7} rx={1.8} fill="#FFF6E6" stroke="#101A2E" />
        <Path d="M50 41v-5q0-2 2-2h9q2 0 2 2v5Z" fill="#FFF6E6" stroke="#101A2E" strokeWidth={1.7} />
      </G>
    </IllustrationFrame>
  );
}

/** module-helpers-scene. Two adult silhouettes at an open door, paired with a household access card. */
export function A10({ size = 80 }: HouseholdIllustrationProps = {}) {
  return (
    <IllustrationFrame size={size} viewBoxWidth={80} viewBoxHeight={80}>
      <G strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <Circle cx={45} cy={38} r={27} fill="#8C6DD7" />
        <Path d="M16 69V32a20 20 0 0 1 40 0v37Z" fill="#FFF6E6" stroke="#101A2E" />
        <Path d="M49 16 63 24v39l-14 6Z" fill="#D96B43" stroke="#101A2E" />
        <Circle cx={58} cy={43} r={1.7} fill="#FFF6E6" stroke="#101A2E" strokeWidth={1.1} />
        <Path d="M19 48q1-6 6-8v-5q0-7 6-7t6 7v5q8 3 8 10v14H19Z" fill="#0B6B7A" />
        <Path d="M9 65v-9q0-6 7-9v-4a6 6 0 0 1 12 0v4q7 3 7 9v9Z" fill="#5CA4E8" stroke="#101A2E" strokeWidth={1.65} />
        <Path d="M9 69h57" fill="none" stroke="#101A2E" strokeWidth={2} />
        <G transform="translate(48 52) scale(1)">
          <G transform="rotate(10 12 9)">
            <Rect x={0} y={0} width={25} height={17} rx={3} fill="#F5B742" stroke="#101A2E" />
            <Circle cx={7} cy={7} r={2} fill="#101A2E" />
            <Path d="M12 7h7m-7 4h5" fill="none" stroke="#062F3A" strokeWidth={1.4} />
          </G>
        </G>
      </G>
    </IllustrationFrame>
  );
}

/** avatar-editorial-01. Decorative adult portrait variant. Pair with the person’s real display name and retain the initials fallback. */
export function A11({ size = 48 }: HouseholdIllustrationProps = {}) {
  return (
    <IllustrationFrame size={size} viewBoxWidth={64} viewBoxHeight={64}>
      <G strokeWidth={1.65} strokeLinecap="round" strokeLinejoin="round">
        <Circle cx={32} cy={32} r={29} fill="#4CC9D6" />
        <Path d="M8 48c3-6 9-8 18-10h12c8 2 15 5 18 10a29 29 0 0 1-48 0Z" fill="#0B6B7A" stroke="#101A2E" strokeWidth={1.55} />
        <Path d="M27 33h12v8l2 2-7 7-10-7 3-3Z" fill="#D96B43" stroke="#101A2E" strokeWidth={1.5} />
        <Path d="M21 21c0-13 22-13 24 1l-2 7 2 3-3 2c-1 5-5 8-9 7-7-1-12-8-12-20Z" fill="#D96B43" stroke="#101A2E" strokeWidth={1.55} />
        <Path d="M27 28c-4-2-7 0-6 4-4-3-5-8-4-13 0-6 4-10 9-12 9-4 18 0 19 9l-5 3c-2 0-6-3-8-5-1 6-3 10-5 14Z" fill="#101A2E" />
        <Circle cx={38.5} cy={25.5} r={0.85} fill="#101A2E" />
        <Path d="M38 35h3m-22 11 6 4m16-4 4 4" fill="none" stroke="#062F3A" strokeWidth={1.25} />
        <Circle cx={23} cy={32} r={1.4} fill="#F5B742" />
        <Path d="M21 15q5-6 12-5" fill="none" stroke="#0B6B7A" strokeWidth={1.3} />
      </G>
    </IllustrationFrame>
  );
}

/** avatar-editorial-02. Decorative adult portrait variant. Pair with the person’s real display name and retain the initials fallback. */
export function A12({ size = 48 }: HouseholdIllustrationProps = {}) {
  return (
    <IllustrationFrame size={size} viewBoxWidth={64} viewBoxHeight={64}>
      <G strokeWidth={1.65} strokeLinecap="round" strokeLinejoin="round">
        <Circle cx={32} cy={32} r={29} fill="#F5B742" />
        <Path d="M8 48c3-6 9-8 18-10h12c8 2 15 5 18 10a29 29 0 0 1-48 0Z" fill="#8C6DD7" stroke="#101A2E" strokeWidth={1.55} />
        <Path d="M24 34h12v10l-5 5-12-5 5-4Z" fill="#FFF6E6" stroke="#101A2E" strokeWidth={1.5} />
        <Path d="M18 24c0-9 6-13 12-13s12 4 13 11l2 6-3 2c0 7-4 11-9 11-7-1-12-8-15-17Z" fill="#FFF6E6" stroke="#101A2E" strokeWidth={1.55} />
        <Path d="M18 32c-3-3-4-7-3-11 0-3 1-6 3-8 3-6 10-8 17-5 5 2 7 5 7 10-6 1-12-1-15-4-1 6-3 8-6 9l1 6Z" fill="#101A2E" />
        <Path d="M25 24h4m4 0h4m4 1h1" fill="none" stroke="#101A2E" strokeWidth={1.35} />
        <Rect x={27} y={23} width={6} height={5} rx={1.4} fill="none" stroke="#101A2E" strokeWidth={1.15} />
        <Rect x={35} y={23} width={6} height={5} rx={1.4} fill="none" stroke="#101A2E" strokeWidth={1.15} />
        <Path d="M36 34h4m-20 11 7 8m9-9-5 8" fill="none" stroke="#062F3A" strokeWidth={1.2} />
      </G>
    </IllustrationFrame>
  );
}

/** avatar-editorial-03. Decorative adult portrait variant. Pair with the person’s real display name and retain the initials fallback. */
export function A13({ size = 48 }: HouseholdIllustrationProps = {}) {
  return (
    <IllustrationFrame size={size} viewBoxWidth={64} viewBoxHeight={64}>
      <G strokeWidth={1.65} strokeLinecap="round" strokeLinejoin="round">
        <Circle cx={32} cy={32} r={29} fill="#5CA4E8" />
        <Path d="M8 48c3-6 9-8 18-10h12c8 2 15 5 18 10a29 29 0 0 1-48 0Z" fill="#FFF6E6" stroke="#101A2E" strokeWidth={1.55} />
        <Path d="M30 33h11l-1 8 3 2-8 5-7-3 2-4Z" fill="#F5B742" stroke="#101A2E" strokeWidth={1.5} />
        <Path d="M22 21c1-10 12-13 19-7 5 4 5 8 3 15l-1 5c-2 6-6 8-11 7-6-1-9-5-10-11l-3-3Z" fill="#F5B742" stroke="#101A2E" strokeWidth={1.55} />
        <Path d="M20 28c-4-4-4-9-2-10-2-5 1-8 5-8 1-3 5-4 8-2 4-2 9 0 11 3 4 0 6 4 5 8l-2 8-3-2-1-8c-5 2-12 2-16-2-1 4-2 7-5 10Z" fill="#101A2E" />
        <Path d="M24 23q2-1 4 0m2 11 4 1m-14 13q10 10 21 7" fill="none" stroke="#101A2E" strokeWidth={1.2} />
        <Circle cx={27} cy={26} r={0.85} fill="#101A2E" />
        <Circle cx={42} cy={33} r={1.35} fill="#D96B43" />
      </G>
    </IllustrationFrame>
  );
}

/** avatar-editorial-04. Decorative adult portrait variant. Pair with the person’s real display name and retain the initials fallback. */
export function A14({ size = 48 }: HouseholdIllustrationProps = {}) {
  return (
    <IllustrationFrame size={size} viewBoxWidth={64} viewBoxHeight={64}>
      <G strokeWidth={1.65} strokeLinecap="round" strokeLinejoin="round">
        <Circle cx={32} cy={32} r={29} fill="#8C6DD7" />
        <Path d="M15 53a27 27 0 0 0 34 2l-3-11q-2-8-15-12-13 4-15 12Z" fill="#101A2E" />
        <Path d="M8 48c3-6 9-8 18-10h12c8 2 15 5 18 10a29 29 0 0 1-48 0Z" fill="#0B6B7A" stroke="#101A2E" strokeWidth={1.55} />
        <Path d="M25 34h12v8l5 2q-6 8-11 8-6-2-11-7l5-4Z" fill="#FFF6E6" stroke="#101A2E" strokeWidth={1.5} />
        <Path d="M20 22c2-9 8-13 14-12 10 0 11 9 11 16l3 4-4 2c-1 7-5 10-11 9-10-1-13-9-13-19Z" fill="#FFF6E6" stroke="#101A2E" strokeWidth={1.55} />
        <Path d="M21 45c-6-1-7-9-6-14-4-9 0-19 8-23 7-4 18-3 22 7 1 2 2 5 1 8-8-1-13-6-17-10 0 6-2 10-7 14l2 5Z" fill="#101A2E" />
        <Path d="M38 24h4m-1 11 3-1M18 23c1-6 5-10 8-12" fill="none" stroke="#0B6B7A" strokeWidth={1.25} />
        <Circle cx={41} cy={27} r={0.9} fill="#101A2E" />
        <Circle cx={23} cy={33} r={1.9} fill="#F5B742" stroke="#101A2E" strokeWidth={1} />
      </G>
    </IllustrationFrame>
  );
}

/** avatar-editorial-05. Decorative adult portrait variant. Pair with the person’s real display name and retain the initials fallback. */
export function A15({ size = 48 }: HouseholdIllustrationProps = {}) {
  return (
    <IllustrationFrame size={size} viewBoxWidth={64} viewBoxHeight={64}>
      <G strokeWidth={1.65} strokeLinecap="round" strokeLinejoin="round">
        <Circle cx={32} cy={32} r={29} fill="#FFF6E6" />
        <Path d="M8 48c3-6 9-8 18-10h12c8 2 15 5 18 10a29 29 0 0 1-48 0Z" fill="#5CA4E8" stroke="#101A2E" strokeWidth={1.55} />
        <Path d="M23 33h13v8l5 3-7 6-12-5 1-5Z" fill="#D96B43" stroke="#101A2E" strokeWidth={1.5} />
        <Path d="M18 20c1-11 17-15 23-6 4 4 3 8 3 11l3 5-4 2c-1 6-5 10-11 9-9-1-14-12-14-21Z" fill="#D96B43" stroke="#101A2E" strokeWidth={1.55} />
        <Path d="M22 32c-5 0-6-4-8-10-2-6 4-11 9-12 2-4 7-4 11-2 6-1 12 3 11 8-3 2-13-1-17 1-3 3-3 5-4 8Z" fill="#101A2E" />
        <Path d="M38 30q4 0 6 2-1 7-6 9-7 1-10-3l1-5 4 3h4Z" fill="#101A2E" />
        <Circle cx={39} cy={25} r={0.88} fill="#101A2E" />
        <Path d="M35 22q3-1 6 0m-6 13h5" fill="none" stroke="#062F3A" strokeWidth={1.15} />
        <Path d="M25 45l5 7m12-7-5 7" fill="none" stroke="#062F3A" strokeWidth={1.2} />
      </G>
    </IllustrationFrame>
  );
}

/** avatar-editorial-06. Decorative adult portrait variant. Pair with the person’s real display name and retain the initials fallback. */
export function A16({ size = 48 }: HouseholdIllustrationProps = {}) {
  return (
    <IllustrationFrame size={size} viewBoxWidth={64} viewBoxHeight={64}>
      <G strokeWidth={1.65} strokeLinecap="round" strokeLinejoin="round">
        <Circle cx={32} cy={32} r={29} fill="#4FA353" />
        <Path d="M8 48c3-6 9-8 18-10h12c8 2 15 5 18 10a29 29 0 0 1-48 0Z" fill="#F5B742" stroke="#101A2E" strokeWidth={1.55} />
        <Path d="M24 34h12v7l5 3-8 7-11-6 2-5Z" fill="#FFF6E6" stroke="#101A2E" strokeWidth={1.5} />
        <Path d="M18 22c1-9 8-13 16-11 6 1 10 5 10 11l3 8-4 1q-2 10-9 10-11 0-15-12Z" fill="#FFF6E6" stroke="#101A2E" strokeWidth={1.55} />
        <Path d="M18 33c-5-4-8-11-6-17 2-7 8-10 16-9 8-3 15 2 17 9-4 4-15 4-21 0 0 5-2 8-4 10l2 5Z" fill="#101A2E" />
        <Path d="M14 20q6-7 12-8m4 1q6-2 10 0" fill="none" stroke="#4CC9D6" strokeWidth={1.35} />
        <Path d="M36 24h5m-4 11h4m-21 10 8 7m12-7-5 7" fill="none" stroke="#062F3A" strokeWidth={1.25} />
        <Circle cx={39} cy={27} r={0.85} fill="#101A2E" />
        <Circle cx={21} cy={32} r={1.5} fill="#D96B43" stroke="#101A2E" strokeWidth={0.95} />
      </G>
    </IllustrationFrame>
  );
}

/** pantry-cat-01-rice-grains. Rice / Grains category mark for a tinted 40pt tile or white surface. */
export function A17({ size = 40 }: HouseholdIllustrationProps = {}) {
  return (
    <IllustrationFrame size={size} viewBoxWidth={40} viewBoxHeight={40}>
      <G strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M6 22h28l-4 9q-2 4-7 4h-6q-5 0-7-4Z" fill="#F5B742" stroke="#101A2E" />
        <Path d="M8 22c2-5 6-7 10-7 3-5 11-4 14 7Z" fill="#FFF6E6" stroke="#101A2E" />
        <Path d="M16 19l2-2m4 1 2-2m2 4 2-1m-15 7h14" fill="none" stroke="#062F3A" strokeWidth={1.15} />
        <Path d="M20 11l1-5m5 4 3-3m-14 5-3-4" fill="none" stroke="#062F3A" strokeWidth={1.35} />
      </G>
    </IllustrationFrame>
  );
}

/** pantry-cat-02-condiments-oil. Condiments / Oil category mark for a tinted 40pt tile or white surface. */
export function A18({ size = 40 }: HouseholdIllustrationProps = {}) {
  return (
    <IllustrationFrame size={size} viewBoxWidth={40} viewBoxHeight={40}>
      <G strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M16 10h8v5c0 2 6 5 7 9v9q0 3-3 3H12q-3 0-3-3v-9c1-4 7-7 7-9Z" fill="#0B6B7A" stroke="#101A2E" />
        <Rect x={15} y={5} width={10} height={7} rx={1.5} fill="#FFF6E6" stroke="#101A2E" />
        <Rect x={9} y={23} width={22} height={9} rx={1} fill="#FFF6E6" stroke="#101A2E" />
        <Path d="M20 24.5c2 2 3 3 3 4a3 3 0 0 1-6 0c0-1 1-2 3-4Z" fill="#0B6B7A" />
      </G>
    </IllustrationFrame>
  );
}

/** pantry-cat-03-fresh-produce. Fresh / Produce category mark for a tinted 40pt tile or white surface. */
export function A19({ size = 40 }: HouseholdIllustrationProps = {}) {
  return (
    <IllustrationFrame size={size} viewBoxWidth={40} viewBoxHeight={40}>
      <G strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M20 15c-6-1-9-4-8-10 6 0 9 3 8 10Zm1 0c0-6 4-9 10-9-1 6-4 8-10 9Z" fill="#4FA353" stroke="#101A2E" />
        <Path d="M35 25a14 10 0 1 1-28 0 14 10 0 0 1 28 0Z" fill="#F5B742" stroke="#101A2E" />
        <Path d="M21 16v3m-10 7q1 4 4 5m11-9h.1m4 4h.1" fill="none" stroke="#062F3A" strokeWidth={1.5} />
      </G>
    </IllustrationFrame>
  );
}

/** pantry-cat-04-canned-dry. Canned / Dry goods category mark for a tinted 40pt tile or white surface. */
export function A20({ size = 40 }: HouseholdIllustrationProps = {}) {
  return (
    <IllustrationFrame size={size} viewBoxWidth={40} viewBoxHeight={40}>
      <G strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M9 11h22v20c0 3-5 5-11 5S9 34 9 31Z" fill="#5CA4E8" stroke="#101A2E" />
        <Ellipse cx={20} cy={11} rx={11} ry={4} fill="#FFF6E6" stroke="#101A2E" />
        <Path d="M10 19q10 6 20 0v10q-10 6-20 0Z" fill="#FFF6E6" />
        <Path d="m18 10 5 1m-8 13q5 2 10 0m-10 4q5 2 10 0" fill="none" stroke="#062F3A" strokeWidth={1.35} />
      </G>
    </IllustrationFrame>
  );
}

/** pantry-cat-05-cleaning. Cleaning category mark for a tinted 40pt tile or white surface. */
export function A21({ size = 40 }: HouseholdIllustrationProps = {}) {
  return (
    <IllustrationFrame size={size} viewBoxWidth={40} viewBoxHeight={40}>
      <G strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M15 16h12v4l4 6v7q0 3-3 3H14q-3 0-3-3v-7l4-6Z" fill="#4CC9D6" stroke="#101A2E" />
        <Path d="M14 10h6l6-4h7v5h-6v6H14Z" fill="#FFF6E6" stroke="#101A2E" />
        <Rect x={16} y={24} width={10} height={7} rx={1.4} fill="#FFF6E6" stroke="#101A2E" />
        <Path d="M7 8v6m-3-3h6" fill="none" stroke="#062F3A" strokeWidth={1.5} />
      </G>
    </IllustrationFrame>
  );
}

/** pantry-cat-06-laundry. Laundry category mark for a tinted 40pt tile or white surface. */
export function A22({ size = 40 }: HouseholdIllustrationProps = {}) {
  return (
    <IllustrationFrame size={size} viewBoxWidth={40} viewBoxHeight={40}>
      <G strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M8 23h21a5 5 0 0 1 5 5v5H9a5 5 0 0 1-1-10Z" fill="#8C6DD7" stroke="#101A2E" />
        <Path d="M13 14h18v10H12a5 5 0 0 1 1-10Z" fill="#FFF6E6" stroke="#101A2E" />
        <Path d="M16 6h16v9H15a4.5 4.5 0 0 1 1-9Z" fill="#8C6DD7" stroke="#101A2E" />
        <Path d="M16 10h11m-14 9h13m-16 9h18" fill="none" stroke="#062F3A" strokeWidth={1.25} />
      </G>
    </IllustrationFrame>
  );
}

/** pantry-cat-07-toiletries. Toiletries category mark for a tinted 40pt tile or white surface. */
export function A23({ size = 40 }: HouseholdIllustrationProps = {}) {
  return (
    <IllustrationFrame size={size} viewBoxWidth={40} viewBoxHeight={40}>
      <G strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M15 17h10c5 0 7 3 7 7v10H8V24c0-4 2-7 7-7Z" fill="#5CA4E8" stroke="#101A2E" />
        <Rect x={15} y={13} width={10} height={5} rx={1} fill="#FFF6E6" stroke="#101A2E" />
        <Path d="M20 13V7h10" fill="none" stroke="#062F3A" strokeWidth={2.5} />
        <Rect x={13} y={23} width={14} height={7} rx={1.5} fill="#FFF6E6" stroke="#101A2E" />
        <Path d="M17 26.5h6" fill="none" stroke="#062F3A" strokeWidth={1.25} />
      </G>
    </IllustrationFrame>
  );
}

/** pantry-cat-08-baby-kids. Baby / Kids category mark for a tinted 40pt tile or white surface. */
export function A24({ size = 40 }: HouseholdIllustrationProps = {}) {
  return (
    <IllustrationFrame size={size} viewBoxWidth={40} viewBoxHeight={40}>
      <G strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M14 13v-2c0-3 3-3 3-5 0-5 6-5 6 0 0 2 3 2 3 5v2Z" fill="#FFF6E6" stroke="#101A2E" />
        <Path d="M13 17h14l3 7v8q0 4-4 4H14q-4 0-4-4v-8Z" fill="#FFF6E6" stroke="#101A2E" />
        <Rect x={11} y={12} width={18} height={6} rx={2} fill="#D96B43" stroke="#101A2E" />
        <Path d="M15 24h5m-5 4h4m-4 4h5" fill="none" stroke="#062F3A" strokeWidth={1.4} />
      </G>
    </IllustrationFrame>
  );
}

/** pantry-cat-09-other. Other category mark for a tinted 40pt tile or white surface. */
export function A25({ size = 40 }: HouseholdIllustrationProps = {}) {
  return (
    <IllustrationFrame size={size} viewBoxWidth={40} viewBoxHeight={40}>
      <G strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M6 14h28l-3 20H9Z" fill="#FFF6E6" stroke="#101A2E" />
        <Rect x={5} y={9} width={30} height={8} rx={2.2} fill="#0B6B7A" stroke="#101A2E" />
        <Rect x={15} y={20} width={10} height={6} rx={1.2} fill="#0B6B7A" stroke="#101A2E" />
        <Path d="M18 23h4" fill="none" stroke="#FFF6E6" strokeWidth={1.3} />
      </G>
    </IllustrationFrame>
  );
}

/** state-all-clear-cup. Warm ceramic mug, folded cloth and sunlit calamansi foliage. */
export function A26({ size = 112 }: HouseholdIllustrationProps = {}) {
  return (
    <IllustrationFrame size={size} viewBoxWidth={112} viewBoxHeight={84}>
      <G strokeWidth={2.1} strokeLinecap="round" strokeLinejoin="round">
        <Circle cx={55} cy={32} r={22} fill="#F5B742" />
        <G transform="translate(75 12) scale(0.8)">
          <Path d="M16 31C6 27 1 21 1 11c9 0 15 6 15 20Z" fill="#4FA353" stroke="#101A2E" />
          <Path d="M17 29C13 14 17 5 26 1c3 12 0 21-9 28Z" fill="#4FA353" stroke="#101A2E" />
          <Path d="M18 33c4-10 11-13 19-12-3 8-9 13-19 12Z" fill="#4CC9D6" stroke="#101A2E" />
          <Path d="M17 42c0-10 1-20 5-30" fill="none" stroke="#062F3A" strokeWidth={1.45} />
        </G>
        <Circle cx={95} cy={28} r={3.7} fill="#D96B43" stroke="#101A2E" strokeWidth={1.3} />
        <Path d="M16 61q3-6 11-7h66l9 9-11 13H18q-8-2-6-8Z" fill="#4CC9D6" stroke="#101A2E" />
        <Path d="M15 67h82l-6 9H18q-7-2-3-9Z" fill="#0B6B7A" />
        <Path d="M21 70h60m-58 4h50" fill="none" stroke="#FFF6E6" strokeWidth={1.35} />
        <Path d="M73 31h10c16 0 14 22 0 23H72v-7h10c6 0 8-9 0-9h-9Z" fill="#FFF6E6" stroke="#101A2E" />
        <Path d="M34 26h43v25q-2 15-15 15H49q-14-1-15-15Z" fill="#FFF6E6" stroke="#101A2E" />
        <Path d="M35 42c10 3 27 4 41 0v10q-1 10-12 13H50q-11 0-15-12Z" fill="#4CC9D6" />
        <Ellipse cx={55.5} cy={26} rx={21.5} ry={6.5} fill="#FFFFFF" stroke="#101A2E" />
        <Ellipse cx={55.5} cy={28} rx={14} ry={3.2} fill="#0B6B7A" />
        <Path d="M43 47v4q1 5 5 7" fill="none" stroke="#FFFFFF" strokeWidth={1.9} />
        <Path d="M48 15c-4-3-4-6-1-10m10 9c5-4 5-8 2-11" fill="none" stroke="#0B6B7A" strokeWidth={1.5} />
      </G>
    </IllustrationFrame>
  );
}

/** state-empty-envelope. Warm receipt folder with a loose sheet and a paper clip. */
export function A27({ size = 104 }: HouseholdIllustrationProps = {}) {
  return (
    <IllustrationFrame size={size} viewBoxWidth={104} viewBoxHeight={80}>
      <G strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M18 59V41a30 30 0 0 1 30-30h15a24 24 0 0 1 24 24v24Z" fill="#4CC9D6" />
        <Path d="M13 33h29l7 7h34v29H13Z" fill="#D96B43" stroke="#101A2E" />
        <G transform="translate(38 11) scale(0.94)">
          <G transform="rotate(8 20 26)">
            <Path d="M0 1h39v51l-6-4-7 4-6-4-7 4-6-4-7 4Z" fill="#FFF6E6" stroke="#101A2E" />
            <Path d="M8 10h17M8 18h23M8 26h12M24 26h7M8 34h9" fill="none" stroke="#0B6B7A" strokeWidth={1.85} />
          </G>
        </G>
        <Path d="M12 49h80l-6 20a5 5 0 0 1-5 4H20a5 5 0 0 1-5-4Z" fill="#F5B742" stroke="#101A2E" />
        <Path d="M19 63h68l-1 6q-1 3-5 3H20q-4 0-5-4Z" fill="#D96B43" />
        <Path d="M34 58h24" fill="none" stroke="#062F3A" strokeWidth={1.55} />
        <Path d="M67 24V11c0-7 8-7 8 0v18c0 4-5 4-5 0V15" fill="none" stroke="#062F3A" strokeWidth={1.85} />
      </G>
    </IllustrationFrame>
  );
}

/** state-qr-welcome. Open daylit doorway with two phones and hands coordinating a scan. */
export function A28({ size = 120 }: HouseholdIllustrationProps = {}) {
  return (
    <IllustrationFrame size={size} viewBoxWidth={120} viewBoxHeight={88}>
      <G strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <Circle cx={82} cy={29} r={22} fill="#F5B742" />
        <Path d="M35 77V29a22 22 0 0 1 44 0v48Z" fill="#FFF6E6" stroke="#101A2E" />
        <Path d="M39 76V34a18 18 0 0 1 36 0v42Z" fill="#4CC9D6" />
        <Path d="M37 24 58 14v57l-21 6Z" fill="#D96B43" stroke="#101A2E" />
        <Path d="M42 27 53 22v43l-11 4Z" fill="none" stroke="#101A2E" strokeWidth={1.35} />
        <Circle cx={53} cy={47} r={1.5} fill="#F5B742" stroke="#101A2E" strokeWidth={1} />
        <Path d="M30 77h64" fill="none" stroke="#0B6B7A" strokeWidth={1.75} />
        <G transform="translate(21 29) scale(0.93)">
          <G transform="rotate(-19 12 18)">
            <Rect x={0} y={0} width={23} height={36} rx={4} fill="#0B6B7A" stroke="#101A2E" />
            <Rect x={3.5} y={4} width={16} height={25} rx={1.4} fill="#FFFFFF" />
            <Path d="M9 32h5" fill="none" stroke="#FFF6E6" strokeWidth={1.4} />
            <G transform="translate(4.7 8) scale(0.9)">
              <Path d="M1 5V1h4m5 0h4v4M1 10v4h4m9-4v4h-4" fill="none" stroke="#0B6B7A" strokeWidth={1.3} />
              <Rect x={4} y={4} width={3} height={3} fill="#101A2E" />
              <Rect x={9} y={4} width={2} height={2} fill="#101A2E" />
              <Rect x={4} y={9} width={2} height={2} fill="#101A2E" />
              <Path d="M8 8h3v3H8z" fill="#4CC9D6" />
            </G>
          </G>
        </G>
        <Path d="M6 66 16 52q4-5 8-2l7 7q2 3-2 4l-4-2 12 6q4 3 1 6l-7 6q-6 4-13-1Z" fill="#D96B43" stroke="#101A2E" strokeWidth={1.7} />
        <Path d="M6 65l11 10-4 6L3 71Z" fill="#0B6B7A" stroke="#101A2E" strokeWidth={1.5} />
        <G transform="translate(78 36) scale(0.96)">
          <G transform="rotate(17 12 18)">
            <Rect x={0} y={0} width={23} height={36} rx={4} fill="#8C6DD7" stroke="#101A2E" />
            <Rect x={3.5} y={4} width={16} height={25} rx={1.4} fill="#FFFFFF" />
            <Path d="M9 32h5" fill="none" stroke="#FFF6E6" strokeWidth={1.4} />
            <Rect x={5} y={7} width={13} height={19} rx={1} fill="#4CC9D6" />
            <G transform="translate(7 11) scale(0.62)">
              <Path d="M1 5V1h4m5 0h4v4M1 10v4h4m9-4v4h-4" fill="none" stroke="#0B6B7A" strokeWidth={1.3} />
              <Rect x={4} y={4} width={3} height={3} fill="#101A2E" />
              <Rect x={9} y={4} width={2} height={2} fill="#101A2E" />
              <Rect x={4} y={9} width={2} height={2} fill="#101A2E" />
              <Path d="M8 8h3v3H8z" fill="#4CC9D6" />
            </G>
          </G>
        </G>
        <Path d="m111 71-7-11q-3-3-7-1l-9 7q-4 3-1 5 1 1 6-2l-10 6q-3 3 0 6 8 6 14 1l5-3 9-3Z" fill="#F5B742" stroke="#101A2E" strokeWidth={1.65} />
        <Path d="m110 70 7 7-10 7-7-5Z" fill="#5CA4E8" stroke="#101A2E" strokeWidth={1.5} />
        <Path d="m67 31 6-3m-4 11 5-1" fill="none" stroke="#0B6B7A" strokeWidth={1.55} />
      </G>
    </IllustrationFrame>
  );
}

/** state-offline-cloud. Cloud above a house-shaped plug with an unplugged cord. */
export function A29({ size = 88 }: HouseholdIllustrationProps = {}) {
  return (
    <IllustrationFrame size={size} viewBoxWidth={88} viewBoxHeight={68}>
      <G strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M13 53V36a23 23 0 0 1 23-23h12a20 20 0 0 1 20 20v20Z" fill="#FFF6E6" />
        <G transform="translate(0 4) scale(1)">
          <Path d="M31 29h40a9 9 0 1 0-2-18 13 13 0 0 0-24-3c-7-2-13 2-13 8-7 1-7 13-1 13Z" fill="#4CC9D6" stroke="#101A2E" />
        </G>
        <Path d="M11 43 29 30l18 13-5 1v11a4 4 0 0 1-4 4H20a4 4 0 0 1-4-4V44Z" fill="#0B6B7A" stroke="#101A2E" />
        <Path d="M25 59v5m8-5v5" fill="none" stroke="#062F3A" strokeWidth={2.5} />
        <Path d="M20 46h7v7h-7Z" fill="#FFF6E6" />
        <Path d="M59 50h6a6 6 0 0 1 6 6v7h12M58 45l-4-3m3 12-5 3" fill="none" stroke="#062F3A" strokeWidth={2.05} />
      </G>
    </IllustrationFrame>
  );
}
