/* ============================================================
 * SpecGenerator tests — the 144-name seed becomes a real catalog.
 * Contract under test (Stage 6, commit 1):
 *   - exactly 144 derived specs, deterministic
 *   - every spec passes validateSpec (the GameFactory.validate
 *     equivalent of the new shell)
 *   - ids unique; every category has >= 4 specs and covers tiers 0..3
 *   - tier-0 params byte-match the seed specs the e2e suite grew on
 *   - narrative actually carries the child-facing Hebrew name
 * ============================================================ */

import { describe, expect, it } from 'vitest';
import { GAMES } from '../data/games';
import {
  SPEC_CATALOG,
  deriveSpecs,
  catalogForZone,
  catalogSpec,
  catalogMeta,
  KINDS_FOR_CATEGORY,
  ZONE_FOR_CATEGORY,
  variantFor,
} from '../content/SpecGenerator';
import { validateSpec, validateCatalog } from '../content/SpecValidator';
import { ZONES } from '../data/garden';

describe('SpecGenerator — the 144 catalog', () => {
  it('derives exactly 144 specs, deterministically', () => {
    expect(SPEC_CATALOG).toHaveLength(144);
    expect(deriveSpecs().specs).toEqual(deriveSpecs().specs); /* pure, no clock/random */
    expect(deriveSpecs().specs).toEqual([...SPEC_CATALOG]);
  });

  it('every one of the 144 passes validation (144/144, zero problems)', () => {
    expect(validateCatalog(SPEC_CATALOG)).toEqual({});
    for (const spec of SPEC_CATALOG) {
      expect(validateSpec(spec), spec.id).toBeNull();
    }
  });

  it('ids are unique across the whole catalog', () => {
    const ids = SPEC_CATALOG.map((s) => s.id);
    expect(new Set(ids).size).toBe(144);
  });

  it('every seed name titles exactly one spec (intro[0] opens with the name)', () => {
    for (const def of GAMES) {
      const hits = SPEC_CATALOG.filter((s) => s.narrative.intro[0].startsWith(def.name));
      expect(hits, def.name).toHaveLength(1);
    }
  });

  it('each category has 16 specs (>= 4 required) and covers tiers 0..3', () => {
    const meta = catalogMeta();
    expect(meta.total).toBe(144);
    for (const [cat, count] of Object.entries(meta.perCategory)) {
      expect(count, cat).toBe(16);
      expect(count).toBeGreaterThanOrEqual(4);
    }
    for (const cat of Object.keys(KINDS_FOR_CATEGORY) as Array<keyof typeof KINDS_FOR_CATEGORY>) {
      if (cat === 'numbers') continue; /* registry-only — the seeds carry its tiers */
      const tiers = new Set(SPEC_CATALOG.filter((s) => s.category === cat).map((s) => s.baseTier));
      expect([...tiers].sort(), cat).toEqual([0, 1, 2, 3]);
    }
  });

  it('uses exactly the 11 builder templates and the category->kind map', () => {
    const kinds = new Set(SPEC_CATALOG.map((s) => s.kind));
    expect(kinds.size).toBe(11);
    /* split categories: logic = sort-order(8) + sequence-echo(8),
       creativity = paint-fill(8) + open-create(8) — and BOTH kinds of
       a split category exist at every tier (2+2 within each tier's 4). */
    for (const cat of ['logic', 'creativity'] as const) {
      const [kindA, kindB] = KINDS_FOR_CATEGORY[cat];
      const specs = SPEC_CATALOG.filter((s) => s.category === cat);
      expect(specs.filter((s) => s.kind === kindA)).toHaveLength(8);
      expect(specs.filter((s) => s.kind === kindB)).toHaveLength(8);
      for (const tier of [0, 1, 2, 3]) {
        expect(specs.filter((s) => s.kind === kindA && s.baseTier === tier), `${cat}/${kindA}/t${tier}`).toHaveLength(2);
        expect(specs.filter((s) => s.kind === kindB && s.baseTier === tier), `${cat}/${kindB}/t${tier}`).toHaveLength(2);
      }
    }
  });

  it('each spec lives in the zone that hosts its category', () => {
    const zoneIds = new Set(ZONES.map((z) => z.id as string));
    for (const spec of SPEC_CATALOG) {
      expect(zoneIds.has(spec.zone), spec.id).toBe(true);
      expect(spec.zone, spec.id).toBe(ZONE_FOR_CATEGORY[spec.category]);
    }
    /* all 9 category zones host exactly 16; light-path hosts none of the 144 */
    expect(catalogForZone('light-path')).toHaveLength(0);
    /* stage 2: 'numbers' is a registry-ONLY category — its zone hosts
       hand-written seeds, never derived specs (the derivation matrix
       stays 9×16 because CATEGORY_ORDER excludes 'numbers') */
    expect(catalogForZone('numbers-square')).toHaveLength(0);
    for (const zone of Object.values(ZONE_FOR_CATEGORY)) {
      if (zone === 'numbers-square') continue; /* the registry-only category */
      expect(catalogForZone(zone), zone).toHaveLength(16);
    }
  });

  it('tier-0 params byte-match the seed specs (e2e ground stays still)', () => {
    const tier0 = (cat: string, kind: string) =>
      SPEC_CATALOG.find((s) => s.category === cat && s.kind === kind && s.baseTier === 0)!;
    expect(tier0('memory', 'memory-pairs').params).toEqual({ itemCount: 4, rounds: 1 });
    expect(tier0('logic', 'sequence-echo').params).toEqual({ rounds: 3 });
    expect(tier0('attention', 'find-target').params).toEqual({ itemCount: 5, speed: 1 });
    expect(tier0('logic', 'sort-order').params).toEqual({ itemCount: 4 });
    expect(tier0('spatial', 'match-shadow').params).toEqual({ itemCount: 4 });
    expect(tier0('language', 'letter-find').params).toEqual({ itemCount: 6, rounds: 5 });
    expect(tier0('emotion', 'emotion-name').params).toEqual({ rounds: 5 });
    expect(tier0('creativity', 'paint-fill').params).toEqual({ itemCount: 5 });
    expect(tier0('creativity', 'open-create').params).toEqual({ itemCount: 7 });
    expect(tier0('rhythm', 'rhythm-tap').params).toEqual({ rounds: 8, speed: 78 });
    expect(tier0('breath', 'breath-guide').params).toEqual({ itemCount: 3 });
  });

  it('open-endedness follows the template', () => {
    for (const spec of SPEC_CATALOG) {
      if (spec.kind === 'open-create' || spec.kind === 'paint-fill') expect(spec.openEnded, spec.id).toBe(true);
      else expect(spec.openEnded, spec.id).toBe(false);
    }
  });

  it('catalogSpec finds by id and miss returns undefined', () => {
    const first = SPEC_CATALOG[0];
    expect(catalogSpec(first.id)).toBe(first);
    expect(catalogSpec('nope-nope-nope')).toBeUndefined();
  });

  it('the validator rejects a corrupted spec', () => {
    const spec = JSON.parse(JSON.stringify(SPEC_CATALOG[0]));
    spec.baseTier = 9;
    spec.skills = [];
    spec.zone = 'nowhere';
    expect(validateSpec(spec)).toMatchObject(expect.any(String));
    expect(validateSpec(spec)).toContain('baseTier');
    expect(validateSpec(spec)).toContain('skills');
  });
});

