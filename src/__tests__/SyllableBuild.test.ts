/* ============================================================
 * SyllableBuild — round E (WO-05) pins.
 *
 * The literacy ladder's second rung, as data + pure logic:
 *   - the round is a pure function of (tier, seed, variant)
 *   - tier 0 stays variant-free and stays two stones (the ground)
 *   - sound-swap keeps the consonant and flips the vowel
 *   - word-merge builds TWO syllables and hands back the word
 *   - the validator enforces the per-variant tier floors
 *   - the registry: 10 instances in words-valley, tiers 0..3,
 *     skills the parent lens can say in Hebrew
 *   - every new spec routes to a REGISTERED scene
 * ============================================================ */

import { beforeEach, describe, expect, it } from 'vitest';
import {
  CONSONANTS,
  VOWELS,
  SYLLABLES,
  WORDS,
  roundFor,
  mergeSyllable,
  swapPartner,
  isPrefixCorrect,
  isStepComplete,
} from '../games/logic/syllableBuild';
import { GAME_REGISTRY, gamesInZone } from '../games/builder/GameRegistry';
import { validateSpec } from '../content/SpecValidator';
import { SCENE_REGISTRY, sceneKeyForSpec } from '../games/scenes/registry';
import { SPEC_CATALOG } from '../content/SpecGenerator';
import { displayNameFor } from '../content/catalog';
import { LADDERS } from '../games/core/GardenSkills';
import { SKILL_FALLBACK_LABEL } from '../ui/parentlens/insights';

describe('syllable tables — the stones are honest', () => {
  it('every consonant/vowel/syllable carries Hebrew text and a spoken form', () => {
    for (const c of CONSONANTS) {
      expect(c.text).toMatch(/\p{Script=Hebrew}/u);
      expect(c.spoken.length).toBeGreaterThan(0);
    }
    for (const v of VOWELS) {
      expect(v.text).toMatch(/א/); /* a vowel stone is a bare aleph carrying niqqud */
      expect(v.sign.length).toBeGreaterThan(0);
    }
    /* every syllable decomposes into exactly one consonant+vowel pair */
    expect(SYLLABLES).toHaveLength(CONSONANTS.length * VOWELS.length);
    for (const s of SYLLABLES) {
      expect(mergeSyllable(s.consonant, s.vowel)).toBe(s.text);
    }
  });

  it('sound-swap always has a partner: same consonant, the other vowel', () => {
    for (const s of SYLLABLES) {
      const partner = swapPartner(s.text);
      expect(partner).toBeTruthy();
      const other = SYLLABLES.find((x) => x.text === partner)!;
      expect(other.consonant).toBe(s.consonant);
      expect(other.vowel).not.toBe(s.vowel);
    }
  });

  it('the words decompose into buildable syllables (the ladder rungs exist)', () => {
    expect(WORDS.length).toBeGreaterThanOrEqual(2);
    for (const w of WORDS) {
      expect(w.steps).toHaveLength(2);
      for (const step of w.steps) {
        /* a step is either a bare vowel stone or a real syllable */
        const isVowel = VOWELS.some((v) => v.text === step);
        const isSyllable = SYLLABLES.some((s) => s.text === step);
        expect(isVowel || isSyllable, `${w.word}: ${step}`).toBe(true);
      }
    }
  });
});

