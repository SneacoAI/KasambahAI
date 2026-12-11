import { View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';

import { color } from '@/theme';

// Katuwang Seal (Concept C), copied path for path from the approved kit in
// assets/branding/svg/ (kasambahai-lockup-horizontal-color.svg). The wordmark is outlined
// Hanken Grotesk, so the mark never depends on font loading. Do not restyle, recolour or
// animate it; see assets/branding/README.md for the rules (clear space, 112px minimum width).
const CANOPY = 'M24 68 A44 44 0 0 1 68 24 L188 24 A44 44 0 0 1 232 68 L232 118.19 A8 8 0 0 1 220 125.12 L133 74.89 A10 10 0 0 0 123 74.89 L36 125.12 A8 8 0 0 1 24 118.19 Z';
const BODY = 'M24 166.66 A8 8 0 0 1 28 159.74 L123 104.89 A10 10 0 0 1 133 104.89 L228 159.74 A8 8 0 0 1 232 166.66 L232 188 A44 44 0 0 1 188 232 L161 232 A8 8 0 0 1 153 224 L153 179 A25 25 0 0 0 103 179 L103 224 A8 8 0 0 1 95 232 L68 232 A44 44 0 0 1 24 188 Z';
const WORDMARK = [
  'M227.6 146.4V124.1L269.2 80.2H292.9ZM213.6 175V80.2H231.1V175ZM272.3 175 242.4 127.3 255.5 115 293.2 175Z',
  'M341 175 339.7 164.9V132.7Q339.7 126.7 335.9 123.8Q332.2 120.9 325.8 120.9Q320.5 120.9 315 123Q309.5 125.1 305.3 128.9L296.7 117.3Q303.8 111.6 311.2 109.1Q318.6 106.6 327.2 106.6Q341 106.6 348.8 113.5Q356.5 120.5 356.5 132.7V175ZM320.8 176.4Q313.4 176.4 307.6 173.6Q301.9 170.9 298.5 165.9Q295.2 160.9 295.2 154.3Q295.2 148.5 297.6 144.3Q300 140.2 303.9 138Q307.3 136 311.4 135.2Q315.6 134.3 320.4 134.3H341.2V146.8H322.8Q320.6 146.8 318.5 147.2Q316.4 147.5 314.9 148.8Q313.6 149.7 312.9 151.1Q312.2 152.6 312.2 154.3Q312.2 158.1 315.2 160.4Q318.2 162.8 323.2 162.8Q327.7 162.8 331.4 160.8Q335.2 158.8 337.4 155.3Q339.7 151.9 339.7 147.4L344.2 156.4Q342.4 163.4 338.8 167.9Q335.2 172.3 330.6 174.3Q325.9 176.4 320.8 176.4Z',
  'M392.8 176.4Q385.4 176.4 379.8 174.2Q374.2 172 370.3 168.7Q366.5 165.5 364.1 162.5L375.7 152.4Q378 156.2 382.3 159.4Q386.6 162.6 393 162.6Q398 162.6 400.8 160.7Q403.6 158.7 403.6 155.7Q403.6 153.2 401.8 151.7Q400 150.1 397.1 149.1Q394.1 148.1 390.4 147.1Q386.6 146 382.5 144.7Q378.4 143.3 375 141.1Q371.6 138.8 369.5 135.3Q367.4 131.8 367.4 126.4Q367.4 117.6 374.3 112.1Q381.3 106.6 392.7 106.6Q400.7 106.6 407.3 109.8Q413.8 113 417.6 119L407.1 127.3Q404.7 123.3 400.7 121.3Q396.6 119.4 392.2 119.4Q388.2 119.4 385.7 120.9Q383.2 122.4 383.2 125Q383.2 126.7 384.3 127.9Q385.5 129.2 388.1 130.1Q390.8 130.9 395.2 132Q399.2 133 403.6 134.3Q407.9 135.7 411.7 138Q415.6 140.3 417.9 144.1Q420.2 147.9 420.2 153.8Q420.2 160.4 416.8 165.5Q413.4 170.6 407.3 173.5Q401.1 176.4 392.8 176.4Z',
  'M474.6 175 473.2 164.9V132.7Q473.2 126.7 469.5 123.8Q465.7 120.9 459.3 120.9Q454 120.9 448.5 123Q443 125.1 438.8 128.9L430.2 117.3Q437.3 111.6 444.7 109.1Q452.1 106.6 460.7 106.6Q474.6 106.6 482.3 113.5Q490.1 120.5 490.1 132.7V175ZM454.3 176.4Q447 176.4 441.2 173.6Q435.4 170.9 432.1 165.9Q428.7 160.9 428.7 154.3Q428.7 148.5 431.1 144.3Q433.5 140.2 437.4 138Q440.8 136 445 135.2Q449.1 134.3 453.9 134.3H474.7V146.8H456.4Q454.2 146.8 452.1 147.2Q450 147.5 448.5 148.8Q447.1 149.7 446.4 151.1Q445.7 152.6 445.7 154.3Q445.7 158.1 448.7 160.4Q451.7 162.8 456.8 162.8Q461.2 162.8 465 160.8Q468.7 158.8 471 155.3Q473.2 151.9 473.2 147.4L477.7 156.4Q475.9 163.4 472.3 167.9Q468.7 172.3 464.1 174.3Q459.5 176.4 454.3 176.4Z',
  'M503.7 175V108H520.7V125.4L517 128.2Q518 121.8 520.3 117.6Q522.6 113.4 525.8 111Q529 108.6 532.4 107.6Q535.9 106.6 539.3 106.6Q544.6 106.6 549.4 108.6Q554.1 110.5 557.7 115.3Q561.2 120.1 562.6 128.4L552.5 132Q554.5 122.5 558.4 116.9Q562.3 111.4 567.4 109Q572.5 106.6 578.2 106.6Q586.8 106.6 592.1 110.4Q597.4 114.2 599.9 120.1Q602.4 126 602.4 132.7V175H585.6V136.8Q585.6 131.8 584.3 128.3Q583 124.8 580.5 123Q578.1 121.3 574.1 121.3Q570 121.3 567.2 123.5Q564.3 125.6 562.9 130Q561.5 134.3 561.5 141.1V175H544.6V136.5Q544.6 128.9 541.8 125.1Q539 121.3 533.7 121.3Q529.5 121.3 526.6 123.5Q523.7 125.6 522.2 130Q520.7 134.3 520.7 141.1V175Z',
  'M652.2 176.4Q647.2 176.4 642.5 174.4Q637.8 172.4 634.2 167.7Q630.7 163 628.9 155.1L633 157V175H616.2V80.2H633V126L629.5 127.1Q630.7 120.2 634 115.6Q637.4 111.1 642.1 108.8Q646.9 106.6 652.2 106.6Q660.1 106.6 666.6 110.7Q673.1 114.9 676.9 122.6Q680.8 130.4 680.8 141.4Q680.8 151.3 677.4 159.3Q674 167.2 667.5 171.8Q661 176.4 652.2 176.4ZM647.6 160.9Q652.6 160.9 656.2 158.5Q659.8 156.1 661.8 151.7Q663.9 147.4 663.9 141.4Q663.9 135.4 661.8 131.1Q659.8 126.9 656.2 124.5Q652.6 122.1 647.6 122.1Q642.7 122.1 639.1 124.5Q635.5 126.9 633.5 131.2Q631.5 135.6 631.5 141.4Q631.5 147.3 633.5 151.6Q635.5 156 639.1 158.4Q642.7 160.9 647.6 160.9Z',
  'M733.9 175 732.6 164.9V132.7Q732.6 126.7 728.8 123.8Q725.1 120.9 718.7 120.9Q713.4 120.9 707.9 123Q702.4 125.1 698.2 128.9L689.6 117.3Q696.7 111.6 704.1 109.1Q711.5 106.6 720.1 106.6Q733.9 106.6 741.7 113.5Q749.4 120.5 749.4 132.7V175ZM713.7 176.4Q706.3 176.4 700.5 173.6Q694.8 170.9 691.4 165.9Q688.1 160.9 688.1 154.3Q688.1 148.5 690.5 144.3Q692.9 140.2 696.8 138Q700.2 136 704.3 135.2Q708.5 134.3 713.3 134.3H734.1V146.8H715.7Q713.5 146.8 711.4 147.2Q709.3 147.5 707.8 148.8Q706.5 149.7 705.8 151.1Q705.1 152.6 705.1 154.3Q705.1 158.1 708.1 160.4Q711.1 162.8 716.1 162.8Q720.6 162.8 724.3 160.8Q728.1 158.8 730.3 155.3Q732.6 151.9 732.6 147.4L737.1 156.4Q735.3 163.4 731.7 167.9Q728.1 172.3 723.5 174.3Q718.8 176.4 713.7 176.4Z',
  'M763 175V80.2H780V123.2L777.2 123.6Q778.9 117.5 782.4 113.7Q785.9 110 790.4 108.3Q795 106.6 799.6 106.6Q811 106.6 817.5 113.1Q824 119.5 824 131.2V175H807V137.5Q807 129 804 125.2Q801 121.3 794.6 121.3Q787.4 121.3 783.7 126.4Q780 131.6 780 142.9V175Z',
  'M829.8 175 866.7 80.2H877.4L914.1 175H899L872.1 100.3L845 175ZM851.6 153.9 855.8 141.5H888.2L892.8 153.9Z',
  'M925.3 175V80.2H939.2V175Z',
];

// The kit's 980×256 canvas carries its own margin. Cropped to the drawn seal and wordmark, the
// seal's left edge sits on the screen's text column; the layout's spacing provides clear space.
const LOCKUP_BOX = { x: 35.36, y: 61.44, width: 903.84, height: 133.12 };

/**
 * The horizontal lockup: seal plus KasambahAI wordmark. `height` is the seal's drawn height;
 * the width follows (about 190 wide at 28) and shrinks to fit a narrower column; the kit's
 * minimum for the lockup is 112px wide.
 */
export function BrandLockup({ height = 28 }: { height?: number }) {
  const { x, y, width: w, height: h } = LOCKUP_BOX;
  return (
    // Narrower than its natural width (zoom, a very small screen), it scales down to fit.
    // One named image. The drawing inside is hidden, or the web exposes it as a second, unnamed image.
    <View accessible accessibilityRole="image" accessibilityLabel="KasambahAI" style={{ width: (height * w) / h, maxWidth: '100%', aspectRatio: w / h }}>
      <View aria-hidden style={{ width: '100%', height: '100%' }}>
        <Svg width="100%" height="100%" viewBox={`${x} ${y} ${w} ${h}`}>
          <G transform="translate(20,46.08) scale(0.64)">
            <Path fill={color.primary} d={CANOPY} />
            <Path fill={color.primaryInk} d={BODY} />
          </G>
          {WORDMARK.map((d) => (
            <Path key={d.slice(0, 16)} fill={color.ink} d={d} />
          ))}
        </Svg>
      </View>
    </View>
  );
}

// The seal's paths span 24..232 on the kit's 256 grid (measured with getBBox); cropping to
// that square makes `size` the drawn size and puts the seal's edge on the layout's edge.
const SEAL_BOX = '24 24 208 208';

/**
 * The seal alone, for places that already name the app in words. Always decorative: hidden
 * from screen readers on the web (`aria-hidden`) and on iOS and Android.
 */
export function BrandSeal({ size = 40 }: { size?: number }) {
  return (
    <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width: size, height: size }}>
      <Svg width="100%" height="100%" viewBox={SEAL_BOX}>
        <Path fill={color.primary} d={CANOPY} />
        <Path fill={color.primaryInk} d={BODY} />
      </Svg>
    </View>
  );
}
