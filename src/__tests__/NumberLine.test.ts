/* ============================================================
 * NumberLine — stage 2 (§12.5 2.4): the lantern number line.
 *
 * The pins that matter for a children's engine:
 *   - DETERMINISM: a round is a pure function of (tier, seed,
 *     variant) — the same game everywhere, forever (mulberry32
 *     discipline, like every sibling engine).
 *   - HONESTY: the generator never lies about its own game — the
 *     answer is always ON the laid-out line, the parts always sum
 *     to the answer, the neighbors always flank the dark house.
 *   - TIERS: the line grows 10 → 20 at tier 2, the variants arrive
 *     exactly where the SpecValidator floors say (compositions @2,
 *     neighbors @3), tier 0 stays variant-free and fully labeled.
 * ============================================================ */

import { describe, expect, it } from 'vitest';
import {
  NUMERAL_WORDS,
  defaultVariantFor,
  isHit,
  layoutFor,
  lineMaxFor,
  numeralWord,
  roundFor,
  type NumberLineRound,
} from '../games/logic/numberLine';
import { GAME_REGISTRY } from '../games/builder/GameRegistry';
import { validateCatalog } from '../content/SpecValidator';
import { SCENE_REGISTRY, sceneKeyForSpec } from '../games/scenes/registry';
import { displayNameFor } from '../content/catalog';
import { installCatalog } from '../content/catalog';

const line = () => GAME_REGISTRY.filter((s) => s.kind === 'number-line');

