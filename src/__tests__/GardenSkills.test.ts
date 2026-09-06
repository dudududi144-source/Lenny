/* ============================================================
 * GardenSkills — unit tests for the round-D wiring of the
 * SkillGraph into choice (audit 9-d #4): ladders are sound,
 * acquire is outcome-driven, and the recommendation rule is
 * pure, deterministic and e2e-stable (fresh garden -> natural
 * slot, byte for byte).
 * ============================================================ */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  LADDERS,
  acquireSpecSkills,
  frontierSkills,
  frontierOverlap,
  recommendedSpecFrom,
  type RecommendationOutcome,
} from '../games/core/GardenSkills';
import { SPEC_CATALOG } from '../content/SpecGenerator';
import { GAME_REGISTRY } from '../games/builder/GameRegistry';
import type { GameSpec } from '../games/builder/GameSpec';

describe('GardenSkills — the ladders', () => {
  it('every prereq id resolves to a node in the ladders', () => {
    const ids = new Set(LADDERS.map((n) => n.id));
    for (const n of LADDERS) {
      for (const p of n.prereqs) {
        expect(ids.has(p), `${n.id} needs unknown prereq ${p}`).toBe(true);
      }
    }
  });

  it('no cycles: following prereqs always terminates', () => {
    const byId = new Map(LADDERS.map((n) => [n.id, n]));
    for (const start of LADDERS) {
      const seen = new Set<string>();
      let cur: typeof start | undefined = start;
      while (cur && cur.prereqs.length > 0) {
        expect(seen.has(cur.id), `cycle through ${cur.id}`).toBe(false);
        seen.add(cur.id);
        cur = byId.get(cur.prereqs[0]);
      }
    }
  });

  it('every skill the catalog emits exists in the ladders', () => {
    const ids = new Set(LADDERS.map((n) => n.id));
    for (const spec of SPEC_CATALOG) {
      for (const s of spec.skills) {
        expect(ids.has(s), `${spec.id} trains unknown skill ${s}`).toBe(true);
      }
    }
  });

  /* ---------- stage 2 — the numbers square's ladder ---------- */

  it('the numbers ladder grows counting -> sequence -> neighbors -> composition', () => {
    const byId = new Map(LADDERS.map((n) => [n.id, n]));
    const seq = byId.get('numbers.sequence');
    const nb = byId.get('numbers.neighbors');
    const comp = byId.get('numbers.composition');
    expect(seq, 'numbers.sequence joins the ladder').toBeDefined();
    expect(nb, 'numbers.neighbors joins the ladder').toBeDefined();
    expect(comp, 'numbers.composition joins the ladder').toBeDefined();
    expect(seq!.prereqs).toContain('logic.counting'); /* counting comes first */
    expect(nb!.prereqs).toContain('numbers.sequence');
    expect(comp!.prereqs).toContain('numbers.neighbors');
    for (const node of [seq, nb, comp]) {
      expect(node!.label).toMatch(/\p{Script=Hebrew}/u); /* parent-facing labels */
    }
  });

  it('the numbers seeds carry the ladder rungs (the rungs have content)', () => {
    const ids = new Set(LADDERS.map((n) => n.id));
    const numbers = GAME_REGISTRY.filter((s) => s.category === 'numbers');
    expect(numbers.length).toBeGreaterThan(0);
    for (const spec of numbers) {
      for (const s of spec.skills) {
        expect(ids.has(s), `${spec.id} trains unknown skill ${s}`).toBe(true);
      }
    }
    /* each rung is really trained by at least one hand-written seed */
    for (const rung of ['numbers.sequence', 'numbers.neighbors', 'numbers.composition']) {
      expect(numbers.some((s) => s.skills.includes(rung)), rung).toBe(true);
    }
  });
});

