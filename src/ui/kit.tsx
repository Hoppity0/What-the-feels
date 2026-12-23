import React, { useEffect, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo, ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View,
  type StyleProp, type TextInputProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { getFeeling } from '../wheel/feelings';
import { fonts, mix, tinted, useTheme, useWide, WHEEL_INK } from './theme';

export { confirm, tell } from './dialog';

export type Kind = 'hero' | 'voice' | 'title' | 'body' | 'strong' | 'small' | 'own';

export function T({ kind = 'body', soft, center, style, children, ...rest }: {
  kind?: Kind; soft?: boolean; center?: boolean; style?: StyleProp<TextStyle>; children?: ReactNode;
  accessibilityRole?: 'header' | 'text' | 'alert'; accessibilityLiveRegion?: 'polite'; selectable?: boolean; numberOfLines?: number;
}) {
  const t = useTheme();
  return <Text {...rest} style={[type[kind], { color: soft ? t.soft : t.ink }, center && { textAlign: 'center' }, style]}>{children}</Text>;
}

export const type = StyleSheet.create({
  hero: { fontFamily: fonts.loud, fontSize: 42, lineHeight: 45, letterSpacing: -1.4 },
  voice: { fontFamily: fonts.loud, fontSize: 30, lineHeight: 35, letterSpacing: -0.8 },
  title: { fontFamily: fonts.strong, fontSize: 21, lineHeight: 27, letterSpacing: -0.35 },
  body: { fontFamily: fonts.text, fontSize: 16.5, lineHeight: 24 },
  strong: { fontFamily: fonts.strong, fontSize: 16.5, lineHeight: 24 },
  small: { fontFamily: fonts.text, fontSize: 14.5, lineHeight: 20 },
  own: { fontFamily: fonts.own, fontSize: 24, lineHeight: 32, letterSpacing: -0.2 },
});

export function Page({ children, color, scroll = true, top = true, footer, maxWidth = 600 }: {
  children: ReactNode; /** Exact background colour. */ color?: string; scroll?: boolean; top?: boolean; footer?: ReactNode; maxWidth?: number;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const pad: ViewStyle = { paddingTop: (top ? insets.top + (useWide() ? 44 : 20) : 4), paddingBottom: footer ? 24 : insets.bottom + 32, paddingHorizontal: 22 };
  const column: ViewStyle = { width: '100%', maxWidth, alignSelf: 'center' };
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1, backgroundColor: color ?? t.bg }}>
      {scroll
        ? <ScrollView contentContainerStyle={[pad, column, { flexGrow: 1 }]} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">{children}</ScrollView>
        : <View style={[pad, column, { flex: 1 }]}>{children}</View>}
      {footer ? <View style={[column, { paddingHorizontal: 22, paddingTop: 10, paddingBottom: insets.bottom + 16 }]}>{footer}</View> : null}
    </KeyboardAvoidingView>
  );
}

export function Button({ label, onPress, kind = 'main', busy, disabled, style }: {
  label: string; onPress: () => void; kind?: 'main' | 'quiet' | 'text' | 'danger'; busy?: boolean; disabled?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  const color = kind === 'main' ? t.onButton : kind === 'danger' ? t.danger : t.ink;
  return (
    <Pressable
      accessibilityRole="button" accessibilityState={{ disabled: !!disabled || !!busy, busy: !!busy }}
      disabled={disabled || busy} onPress={onPress}
      style={({ pressed }) => [
        s.button,
        kind === 'main' && { backgroundColor: t.button },
        (kind === 'quiet' || kind === 'danger') && { borderWidth: 1.5, borderColor: kind === 'danger' ? t.danger : t.ink },
        { opacity: disabled ? 0.3 : 1, transform: [{ scale: pressed ? 0.975 : 1 }] }, style,
      ]}
    >
      {busy ? <ActivityIndicator color={color} /> : <Text numberOfLines={1} adjustsFontSizeToFit style={[type.strong, { color, textAlign: 'center' }]}>{label}</Text>}
    </Pressable>
  );
}

/** The round "next" button, bottom right, where a thumb already is. */
export function Next({ onPress, label = 'Next', disabled, done }: { onPress: () => void; label?: string; disabled?: boolean; done?: boolean }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => ({ width: 62, height: 62, borderRadius: 31, backgroundColor: t.button, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.25 : 1, transform: [{ scale: pressed ? 0.94 : 1 }] })}>
      <Icon name={done ? 'tick' : 'forward'} color={t.onButton} size={26} />
    </Pressable>
  );
}

const paths = {
  back: 'M15 4.5 7.5 12l7.5 7.5', forward: 'M9 4.5 16.5 12 9 19.5', tick: 'M5 12.5 10 17.5 19.5 7',
  close: 'M6 6l12 12M18 6 6 18', plus: 'M12 5v14M5 12h14',
};
export const Icon = ({ name, color, size = 24, width = 2.6 }: { name: keyof typeof paths; color: string; size?: number; width?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24"><Path d={paths[name]} stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" fill="none" /></Svg>
);

export function IconButton({ name, label, onPress, disabled, color }: { name: keyof typeof paths; label: string; onPress: () => void; disabled?: boolean; color?: string }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} hitSlop={6}
      style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', opacity: disabled ? 0.25 : pressed ? 0.5 : 1 })}>
      <Icon name={name} color={color ?? t.ink} />
    </Pressable>
  );
}

const noOutline = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object) : null;