describe('roundFor — deterministic, tier-honest', () => {
  it('the same (tier, seed, variant) yields the identical round', () => {
    const a = roundFor(2, 1234, 'classic');
    const b = roundFor(2, 1234, 'classic');
    expect(a).toEqual(b);
  });

  it('tier 0: two stones, no decoys, the order is consonant-then-vowel', () => {
    const r = roundFor(0, 7, 'classic');
    expect(r.variant).toBe('classic');
    expect(r.stones).toHaveLength(2);
    expect(r.steps).toHaveLength(1);
    const [cons, vowel] = r.steps[0].order;
    expect(r.stones.find((s) => s.id === cons)!.kind).toBe('consonant');
    expect(r.stones.find((s) => s.id === vowel)!.kind).toBe('vowel');
    expect(isStepComplete(r.steps[0].order, [cons, vowel])).toBe(true);
  });

  it('tier 2: a decoy joins; tier 3 adds a second decoy', () => {
    expect(roundFor(2, 11, 'classic').stones).toHaveLength(3);
    expect(roundFor(3, 12, 'classic').stones).toHaveLength(4);
  });

  it('sound-swap: the consonant stays, the vowel is the game', () => {
    const r = roundFor(1, 21, 'sound-swap');
    expect(r.variant).toBe('sound-swap');
    const [cons, vowel] = r.steps[0].order;
    const partner = swapPartner(r.steps[0].target)!;
    expect(SYLLABLES.find((s) => s.text === partner)!.consonant).toBe(cons);
    expect(SYLLABLES.find((s) => s.text === partner)!.vowel).not.toBe(vowel);
  });

  it('word-merge: two steps, no duplicate stones, the word at the end', () => {
    const r = roundFor(3, 31, 'word-merge');
    expect(r.variant).toBe('word-merge');
    expect(r.steps).toHaveLength(2);
    expect(r.word).toBeTruthy();
    expect(WORDS.some((w) => w.word === r.word)).toBe(true);
    /* step 1 is a bare vowel (the vowel IS a syllable); step 2 taps the
       consonant only — its vowel already waits at the merge shelf */
    expect(VOWELS.some((v) => v.text === r.steps[0].target)).toBe(true);
    expect(r.steps[1].order).toHaveLength(1);
    /* the board never shows two stones with the same id (a 5yo cannot
       tell them apart — and a shared id breaks the answer key) */
    const ids = r.stones.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    /* step 2's consonant is on the board, distinct from step 1's vowel */
    expect(r.stones.some((s) => s.id === r.steps[1].order[0])).toBe(true);
  });

  it('wrong orders are detected as prefixes, not guesses', () => {
    expect(isPrefixCorrect(['ב', 'אָ'], ['ב'])).toBe(true);
    expect(isPrefixCorrect(['ב', 'אָ'], ['אָ'])).toBe(false);
    expect(isPrefixCorrect(['ב', 'אָ'], ['ב', 'אָ'])).toBe(true);
    expect(isPrefixCorrect(['ב', 'אָ'], ['ב', 'אָ', 'ל'])).toBe(false);
    expect(isStepComplete(['ב', 'אָ'], ['ב'])).toBe(false);
  });
});

describe('validator — the per-variant floors hold', () => {
  const base = {
    id: 'syllable-check',
    kind: 'syllable-build' as const,
    zone: 'words-valley',
    category: 'language' as const,
    skills: ['language.syllables'],
    narrative: { intro: ['שָׁלוֹם'], win: 'יָי', encourage: 'בְּרִיכוּת' },
    params: { rounds: 3 },
    baseTier: 0,
    openEnded: false,
  };

  beforeEach(() => {
    localStorage.clear();
  });

  it('tier 0 rejects any variant (the ground never moves)', () => {
    expect(validateSpec({ ...base, params: { rounds: 3, extra: { variant: 'sound-swap' } } })).toContain(
      'tier-0 spec must stay variant-free',
    );
    expect(validateSpec({ ...base, params: { rounds: 3, extra: { variant: 'word-merge' } } })).toContain(
      'tier-0 spec must stay variant-free',
    );
  });

  it('sound-swap waits for tier 1; word-merge waits for tier 3', () => {
    expect(
      validateSpec({ ...base, baseTier: 1, params: { rounds: 3, extra: { variant: 'sound-swap' } } }),
    ).toBeNull();
    expect(
      validateSpec({ ...base, baseTier: 2, params: { rounds: 3, extra: { variant: 'word-merge' } } }),
    ).toContain('waits for tier 3');
    expect(
      validateSpec({ ...base, baseTier: 3, params: { rounds: 3, extra: { variant: 'word-merge' } } }),
    ).toBeNull();
  });

  it('a foreign variant is refused (only the whitelisted two exist)', () => {
    expect(
      validateSpec({ ...base, baseTier: 2, params: { rounds: 3, extra: { variant: 'wind' } } }),
    ).toContain('unknown variant');
  });
});