describe('GardenSkills — acquisition is outcome-driven', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('a win-less session acquires nothing', () => {
    const spec = SPEC_CATALOG.find((s) => s.baseTier === 0)!;
    expect(acquireSpecSkills(spec, false)).toEqual([]);
  });

  it('a starred session acquires the spec skills exactly once', () => {
    const spec = SPEC_CATALOG.find((s) => s.baseTier === 0)!;
    const first = acquireSpecSkills(spec, true);
    expect(first.length).toBeGreaterThan(0);
    expect(first).toEqual(spec.skills);
    /* the second starred session of the same game acquires nothing new */
    expect(acquireSpecSkills(spec, true)).toEqual([]);
  });

  it('frontier() starts at the roots and recedes as skills are acquired', () => {
    localStorage.clear();
    /* the tier-0 memory game trains memory.pairs — its child
       (memory.sequence) becomes the frontier the moment it lands */
    const spec = SPEC_CATALOG.find((s) => s.baseTier === 0 && s.skills.includes('memory.pairs'))!;
    acquireSpecSkills(spec, true);
    const f = frontierSkills();
    expect(f).not.toContain('memory.pairs'); /* acquired -> off the frontier */
    expect(f).toContain('memory.sequence'); /* its child -> reachable now */
  });

  it('frontierOverlap names the live skills of a spec', () => {
    localStorage.clear();
    const spec = SPEC_CATALOG.find((s) => s.baseTier === 0 && s.skills.includes('attention.visual'))!;
    expect(frontierOverlap(spec)).toContain('attention.visual');
  });
});

describe('recommendedSpecFrom — the pure selection rule', () => {
  const spec = (id: string, tier: number, skills: string[]): GameSpec =>
    ({
      id,
      kind: 'find-target',
      zone: 'attention-stream',
      category: 'attention',
      skills,
      narrative: { intro: [id], win: 'w', encourage: 'e' },
      params: {},
      baseTier: tier,
      openEnded: false,
    }) as GameSpec;

  const A = spec('spec-a', 0, ['attention.visual']);
  const B = spec('spec-b', 0, ['attention.selective']);
  const C = spec('spec-c', 0, ['logic.counting']);

  it('a fresh garden (nothing acquired) keeps the natural slot byte for byte', () => {
    const out: RecommendationOutcome = recommendedSpecFrom(
      [A, B], 0, 0, ['attention.visual', 'attention.selective', 'logic.counting'], [],
    );
    expect(out.spec).toBe(A);
    expect(out.steered).toBe(false);
  });

  it('a partially-mastered natural slot still anchors the journey', () => {
    /* A trains visual+selective; visual acquired, selective live —
       the rung is NOT outgrown: the journey stays put */
    const AB = spec('spec-ab', 0, ['attention.visual', 'attention.selective']);
    const out = recommendedSpecFrom(
      [AB, C], 0, 0, ['attention.sustained', 'logic.counting'], ['attention.visual'],
    );
    expect(out.spec).toBe(AB);
    expect(out.steered).toBe(false);
  });

  it('when the natural slot is OUTGROWN, the graph steers forward', () => {
    /* A trains only visual and visual is acquired: the child moved on;
       B trains the now-live selective -> steer (forward only) */
    const out = recommendedSpecFrom(
      [A, B, C], 0, 0, ['attention.selective'], ['attention.visual'],
    );
    expect(out.spec).toBe(B);
    expect(out.steered).toBe(true);
    expect(out.via).toEqual(['attention.selective']);
  });

  it('an outgrown slot with no frontier match falls back to natural', () => {
    const out = recommendedSpecFrom([A], 0, 0, ['rhythm.timing'], ['attention.visual']);
    expect(out.spec).toBe(A);
    expect(out.steered).toBe(false);
  });

  it('the pick never goes backward past the natural slot', () => {
    /* even fully outgrown, steering scans FORWARD from the natural slot */
    const out = recommendedSpecFrom(
      [A, B, C], 0, 1, ['attention.selective'], ['attention.visual'],
    );
    expect(out.spec).toBe(B);
    expect(out.steered).toBe(false);
  });

  it('the pick is deterministic — same inputs, same pick', () => {
    const one = recommendedSpecFrom([A, B, C], 0, 0, ['attention.selective']);
    const two = recommendedSpecFrom([A, B, C], 0, 0, ['attention.selective']);
    expect(one.spec.id).toBe(two.spec.id);
  });
});
