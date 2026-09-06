/* ============================================================
 * syllableBuild — "בּוֹנִים הֲבָרוֹת" (round E, WO-05).
 *
 * The SECOND rung of the literacy ladder. The first rung
 * (letter-find 'first-sound') heard a word and picked its
 * initial letter. This engine HEARS a syllable and BUILDS it:
 * the consonant stone first, then the vowel stone — the stones
 * glide together, merge, and the syllable speaks itself.
 *
 * Hebrew fact the design rides on: a vowel stone is a bare א
 * carrying its niqqud (אָ = "a", אִ = "i"). Vowel stones ARE
 * syllables — the exact insight the ladder's rungs encode
 * (sound -> syllable -> word). At tier 3 two built syllables
 * merge into the child's first read WORD (אַבָּא, אִמָּא).
 *
 * Every round is a pure function of (tier, seed, variant) —
 * mulberry32 discipline: same inputs, same game, forever.
 * ============================================================ */

import { clampTier, hash2, mulberry32, shuffled } from './rng';

/* ---------- the stone tables ---------- */

/** A consonant stone: the bare letter, as it sits on screen. */
export interface ConsonantStone {
  /** screen glyph (with the niqqud it carries inside a syllable) */
  text: string;
  /** what the voice says for THIS stone alone (the letter's sound) */
  spoken: string;
}

/** A vowel stone: a bare א carrying its niqqud — already a syllable. */
export interface VowelStone {
  text: string;
  /** the sound the syllable makes */
  spoken: string;
  /** the niqqud sign this stone donates when merging onto a consonant */
  sign: string;
}

export const CONSONANTS: readonly ConsonantStone[] = [
  { text: 'ב', spoken: 'ב' },
  { text: 'ל', spoken: 'ל' },
  { text: 'מ', spoken: 'מ' },
  { text: 'ש', spoken: 'ש' },
];

export const VOWELS: readonly VowelStone[] = [
  { text: 'אָ', spoken: 'אָ', sign: 'ָ' }, /* patach qatan — "a" */
  { text: 'אִ', spoken: 'אִ', sign: 'ִ' }, /* hiriq — "i" */
];

/* syllable = consonant + vowel sign. Display strings are precomputed
   (never composed at runtime — niqqud composition is where bugs hide). */
export const SYLLABLES: readonly { text: string; spoken: string; consonant: string; vowel: string }[] = [
  { text: 'בָּ', spoken: 'בָּ', consonant: 'ב', vowel: 'אָ' },
  { text: 'בִּ', spoken: 'בִּ', consonant: 'ב', vowel: 'אִ' },
  { text: 'לָ', spoken: 'לָ', consonant: 'ל', vowel: 'אָ' },
  { text: 'לִ', spoken: 'לִ', consonant: 'ל', vowel: 'אִ' },
  { text: 'מָ', spoken: 'מָ', consonant: 'מ', vowel: 'אָ' },
  { text: 'מִ', spoken: 'מִ', consonant: 'מ', vowel: 'אִ' },
  { text: 'שָׁ', spoken: 'שָׁ', consonant: 'ש', vowel: 'אָ' },
  { text: 'שִׁ', spoken: 'שִׁ', consonant: 'ש', vowel: 'אִ' },
];

/** The first read words: TWO built syllables merge into one word. */
export const WORDS: readonly { word: string; spoken: string; steps: [string, string] }[] = [
  /* אַ (the vowel stone alone) + בָּ -> the word every Israeli child reads first */
  { word: 'אַבָּא', spoken: 'אַבָּא', steps: ['אָ', 'בָּ'] },
  { word: 'אִמָּא', spoken: 'אִמָּא', steps: ['אִ', 'מָ'] },
];

/* ---------- the round shape ---------- */

export type SyllableVariant = 'classic' | 'sound-swap' | 'word-merge';

export interface SyllableStone {
  /** stable id == the screen text (stones are unique on screen) */
  id: string;
  kind: 'consonant' | 'vowel';
  spoken: string;
}

export interface BuildStep {
  /** the syllable this step builds (vowel-only steps build the bare אָ) */
  target: string;
  spoken: string;
  /** the correct tap order (stone ids) — word-merge's second step taps
      the CONSONANT only: its vowel already waits at the merge shelf */
  order: string[];
}

export interface SyllableRound {
  variant: SyllableVariant;
  /** vowel-only first steps (word-merge's אַ) come from VOWELS, not SYLLABLES */
  steps: BuildStep[];
  /** every stone on screen, deterministically shuffled */
  stones: SyllableStone[];
  /** word-merge only: the word the built syllables become, else null */
  word: string | null;
}

/* ---------- helpers (exported for the scene + tests) ---------- */

/** The syllable a consonant+vowel pair merges into. */
export function mergeSyllable(consonantText: string, vowelText: string): string | undefined {
  return SYLLABLES.find((s) => s.consonant === consonantText && s.vowel === vowelText)?.text;
}

/** The two vowel options — the sound-swap horizon (same consonant, one sign apart). */
export function swapPartner(syllableText: string): string | undefined {
  const s = SYLLABLES.find((x) => x.text === syllableText);
  if (!s) return undefined;
  return SYLLABLES.find((o) => o.consonant === s.consonant && o.vowel !== s.vowel)?.text;
}

/* ---------- the round generator (pure, deterministic) ---------- */

