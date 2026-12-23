import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FEELING_IDS } from '../supabase/functions/companion/feelings';
import { allFeelings, CORES, getFeeling, moreFor, namesOf, pathOf, questionFor, startersFor } from '../src/wheel/feelings';
import { hit, labelAt, layout, transition } from '../src/wheel/layout';
import { matchFeelings } from '../src/wheel/match';

const names = (s: string) => matchFeelings(s).map((f) => f.name);

describe('feelings', () => {
  it('has a full wheel with unique ids and names', () => {
    expect(CORES).toHaveLength(7);
    expect(allFeelings()).toHaveLength(147);
    expect(new Set(allFeelings().map((f) => f.name)).size).toBe(147);
    for (const f of allFeelings()) expect(f.means.length).toBeGreaterThan(10);
  });
  it('knows where a feeling sits', () => {
    expect(pathOf('sadness.hurt.let-down').map((f) => f.name)).toEqual(['Sadness', 'Hurt', 'Let down']);
    expect(questionFor('sadness.hurt.let-down')).toBe('What hurt?');
    expect(namesOf(['sadness.hurt', 'fear.anxious', 'anger'])).toBe('Hurt, anxious and anger');
    expect(namesOf(['nope'])).toBe('');
  });
  it('always has something easy to ask, and never passes a verdict', () => {
    expect(questionFor('sadness.guilty.ashamed')).toBe('What are you feeling ashamed about?');
    expect(startersFor('sadness.guilty.ashamed')).toContain('Something I put off');
    for (const f of allFeelings()) {
      expect(startersFor(f.id)).toHaveLength(4);
      expect(moreFor(f.id)).toHaveLength(4);
      for (const q of [questionFor(f.id), ...moreFor(f.id)]) { expect(q.endsWith('?'), q).toBe(true); expect(q.split(' ').length, q).toBeLessThanOrEqual(12); }
      expect(f.means, f.name).not.toMatch(/\b(the problem is|your fault|you should|you failed)\b/i);
    }
  });
  it('keeps the relay list in step with the app', () => {
    expect(FEELING_IDS).toEqual(allFeelings().filter((f) => f.depth > 0).map((f) => f.id));
  });
});

describe('own words', () => {
  it('finds feelings in ordinary sentences', () => {
    expect(names("I'm so hurt and a bit left out")).toEqual(['Hurt', 'Excluded']);
    expect(names('stressed about work, exhausted')).toEqual(['Overwhelmed', 'Drained']);
    expect(names('I feel used')).toEqual(['Used']);
  });
  it('is not fooled by everyday uses or by "not"', () => {
    expect(names('I used to go there and I still do')).toEqual([]);
    expect(names("I'm not angry")).toEqual([]);
    expect(names('')).toEqual([]);
  });
});

describe('wheel geometry', () => {
  const states = [{}, ...CORES.flatMap((c) => [{ core: c.id }, ...c.children.map((m) => ({ core: c.id, mid: m.id }))])];
  it('always fills the circle once', () => {
    for (const s of states) {
      const total = [...layout(s).values()].filter((x) => x.depth === 0).reduce((n, x) => n + x.a1 - x.a0, 0);
      expect(total).toBeCloseTo(360, 6);
    }
  });
  it('selects what the label sits on, for every word in every state', () => {
    for (const s of states) for (const seg of layout(s).values()) {
      const p = labelAt(seg, 180);
      if (seg.r1 > seg.r0) expect(hit(p.x, p.y, 180, layout(s).values())).toBe(seg.id);
    }
  });
  it('keeps every labelled slice at least 44 points wide on a small phone', () => {
    const R = (320 - 24) / 2;
    for (const s of states) for (const seg of layout(s).values()) {
      if (!seg.label) continue;
      const r = ((seg.r0 + seg.r1) / 2) * R;
      expect((r * (seg.a1 - seg.a0) * Math.PI) / 180).toBeGreaterThan(44);
    }
  });
  it('opens smoothly: starts where it was, ends where it should, never spins right round', () => {
    for (const a of states) for (const b of states.slice(0, 14)) {
      const move = transition(a, b);
      const end = new Map(move(1).map((s) => [s.id, s]));
      const target = layout(b);
      for (const s of move(0)) if (end.has(s.id) && s.depth === 0) {
        const pivot = (b as any).core ?? (a as any).core;
        if (s.id === pivot) expect(Math.abs((s.a0 + s.a1) / 2 - (end.get(s.id)!.a0 + end.get(s.id)!.a1) / 2)).toBeLessThanOrEqual(180.001);
      }
      for (const [id, t] of target) if (t.r1 > t.r0) expect(end.get(id)!.r1).toBeCloseTo(t.r1, 6);
    }
  });
  it('treats the middle as "back"', () => { expect(hit(180, 180, 180, layout({}).values())).toBe('hub'); });
});

it('gives the app a stable id for each feeling', () => {
  expect(getFeeling('joy.proud.worthy')?.name).toBe('Worthy');
  expect(readFileSync('src/wheel/feelings.json', 'utf8')).toContain('sadness.low.hopeless');
});