describe('registry — the 10 syllable instances live in words-valley', () => {
  const specs = GAME_REGISTRY.filter((s) => s.kind === 'syllable-build');

  it('exactly 10 instances, appended after the flood (58 → 68; stage 2 appends again → 84)', () => {
    expect(specs).toHaveLength(10);
    expect(GAME_REGISTRY).toHaveLength(84);
    /* the syllable block still starts at index 58 — the numbers wave
       appended AFTER it, so every earlier index still points home */
    expect(GAME_REGISTRY.slice(58, 68).every((s) => s.kind === 'syllable-build')).toBe(true);
    expect(GAME_REGISTRY.slice(68).every((s) => s.category === 'numbers')).toBe(true);
  });

  it('they live in words-valley, spread across tiers 0..3', () => {
    expect(specs.every((s) => s.zone === 'words-valley')).toBe(true);
    const tiers = new Set(specs.map((s) => s.baseTier));
    expect([...tiers].sort()).toEqual([0, 1, 2, 3]);
    /* the valley's seed spine (find-letter-1..4) still leads the walk */
    expect(gamesInZone('words-valley').slice(0, 4).map((s) => s.id)).toEqual([
      'find-letter-1', 'find-letter-2', 'find-letter-3', 'find-letter-4',
    ]);
  });

  it('the derived 144 and the other zones never moved (catalog shape intact)', () => {
    expect(SPEC_CATALOG).toHaveLength(144);
    expect(SPEC_CATALOG.filter((s) => s.kind === 'syllable-build')).toHaveLength(0);
    expect(gamesInZone('attention-stream').filter((s) => s.kind === 'syllable-build')).toHaveLength(0);
  });

  it('variants appear only where the floors allow them', () => {
    for (const s of specs) {
      const v = s.params.extra?.variant;
      if (s.baseTier === 0) expect(v, s.id).toBeUndefined();
      if (v === 'sound-swap') expect(s.baseTier).toBeGreaterThanOrEqual(1);
      if (v === 'word-merge') expect(s.baseTier).toBe(3);
    }
    /* both variants are actually present — the ledger is honest */
    expect(specs.filter((s) => s.params.extra?.variant === 'sound-swap').length).toBeGreaterThanOrEqual(2);
    expect(specs.filter((s) => s.params.extra?.variant === 'word-merge').length).toBeGreaterThanOrEqual(2);
  });

  it('every instance routes to its scene and every card says Hebrew', () => {
    for (const s of specs) {
      const key = sceneKeyForSpec(s);
      expect(SCENE_REGISTRY[key], `${s.id} → ${key}`).toBeDefined();
      const name = displayNameFor(s);
      expect(/\p{Script=Hebrew}/u.test(name), s.id).toBe(true);
      expect(name, s.id).not.toMatch(/^[a-z-]+\d*$/);
    }
  });

  it('the skills are real ladder rungs the parent lens can say', () => {
    for (const s of specs) {
      for (const skill of s.skills) {
        expect(LADDERS.some((n) => n.id === skill), `${s.id}: ${skill}`).toBe(true);
        /* the parent lens says a skill via graph label ?? fallback map —
           never the raw id (the recentMilestones contract) */
        const label =
          LADDERS.find((n) => n.id === skill)?.label ?? SKILL_FALLBACK_LABEL[skill];
        expect(label, skill).toMatch(/\p{Script=Hebrew}/u);
      }
    }
  });

  it('word-merge skills light the word-aba horizon (words on tier 3 only)', () => {
    expect(specs.filter((s) => s.skills.includes('language.words')).every((s) => s.baseTier === 3)).toBe(true);
    expect(LADDERS.find((n) => n.id === 'language.words')!.prereqs).toContain('language.syllables');
  });
});