describe('numberLine — the tiers shape the line', () => {
  it('lineMaxFor clamps hostile tiers: below 2 → 10, 2 and up → 20', () => {
    expect(lineMaxFor(0)).toBe(10);
    expect(lineMaxFor(1)).toBe(10);
    expect(lineMaxFor(2)).toBe(20);
    expect(lineMaxFor(3)).toBe(20);
    expect(lineMaxFor(-7)).toBe(10); /* clampTier floors hostile input */
    expect(lineMaxFor(99)).toBe(20);
  });

  it('defaultVariantFor follows the validator floors (classic / compositions / neighbors)', () => {
    expect(defaultVariantFor(0)).toBe('classic');
    expect(defaultVariantFor(1)).toBe('classic');
    expect(defaultVariantFor(2)).toBe('compositions');
    expect(defaultVariantFor(3)).toBe('neighbors');
  });

  it('the layout is the honest serpentine: 1..10 walk right, 11..20 walk back', () => {
    const ten = layoutFor(10);
    expect(ten).toHaveLength(10);
    expect(ten.map((p) => p.n)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    expect(ten.every((p) => p.y === 0.56)).toBe(true);
    expect(ten[0].x).toBeLessThan(ten[1].x);

    const twenty = layoutFor(20);
    expect(twenty).toHaveLength(20);
    /* 11 sits back under 10: same x as 10, lower row */
    const tenPost = twenty.find((p) => p.n === 10)!;
    const elevenPost = twenty.find((p) => p.n === 11)!;
    expect(elevenPost.x).toBeCloseTo(tenPost.x, 10);
    expect(elevenPost.y).toBeGreaterThan(tenPost.y);
    /* ...and 20 lands under 1 — the snake closed the loop */
    expect(twenty.find((p) => p.n === 20)!.x).toBeCloseTo(twenty.find((p) => p.n === 1)!.x, 10);
  });
});

describe('numberLine — determinism (mulberry32 discipline)', () => {
  it('the same (tier, seed, variant) yields the very same round, forever', () => {
    for (const tier of [0, 1, 2, 3]) {
      expect(roundFor(tier, 1234)).toEqual(roundFor(tier, 1234));
      expect(roundFor(tier, 1234, 'compositions')).toEqual(roundFor(tier, 1234, 'compositions'));
    }
  });

  it('a pinned variant overrides the tier default (and only an honest one passes the validator)', () => {
    const classicAtTwo = roundFor(2, 7, 'classic');
    expect(classicAtTwo.variant).toBe('classic');
    expect(classicAtTwo.parts).toBeNull();
  });

  it('different seeds give different games (a garden, not a screensaver)', () => {
    const cues = new Set<string>();
    for (let seed = 0; seed < 40; seed++) cues.add(roundFor(0, seed).cue);
    /* the classic line has only 10 possible answers — 40 seeds must
       meet most of them (deterministic: they always do) */
    expect(cues.size).toBeGreaterThan(7);
  });
});

describe('numberLine — the generator never lies', () => {
  it('classic: the answer lives on the line, tier 0 shows every label', () => {
    for (let seed = 0; seed < 40; seed++) {
      const r = roundFor(0, seed);
      expect(r.variant).toBe('classic');
      expect(r.answer).toBeGreaterThanOrEqual(1);
      expect(r.answer).toBeLessThanOrEqual(r.max);
      expect(r.hidden).toEqual([]);
      expect(r.dark).toEqual([]);
      expect(r.parts).toBeNull();
      expect(r.cue).toContain(String(r.answer));
      expect(r.posts.map((p) => p.n)).toEqual(Array.from({ length: r.max }, (_, i) => i + 1));
    }
  });

  it('tier 1 hides a small window of 4 labels with the answer INSIDE it', () => {
    for (let seed = 0; seed < 40; seed++) {
      const r = roundFor(1, seed);
      expect(r.hidden).toHaveLength(4);
      expect(r.hidden).toContain(r.answer);
      /* a contiguous window — count from an anchor, exactly as designed */
      const sorted = [...r.hidden].sort((a, b) => a - b);
      expect(sorted[3] - sorted[0]).toBe(3);
      for (const n of sorted) expect(n).toBeGreaterThanOrEqual(1);
      for (const n of sorted) expect(n).toBeLessThanOrEqual(r.max);
    }
  });

  it('compositions: the parts sum to the answer, and the answer is on the line', () => {
    for (let seed = 0; seed < 40; seed++) {
      const r = roundFor(2, seed);
      expect(r.variant).toBe('compositions');
      expect(r.parts).not.toBeNull();
      const [a, b] = r.parts as [number, number];
      expect(a).toBeGreaterThanOrEqual(1);
      expect(a).toBeLessThanOrEqual(6);
      expect(b).toBeGreaterThanOrEqual(1);
      expect(b).toBeLessThanOrEqual(6);
      expect(r.answer).toBe(a + b);
      expect(r.answer).toBeLessThanOrEqual(r.max); /* the sum always has a house */
      expect(r.hidden).toEqual([]);
      expect(r.cue).toContain('+');
    }
  });

  it('neighbors: the dark house sits strictly between two lit neighbors', () => {
    for (let seed = 0; seed < 40; seed++) {
      const r = roundFor(3, seed);
      expect(r.variant).toBe('neighbors');
      expect(r.max).toBe(20);
      expect(r.answer).toBeGreaterThanOrEqual(3);
      expect(r.answer).toBeLessThanOrEqual(18);
      expect(r.hidden).toEqual([r.answer]); /* the answer is UNLABELED */
      expect(r.dark).toContain(r.answer);
      /* the mood lanterns never touch the answer or its two neighbors */
      const protectedOnes = [r.answer - 1, r.answer, r.answer + 1];
      for (const d of r.dark.slice(1)) {
        expect(protectedOnes, `dark ${d} next to answer ${r.answer}`).not.toContain(d);
        expect(d).toBeGreaterThanOrEqual(1);
        expect(d).toBeLessThanOrEqual(r.max);
      }
      expect(r.dark.length).toBeLessThanOrEqual(4);
      expect(r.cue).toContain(String(r.answer - 1));
      expect(r.cue).toContain(String(r.answer + 1));
    }
  });

  it('isHit is exactly the answer (and nothing else)', () => {
    const r: NumberLineRound = roundFor(0, 11);
    expect(isHit(r, r.answer)).toBe(true);
    for (let n = 1; n <= r.max; n++) {
      if (n !== r.answer) expect(isHit(r, n)).toBe(false);
    }
  });

  it('the numeral words speak 1..20 in niqqud, with a digits fallback beyond', () => {
    expect(NUMERAL_WORDS).toHaveLength(20);
    expect(numeralWord(1)).toBe('אַחַת');
    expect(numeralWord(10)).toBe('עֶשֶׂר');
    expect(numeralWord(15)).toMatch(/\p{Script=Hebrew}/u);
    expect(numeralWord(21)).toBe('21'); /* guarded digits, never undefined */
  });
});

describe('number-line — the registry wiring (stage 2)', () => {
  it('installCatalog passes with the numbers square on board', () => {
    expect(() => installCatalog()).not.toThrow();
    expect(validateCatalog(line())).toEqual({});
  });

  it('every number-line spec routes to the number-line scene', () => {
    for (const spec of line()) {
      expect(sceneKeyForSpec(spec), spec.id).toBe('number-line');
      expect(SCENE_REGISTRY['number-line']).toBeDefined();
    }
  });

  it('every shelf card reads Hebrew with niqqud (never a raw id)', () => {
    for (const spec of line()) {
      expect(displayNameFor(spec), spec.id).toMatch(/\p{Script=Hebrew}/u);
    }
    expect(displayNameFor(line()[0])).toBe('הַפָּנָס הָרִאשׁוֹן');
  });

  it('the seed tiers cover every StationBand (10 = 2×t0 + 2×t1 + 3×t2 + 3×t3)', () => {
    const tiers = line().map((s) => s.baseTier).sort();
    expect(tiers).toEqual([0, 0, 1, 1, 2, 2, 2, 3, 3, 3]);
  });
});
