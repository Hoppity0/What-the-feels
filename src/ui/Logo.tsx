import React from 'react';
import { View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import { T } from './kit';
import { FACE, WTF, type Petal } from './logoPaths';
import { useTheme, WHEEL_INK } from './theme';

const Flower = ({ petals, cy, r }: { petals: Petal[]; cy: number; r: number }) => {
  const k = (r * 0.44) / 150;
  return (
    <>
      {petals.map((p) => <Path key={p.c} d={p.d} fill={p.c} stroke={p.c} strokeWidth={p.w} strokeLinejoin="round" />)}
      <Circle cx={512} cy={cy} r={r * 0.44 - 6} fill="#FFFFFF" />
      {[-1, 1].map((s) => (
        <G key={s}>
          <Ellipse cx={512 + s * 54 * k} cy={cy - 18 * k} rx={17 * k} ry={23 * k} fill={WHEEL_INK} />
          <Ellipse cx={512 + s * 98 * k} cy={cy + 28 * k} rx={22.5 * k} ry={14.4 * k} fill="#F67F75" opacity={0.55} />
        </G>
      ))}
      <Path d={`M${512 - 31 * k} ${cy + 22 * k}Q512 ${cy + 57.65 * k} ${512 + 31 * k} ${cy + 22 * k}`} fill="none" stroke={WHEEL_INK} strokeWidth={14 * k} strokeLinecap="round" />
    </>
  );
};

/** The full logo, with WTF standing on top of the wheel. Use it at 90 points or larger. */
export function Mark({ size }: { size: number }) {
  const t = useTheme();
  return (
    <Svg width={size} height={size} viewBox="40 24 944 944" accessibilityLabel="What The Feels">
      <Flower petals={WTF.petals} cy={607} r={350} />
      <Path d={WTF.letters} fill={t.ink} />
    </Svg>
  );
}

/** The wheel on its own, for small places where the letters would be too tiny to read. */
export const Face = ({ size }: { size: number }) => (
  <Svg width={size} height={size} viewBox="60 60 904 904"><Flower petals={FACE.petals} cy={524} r={430} /></Svg>
);

export const Logo = ({ size = 38 }: { size?: number }) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
    <Face size={size} />
    <T kind="voice" style={{ fontSize: size * 0.54, lineHeight: size, letterSpacing: -0.6 }}>What The Feels</T>
  </View>
);
