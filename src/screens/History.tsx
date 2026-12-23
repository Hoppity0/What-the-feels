import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useEntries } from '../data/store';
import type { Entry } from '../data/types';
import { useNavigation } from '../nav';
import { IconButton, Page, T } from '../ui/kit';
import { useTheme, useWide, WHEEL_INK } from '../ui/theme';
import { clock, dayKey, dayName } from '../ui/time';
import { coreOf, getFeeling, namesOf } from '../wheel/feelings';

export function History() {
  const nav = useNavigation();
  const wide = useWide();
  const entries = useEntries();
  const [month, setMonth] = useState(() => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), 1); });
  const [day, setDay] = useState<string>();

  const byDay = useMemo(() => {
    const m = new Map<string, Entry[]>();
    for (const e of entries) { const k = dayKey(e.at); m.set(k, [...(m.get(k) ?? []), e]); }
    return m;
  }, [entries]);
  const inMonth = entries.filter((e) => dayKey(e.at).startsWith(dayKey(month).slice(0, 7)));
  const shown = day ? byDay.get(day) ?? [] : inMonth;
  const groups = useMemo(() => {
    const g: [string, Entry[]][] = [];
    for (const e of shown) { const k = dayKey(e.at); const last = g[g.length - 1]; if (last?.[0] === k) last[1].push(e); else g.push([k, [e]]); }
    return g;
  }, [shown]);

  const move = (by: number) => { setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1)); setDay(undefined); };
  const isNow = dayKey(month).slice(0, 7) === dayKey(new Date()).slice(0, 7);

  if (!entries.length) {
    return (
      <Page>
        <T kind="voice" accessibilityRole="header">What you've felt</T>
        <T soft style={{ marginTop: 8 }}>Each feeling you log lands here, so you can look back at what you felt, when, and why. Start with the wheel.</T>
      </Page>
    );
  }
  const calendar = (
    <View style={wide ? { width: 380 } : undefined}>
      <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6 }}>
        <T kind="title" style={{ flex: 1 }}>{month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</T>
        <IconButton name="back" label="Previous month" onPress={() => move(-1)} />
        <IconButton name="forward" label="Next month" disabled={isNow} onPress={() => move(1)} />
      </View>
      <Month month={month} byDay={byDay} day={day} onDay={(d) => setDay(d === day ? undefined : d)} />
      {!day ? <Often entries={inMonth} /> : null}
    </View>
  );
  const list = (
    <View style={{ gap: 26, flex: wide ? 1 : undefined }}>
      {groups.map(([k, items]) => (
        <View key={k} style={{ gap: 4 }}>
          <T kind="title">{dayName(items[0].at)}</T>
          {items.map((e) => {
            const said = [e.about?.join(', '), e.why || e.talk?.[0]?.answer || e.journal].filter(Boolean).join('. ');
            return (
              <Pressable key={e.id} accessibilityRole="button" onPress={() => nav.navigate('Entry', { id: e.id })}
                style={({ pressed }) => ({ flexDirection: 'row', gap: 15, paddingVertical: 11, alignItems: 'center', opacity: pressed ? 0.55 : 1 })}>
                <Dot feelings={e.feelings} size={48} />
                <View style={{ flex: 1, gap: 1 }}>
                  <View style={{ flexDirection: 'row', gap: 10 }}><T kind="strong" style={{ flex: 1 }}>{namesOf(e.feelings)}</T><T soft kind="small" style={{ lineHeight: 24 }}>{clock(e.at)}</T></View>
                  {said ? <T kind="small" soft numberOfLines={2}>{said}</T> : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
      {!groups.length ? <T soft>{day ? 'Nothing logged on this day.' : 'Nothing logged this month.'}</T> : null}
    </View>
  );
  return (
    <Page maxWidth={wide ? 980 : 560}>
      <T kind="voice" accessibilityRole="header" style={{ marginBottom: 18 }}>What you've felt</T>
      <View style={wide ? { flexDirection: 'row', gap: 64 } : { gap: 28 }}>{calendar}{list}</View>
    </Page>
  );
}

function Month({ month, byDay, day, onDay }: { month: Date; byDay: Map<string, Entry[]>; day?: string; onDay: (d: string) => void }) {
  const t = useTheme();
  const blanks = (month.getDay() + 6) % 7; // weeks start on Monday
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const today = dayKey(new Date());
  const names = Array.from({ length: 7 }, (_, i) => new Date(2024, 0, 1 + i).toLocaleDateString(undefined, { weekday: 'narrow' }));
  const cell = { width: `${100 / 7}%` as const, height: 46, alignItems: 'center' as const, justifyContent: 'center' as const };
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
      {names.map((n, i) => <View key={`n${i}`} style={[cell, { height: 28 }]}><T kind="small" soft>{n}</T></View>)}
      {Array.from({ length: blanks }, (_, i) => <View key={`b${i}`} style={cell} />)}
      {Array.from({ length: days }, (_, i) => {
        const k = dayKey(new Date(month.getFullYear(), month.getMonth(), i + 1));
        const list = byDay.get(k);
        const feelings = list?.flatMap((e) => e.feelings) ?? [];
        return (
          <Pressable key={k} disabled={!list} onPress={() => onDay(k)} style={cell}
            accessibilityRole={list ? 'button' : undefined} accessibilityLabel={list ? `${i + 1}: ${namesOf([...new Set(feelings)])}` : `${i + 1}`}>
            {list ? <View style={{ position: 'absolute' }}><Dot feelings={feelings} size={42} ring={day === k ? t.ink : undefined} /></View> : null}
            <T kind={k === today ? 'strong' : 'body'} style={{ fontSize: 15, color: list ? WHEEL_INK : k === today ? t.ink : t.soft }}>{i + 1}</T>
          </Pressable>
        );
      })}
    </View>
  );
}

/** A small wheel of whatever was felt: one colour per core feeling, sized by how often. */
export function Dot({ feelings, size, ring }: { feelings: string[]; size: number; ring?: string }) {
  const count = new Map<string, number>();
  for (const f of feelings) { const c = coreOf(f)?.color; if (c) count.set(c, (count.get(c) ?? 0) + 1); }
  const total = [...count.values()].reduce((a, b) => a + b, 0) || 1;
  const r = size / 2 - 2;
  const c = size / 2;
  let a = -Math.PI / 2;
  return (
    <Svg width={size} height={size}>
      {count.size === 1 ? <Circle cx={c} cy={c} r={r} fill={[...count.keys()][0]} /> : [...count].map(([color, n]) => {
        const b = a + (n / total) * Math.PI * 2;
        const d = `M${c} ${c}L${c + r * Math.cos(a)} ${c + r * Math.sin(a)}A${r} ${r} 0 ${b - a > Math.PI ? 1 : 0} 1 ${c + r * Math.cos(b)} ${c + r * Math.sin(b)}Z`;
        a = b;
        return <Path key={color} d={d} fill={color} />;
      })}
      {ring ? <Circle cx={c} cy={c} r={size / 2 - 1} stroke={ring} strokeWidth={2} fill="none" /> : null}
    </Svg>
  );
}

/** Counted on the phone. It says what came up, and leaves the meaning to the person. */
function Often({ entries }: { entries: Entry[] }) {
  if (entries.length < 5) return null;
  const count = new Map<string, number>();
  for (const e of entries) for (const f of e.feelings) count.set(f, (count.get(f) ?? 0) + 1);
  const top = [...count].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).slice(0, 3);
  if (!top.length) return null;
  const parts = top.map(([f, n]) => `${getFeeling(f)?.name.toLowerCase()} ${n === 2 ? 'twice' : `${n} times`}`);
  return <T soft style={{ marginTop: 16 }}>{`This month you logged ${parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0]}.`}</T>;
}