describe('derived param spread — tiers feel different', () => {
  it('rhythm tempo climbs with tier (tier-0 stays at the seed 78)', () => {
    const speeds = [0, 1, 2, 3].map((t) => {
      const s = SPEC_CATALOG.find((x) => x.category === 'rhythm' && x.baseTier === t)!;
      return s.params.speed;
    });
    expect(speeds[0]).toBe(78); /* seed parity */
    expect(speeds).toEqual([78, 86, 94, 102]);
  });
});

describe('tier mechanic variants — a tier changes HOW, not just HOW MUCH (round C + round D)', () => {
  it('tier-0 never carries a variant (the e2e ground stays byte-still)', () => {
    for (const spec of SPEC_CATALOG.filter((s) => s.baseTier === 0)) {
      expect(spec.params.extra?.variant, spec.id).toBeUndefined();
    }
  });

  it('the eleven variant families sit exactly where the docs say', () => {
    const of = (kind: string, tier: number) =>
      SPEC_CATALOG.filter((s) => s.kind === kind && s.baseTier === tier);
    for (const t of [1, 2, 3]) {
      for (const s of of('memory-pairs', t)) expect(s.params.extra?.variant, s.id).toBe('wind');
      for (const s of of('letter-find', t)) expect(s.params.extra?.variant, s.id).toBe('first-sound');
      for (const s of of('sort-order', t)) expect(s.params.extra?.variant, s.id).toBe('descending');
      for (const s of of('emotion-name', t)) expect(s.params.extra?.variant, s.id).toBe('situation');
      /* round D — the remaining six engines joined */
      for (const s of of('breath-guide', t)) expect(s.params.extra?.variant, s.id).toBe('breath-cycle');
      for (const s of of('paint-fill', t)) expect(s.params.extra?.variant, s.id).toBe('wishes');
    }
    for (const t of [2, 3]) {
      for (const s of of('match-shadow', t)) expect(s.params.extra?.variant, s.id).toBe('rotated-shapes');
      for (const s of of('find-target', t)) expect(s.params.extra?.variant, s.id).toBe('dives');
      for (const s of of('rhythm-tap', t)) expect(s.params.extra?.variant, s.id).toBe('inner-pulse');
      for (const s of of('open-create', t)) expect(s.params.extra?.variant, s.id).toBe('mirror');
      for (const s of of('sequence-echo', t)) expect(s.params.extra?.variant, s.id).toBe('backward');
    }
    /* exactly 92 of the 144 play a genuinely different mechanic
       (round C: 50 on five engines; round D: +42 on the other six) */
    const carrying = SPEC_CATALOG.filter((s) => s.params.extra?.variant !== undefined);
    expect(carrying).toHaveLength(92);
  });

  it('each kind carries exactly its own variant — no cross-kind leakage', () => {
    const OWN: Record<string, string> = {
      'memory-pairs': 'wind',
      'letter-find': 'first-sound',
      'match-shadow': 'rotated-shapes',
      'sort-order': 'descending',
      'emotion-name': 'situation',
      'find-target': 'dives',
      'rhythm-tap': 'inner-pulse',
      'breath-guide': 'breath-cycle',
      'paint-fill': 'wishes',
      'open-create': 'mirror',
      'sequence-echo': 'backward',
    };
    for (const spec of SPEC_CATALOG) {
      const v = spec.params.extra?.variant;
      if (v === undefined) continue;
      expect(OWN[spec.kind], `${spec.id} carries ${v}`).toBe(v);
    }
  });

  it('match-shadow waits for tier 2 — the classic color game stays intact below', () => {
    for (const spec of SPEC_CATALOG.filter((s) => s.kind === 'match-shadow')) {
      const v = spec.params.extra?.variant;
      if (spec.baseTier < 2) expect(v, spec.id).toBeUndefined();
      else expect(v, spec.id).toBe('rotated-shapes');
    }
  });

  it('variantFor is the single source of truth', () => {
    expect(variantFor('memory-pairs', 0)).toBeUndefined();
    expect(variantFor('memory-pairs', 1)).toBe('wind');
    expect(variantFor('match-shadow', 1)).toBeUndefined();
    expect(variantFor('match-shadow', 2)).toBe('rotated-shapes');
    /* round D floors */
    expect(variantFor('find-target', 1)).toBeUndefined();
    expect(variantFor('find-target', 2)).toBe('dives');
    expect(variantFor('find-target', 3)).toBe('dives');
    expect(variantFor('rhythm-tap', 2)).toBe('inner-pulse');
    expect(variantFor('breath-guide', 0)).toBeUndefined();
    expect(variantFor('breath-guide', 1)).toBe('breath-cycle');
    expect(variantFor('paint-fill', 1)).toBe('wishes');
    expect(variantFor('open-create', 1)).toBeUndefined();
    expect(variantFor('open-create', 2)).toBe('mirror');
    expect(variantFor('sequence-echo', 2)).toBe('backward');
  });

  it('the validator rejects a variant on the wrong kind and a tier-0 variant', () => {
    const wrong = JSON.parse(JSON.stringify(SPEC_CATALOG.find((s) => s.kind === 'rhythm-tap')!));
    wrong.params.extra = { variant: 'wind' };
    expect(validateSpec(wrong)).toContain('unknown variant');
    const tier0 = JSON.parse(
      JSON.stringify(SPEC_CATALOG.find((s) => s.kind === 'memory-pairs' && s.baseTier === 0)!),
    );
    tier0.params.extra = { variant: 'wind' };
    expect(validateSpec(tier0)).toContain('tier-0');
    /* the tier floor: match-shadow's variant waits for tier 2 */
    const floor = JSON.parse(
      JSON.stringify(SPEC_CATALOG.find((s) => s.kind === 'match-shadow' && s.baseTier === 1)!),
    );
    floor.params.extra = { variant: 'rotated-shapes' };
    expect(validateSpec(floor)).toContain('waits for tier 2');
  });
});
