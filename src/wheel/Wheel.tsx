import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Text, View, type GestureResponderEvent } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { fonts, mix, useTheme, WHEEL_INK } from '../ui/theme';
import { useReducedMotion } from '../ui/kit';
import { getFeeling } from './feelings';
import { hit, HUB, labelAt, slicePath, transition, type Open } from './layout';

const DURATION = 620;
const ease = Easing.bezier(0.22, 0.8, 0.2, 1);

export function Wheel({ size, open, selected, onSelect, onBack }: {
  size: number; open: Open; selected?: string; onSelect: (id: string) => void; onBack: () => void;
}) {
  const t = useTheme();
  const reduced = useReducedMotion();
  const radius = size / 2;
  const [frame, setFrame] = useState(1);
  const previous = useRef<Open>(open);
  const [from, setFrom] = useState<Open>(open);

  // The wheel redraws itself from pure geometry on each frame, so opening a feeling
  // is one continuous movement and works the same on every platform.
  useEffect(() => {
    if (previous.current.core === open.core && previous.current.mid === open.mid) return;
    setFrom(previous.current);
    previous.current = open;
    if (reduced) { setFrame(1); return; }
    const began = Date.now();
    let handle = 0;
    setFrame(0);
    const tick = () => {
      const p = Math.min(1, (Date.now() - began) / DURATION);
      setFrame(ease(p));
      if (p < 1) handle = requestAnimationFrame(tick);
    };
    handle = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(handle); setFrame(1); };
  }, [open.core, open.mid, reduced]);

  const move = useMemo(() => transition(from, open), [from, open.core, open.mid]); // eslint-disable-line react-hooks/exhaustive-deps
  const segs = move(frame);
  const paper = '#FFFFFF';

  const touch = (e: GestureResponderEvent) => {
    const target = hit(e.nativeEvent.locationX, e.nativeEvent.locationY, radius, move(1));
    if (target === 'hub') onBack();
    else if (target) onSelect(target);
  };

  const breath = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduced) { breath.setValue(0.4); return; }
    // Four seconds in, six seconds out.
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(breath, { toValue: 1, duration: 4000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(breath, { toValue: 0, duration: 6000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [reduced, breath]);

  const hub = HUB * radius;
  return (
    <View
      style={{ width: size, height: size, alignSelf: 'center' }}
      pointerEvents="box-only"
      onStartShouldSetResponder={() => true}
      onResponderTerminationRequest={() => true}
      onResponderRelease={touch}
    >
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        {segs.map((s) => {
          const f = getFeeling(s.id)!;
          const chosen = s.id === selected;
          // Each ring out is a paler wash of the same pigment. Alternate slices differ slightly, like hand-mixed paint.
          const odd = Number(s.id.length % 2) * 0.06;
          const wash = s.depth === 0 ? 0 : (s.depth === 1 ? 0.24 : 0.46) + odd;
          let fill = mix(f.color, paper, wash * (1 - (chosen ? 1 : s.active)));
          if (s.dim) fill = mix(fill, t.bg, s.dim * (s.depth === 0 ? 0.5 : t.dark ? 0.04 : 0.15));
          return <Path key={s.id} d={slicePath(s, radius)} fill={fill} stroke={fill} strokeWidth={10} strokeLinejoin="round" />;
        })}
      </Svg>
      <Animated.View style={{
        position: 'absolute', left: radius - hub, top: radius - hub, width: hub * 2, height: hub * 2,
        transform: [{ scale: breath.interpolate({ inputRange: [0, 1], outputRange: [0.74, 0.94] }) }],
      }}>
        <Svg width={hub * 2} height={hub * 2}><Circle cx={hub} cy={hub} r={hub} fill={t.dark ? t.raised : open.core ? '#FFFFFF' : t.raised} /></Svg>
      </Animated.View>
      {open.core ? (
        <View accessible accessibilityRole="button" accessibilityLabel="Go back one step"
          style={{ position: 'absolute', left: radius - 26, top: radius - 26, width: 52, height: 52, alignItems: 'center', justifyContent: 'center' }}>
          <Svg width={22} height={22} viewBox="0 0 22 22"><Path d="M13.5 4.5 7 11l6.5 6.5" stroke={t.ink} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" fill="none" /></Svg>
        </View>
      ) : null}
      {segs.map((s) => {
        if (s.label < 0.05) return null;
        const f = getFeeling(s.id)!;
        const { x, y } = labelAt(s, radius);
        const r = ((s.r0 + s.r1) / 2) * radius;
        const width = Math.min(128, Math.max(48, 2 * r * Math.sin(Math.min(Math.PI / 2, ((s.a1 - s.a0) * Math.PI) / 360)) - 6));
        const base = s.depth === 0 && !open.core ? 18 : s.depth === 0 ? 14.5 : s.depth === 1 && !open.mid ? 16 : 14;
        const longest = Math.max(...f.name.split(/[ -]/).map((w) => w.length));
        const small = Math.max(0.82, Math.min(1, radius / 168));
        const fontSize = Math.min(base * small, (width / longest) * 1.9);
        return (
          <View key={s.id} accessible accessibilityRole="button" accessibilityLabel={f.name} accessibilityState={{ selected: s.id === selected }}
            style={{ position: 'absolute', left: x - width / 2, top: y - 22, width, height: 44, alignItems: 'center', justifyContent: 'center', opacity: s.label * s.label }}>
            <Text maxFontSizeMultiplier={1.15} style={{
              fontFamily: (s.depth === 0 && !open.core) || s.id === selected || s.active > 0.5 ? fonts.strong : fonts.text, letterSpacing: -0.2,
              fontSize, lineHeight: fontSize * 1.15, color: WHEEL_INK, textAlign: 'center',
            }}>{f.name}</Text>
          </View>
        );
      })}
    </View>
  );
}