function stoneFor(id: string): SyllableStone {
  const vowel = VOWELS.find((v) => v.text === id);
  if (vowel) return { id: vowel.text, kind: 'vowel', spoken: vowel.spoken };
  const cons = CONSONANTS.find((c) => c.text === id);
  if (cons) return { id: cons.text, kind: 'consonant', spoken: cons.spoken };
  throw new Error(`syllableBuild: unknown stone ${id}`);
}

/**
 * A deterministic round for (tier, seed, variant).
 *   tier 0-1 'classic':    hear the syllable, tap consonant-then-vowel (2 stones)
 *   tier 1+  'sound-swap': the consonant stays, the vowel swaps — HEAR the change
 *   tier 2   'classic':    three stones — a decoy joins; four stones at tier 3
 *   tier 3   'word-merge': two builds in a row merge into the first read word
 */
export function roundFor(tier: number, seed: number, variant: SyllableVariant = 'classic'): SyllableRound {
  const rnd = mulberry32(hash2(seed, 313));
  const t = clampTier(tier);

  /* ---------- word-merge: two builds -> one word ----------
     Step 1 builds the bare vowel (אָ IS a syllable). Its stone then
     WAITS at the merge shelf; step 2 taps the consonant only, which
     glides over and joins it — the word assembles from the stones
     the child actually placed. (No duplicate vowel stones on the
     board: two identical אָ stones would be ambiguous for a 5yo.) */
  if (variant === 'word-merge') {
    const entry = WORDS[Math.floor(rnd() * WORDS.length) % WORDS.length];
    const [first, second] = entry.steps;
    const step1: BuildStep = { target: first, spoken: first, order: [first] };
    const syl = SYLLABLES.find((x) => x.text === second)!;
    const decoyVowel = VOWELS.find((v) => v.text !== syl.vowel)!;
    const decoyCons = CONSONANTS.filter((c) => c.text !== syl.consonant)[
      Math.floor(rnd() * (CONSONANTS.length - 1))
    ];
    const step2: BuildStep = {
      target: second,
      spoken: second,
      order: [syl.consonant], /* the vowel already waits at the shelf */
    };
    const rowStones = shuffled(
      [
        { id: syl.vowel, kind: 'vowel' as const, spoken: syl.vowel },
        { id: decoyVowel.text, kind: 'vowel' as const, spoken: decoyVowel.spoken },
        { id: syl.consonant, kind: 'consonant' as const, spoken: syl.consonant },
        { id: decoyCons.text, kind: 'consonant' as const, spoken: decoyCons.spoken },
      ],
      hash2(seed, 17),
    );
    return {
      variant,
      steps: [step1, step2],
      stones: rowStones.map((s) => stoneFor(s.id)),
      word: entry.word,
    };
  }

  /* ---------- sound-swap: same consonant, the vowel flips ---------- */
  if (variant === 'sound-swap') {
    /* the pair arrives together: the seed picks the consonant, parity
       picks which vowel comes first — the swap is the GAME, not noise */
    const consIdx = Math.floor(rnd() * CONSONANTS.length) % CONSONANTS.length;
    const cons = CONSONANTS[consIdx];
    const pair = SYLLABLES.filter((s) => s.consonant === cons.text);
    const first = pair[seed % 2 === 0 ? 0 : 1];
    return buildSyllableRound(t, seed, first, 'sound-swap', rnd);
  }

  /* ---------- classic ---------- */
  const syl = SYLLABLES[Math.floor(rnd() * SYLLABLES.length) % SYLLABLES.length];
  return buildSyllableRound(t, seed, syl, 'classic', rnd);
}

function buildSyllableRound(
  t: number,
  seed: number,
  syl: (typeof SYLLABLES)[number],
  variant: SyllableVariant,
  rnd: () => number,
): SyllableRound {
  const correct: SyllableStone[] = [
    { id: syl.consonant, kind: 'consonant', spoken: syl.consonant },
    { id: syl.vowel, kind: 'vowel', spoken: syl.vowel },
  ];
  /* tier 2+: a decoy joins (a second vowel); tier 3 adds a decoy consonant
     — the tap-order mechanic stays, the LOOK grows up */
  const extra: SyllableStone[] = [];
  if (t >= 2) {
    const otherVowel = VOWELS.find((v) => v.text !== syl.vowel)!;
    extra.push({ id: otherVowel.text, kind: 'vowel', spoken: otherVowel.spoken });
  }
  if (t >= 3) {
    const others = CONSONANTS.filter((c) => c.text !== syl.consonant);
    const decoy = others[Math.floor(rnd() * others.length) % others.length];
    extra.push({ id: decoy.text, kind: 'consonant', spoken: decoy.spoken });
  }
  return {
    variant,
    steps: [{ target: syl.text, spoken: syl.spoken, order: correct.map((s) => s.id) }],
    stones: shuffled([...correct, ...extra], hash2(seed, 23)),
    word: null,
  };
}

/** The tap the child just made: correct so far (prefix of the order)? */
export function isPrefixCorrect(order: string[], taps: string[]): boolean {
  if (taps.length > order.length) return false;
  return order.slice(0, taps.length).every((id, i) => id === taps[i]);
}

/** The step complete: the taps spell the target's order exactly. */
export function isStepComplete(order: string[], taps: string[]): boolean {
  return taps.length === order.length && isPrefixCorrect(order, taps);
}