export function Field({ label, hint, error, style, ...rest }: TextInputProps & { label?: string; hint?: string; error?: string }) {
  const t = useTheme();
  const [focus, setFocus] = useState(false);
  return (
    <View style={{ gap: 8 }}>
      {label ? <T kind="strong">{label}</T> : null}
      <TextInput
        accessibilityLabel={label ?? rest.placeholder} placeholderTextColor={t.soft} selectionColor={t.dark ? '#7DB3F5' : t.ink} textAlignVertical={rest.multiline ? 'top' : 'center'}
        {...rest} onFocus={(e) => { setFocus(true); rest.onFocus?.(e); }} onBlur={(e) => { setFocus(false); rest.onBlur?.(e); }}
        style={[type.body, s.field, { backgroundColor: t.raised, color: t.ink, borderColor: error ? t.danger : focus ? t.ink : t.raised }, rest.multiline && { minHeight: 96, paddingTop: 15 }, noOutline, style]}
      />
      {error ? <T kind="small" accessibilityRole="alert" style={{ color: t.danger }}>{error}</T> : hint ? <T kind="small" soft>{hint}</T> : null}
    </View>
  );
}

/** A large, open place to answer, with no box around it. */
export function Answer({ style, ...rest }: TextInputProps) {
  const t = useTheme();
  return (
    <TextInput multiline scrollEnabled={false} textAlignVertical="top" selectionColor={t.ink} placeholderTextColor={mix(t.ink, t.bg, t.dark ? 0.45 : 0.38)} {...rest}
      style={[type.own, { color: t.ink, paddingVertical: 14, paddingHorizontal: 0, minHeight: 110, borderTopWidth: 2, borderTopColor: t.ink }, noOutline, style]} />
  );
}

/** Settings and lists sit together in one soft block, with hairlines between. */
export const Group = ({ children }: { children: ReactNode }) => {
  const t = useTheme();
  const rows = React.Children.toArray(children).filter(Boolean);
  return (
    <View style={{ backgroundColor: t.raised, borderRadius: 22, overflow: 'hidden' }}>
      {rows.map((r, i) => <View key={i} style={i ? { borderTopWidth: 1, borderTopColor: t.line, marginLeft: 18, paddingRight: 18 } : { paddingHorizontal: 18 }}>{r}</View>)}
    </View>
  );
};

export function Row({ title, detail, value, onPress, onToggle, danger }: {
  title: string; detail?: string; value?: boolean; onPress?: () => void; onToggle?: (v: boolean) => void; danger?: boolean;
}) {
  const t = useTheme();
  const body = (
    <View style={s.row}>
      <View style={{ flex: 1, gap: 2 }}>
        <T kind="strong" style={danger ? { color: t.danger } : undefined}>{title}</T>
        {detail ? <T kind="small" soft>{detail}</T> : null}
      </View>
      {onToggle ? (
        <Switch accessibilityLabel={title} value={value} onValueChange={onToggle} ios_backgroundColor={t.line}
          trackColor={{ true: '#4FB486', false: t.line }} thumbColor="#FFFFFF" {...(Platform.OS === 'web' ? { activeThumbColor: '#FFFFFF' } as object : {})} />
      ) : onPress && !danger ? <Icon name="forward" color={t.soft} size={17} /> : null}
    </View>
  );
  return onPress ? <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.55 : 1 })}>{body}</Pressable> : body;
}

export function Choice({ label, on, onPress, tint, clear }: { label: string; on?: boolean; onPress: () => void; tint?: string; /** See-through, for coloured screens. */ clear?: boolean }) {
  const t = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!on }} onPress={onPress} hitSlop={3}
      style={({ pressed }) => [s.choice, {
        backgroundColor: tint ?? (on ? t.button : clear ? 'transparent' : t.card),
        borderColor: tint ?? (on || clear ? t.ink : t.line), transform: [{ scale: pressed ? 0.96 : 1 }],
      }]}>
      <Text style={[type.strong, { fontSize: 15.5, lineHeight: 21, color: tint ? WHEEL_INK : on ? t.onButton : t.ink }]}>{label}</Text>
    </Pressable>
  );
}

export function FeelingChip({ id, onPress }: { id: string; onPress: () => void }) {
  const f = getFeeling(id);
  if (!f) return null;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`Remove ${f.name}`} hitSlop={4} onPress={onPress}
      style={({ pressed }) => [s.choice, { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: f.color, borderColor: f.color, opacity: pressed ? 0.7 : 1 }]}>
      <Text style={[type.strong, { fontSize: 15.5, lineHeight: 21, color: WHEEL_INK }]}>{f.name}</Text>
      <Icon name="close" color={WHEEL_INK} size={15} width={3} />
    </Pressable>
  );
}

export const Wrap = ({ children, center }: { children: ReactNode; center?: boolean }) => (
  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 9, justifyContent: center ? 'center' : 'flex-start' }}>{children}</View>
);

/** Runs something that can fail, and keeps the message to show beside the button. */
export function useTask() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const run = async (work: () => Promise<unknown>) => {
    setBusy(true);
    setError(undefined);
    try { await work(); return true; } catch (e) {
      setError(e instanceof Error && e.message ? e.message : 'That did not work. Try again.');
      return false;
    } finally { setBusy(false); }
  };
  return { busy, error, run, clear: () => setError(undefined) };
}

export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReduced);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => sub.remove();
  }, []);
  return reduced;
}

export { tinted };

const s = StyleSheet.create({
  button: { minHeight: 56, borderRadius: 28, paddingHorizontal: 26, paddingVertical: 14, justifyContent: 'center' },
  field: { borderRadius: 18, borderWidth: 2, paddingHorizontal: 17, paddingVertical: 14, minHeight: 56 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 15, minHeight: 60 },
  choice: { borderRadius: 23, borderWidth: 1.5, paddingHorizontal: 16, paddingVertical: 11, minHeight: 46, justifyContent: 'center' },
});
