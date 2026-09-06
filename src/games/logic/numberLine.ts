/* ============================================================
 * numberLine — "קַו הַמִּסְפָּרִים" (stage 2, master plan §12.5
 * item 4 — the numbers wave, ages 6-8 depth of the same garden).
 *
 * A friendly line of lantern posts, 1..N, standing on the numbers
 * square. The child FINDS where a number lives and lights its
 * lantern — that is the whole game; the tiers grow the LOOK:
 *
 *   tier 0-1  'classic'      1..10 — "אֵיפֹה גָּר 3?" (tier 1 hides a
 *                            small window of labels: count from the
 *                            anchors instead of reading)
 *   tier 2    'compositions' 1..20 — "אֵיפֹה גָּר 3+4?" the answer is
 *                            the SUM's post (the quantity joins)
 *   tier 3    'neighbors'    1..20 — a partly dark line; the answer's
 *                            house is dark and UNLABELED between two
 *                            lit neighbors: "מִי גָּר בֵּין 5 לְ־7?"
 *
 * A miss never punishes: the tapped post wiggles and the TARGET's
 * lantern breathes (the scene's job — this module only says what is
 * true). No timers, no fail state, nothing to hurry.
 *
 * Every round is a pure function of (tier, seed, variant) —
 * mulberry32 discipline: same inputs, same game, forever.
 * ============================================================ */

import { clampTier, hash2, mulberry32 } from './rng';

/* ---------- the tiers' shape ---------- */

export type NumberLineVariant = 'classic' | 'compositions' | 'neighbors';

/** The line's length per tier: 1..10 twice, then 1..20 (clamped). */
export function lineMaxFor(tier: number): 10 | 20 {
  return clampTier(tier) >= 2 ? 20 : 10;
}

/** The variant a tier plays when a spec does not pin one. */
export function defaultVariantFor(tier: number): NumberLineVariant {
  const t = clampTier(tier);
  if (t >= 3) return 'neighbors';
  if (t === 2) return 'compositions';
  return 'classic';
}

/* ---------- the numeral words (the voice's ladder, 1..20) ---------- */

export const NUMERAL_WORDS: readonly string[] = [
  'אַחַת', 'שְׁתַּיִם', 'שָׁלוֹשׁ', 'אַרְבַּע', 'חָמֵשׁ',
  'שֵׁשׁ', 'שֶׁבַע', 'שְׁמֹנֶה', 'תֵּשַׁע', 'עֶשֶׂר',
  'אַחַד עָשָׂר', 'שְׁתֵּים עֶשְׂרֵה', 'שְׁלֹשָׁה עָשָׂר', 'אַרְבָּעָה עָשָׂר',
  'חֲמִשָּׁה עָשָׂר', 'שִׁשָּׁה עָשָׂר', 'שִׁבְעָה עָשָׂר', 'שְׁמֹנָה עָשָׂר',
  'תְּשִׁעָה עָשָׂר', 'עֶשְׂרִים',
];

/** The spoken word for a number 1..20 (digits for anything beyond). */
export function numeralWord(n: number): string {
  return NUMERAL_WORDS[n - 1] ?? String(n);
}

/* ---------- the line's layout (pure, serpentine) ----------
 * One row fits ten posts at finger spacing; 1..20 winds as a garden
 * path: 1..10 walk to the right along the top row, then the path
 * turns down and 11..20 walk BACK along the bottom row (the classic
 * board-game snake — the child never leaves the path).
 * Positions live in the 0..1 layout square, like countTap's field.
 */

export interface PostSpot {
  n: number;
  x: number;
  y: number;
}

const MARGIN_X = 0.09;
const SPAN_X = 0.82;

function rowX(i0: number): number {
  return MARGIN_X + i0 * (SPAN_X / 9);
}

export function layoutFor(max: 10 | 20): PostSpot[] {
  const posts: PostSpot[] = [];
  for (let n = 1; n <= max; n++) {
    if (max === 10 || n <= 10) {
      posts.push({ n, x: rowX(n - 1), y: max === 10 ? 0.56 : 0.4 });
    } else {
      /* the snake turned: 11 walks back under 10 */
      posts.push({ n, x: rowX(20 - n), y: 0.72 });
    }
  }
  return posts;
}

/* ---------- the round shape ---------- */

export interface NumberLineRound {
  variant: NumberLineVariant;
  max: 10 | 20;
  /** the child-facing question (niqqud; digits are language-neutral) */
  cue: string;
  /** the guarded voice line (what speak() reads) */
  spoken: string;
  /** the post the child lights */
  answer: number;
  /** posts whose numeral label is hidden (tier 1 window, tier 3 answer) */
  hidden: number[];
  /** posts whose lantern is unlit (the answer's at tier 3 + mood others) */
  dark: number[];
  /** compositions only: the two parts of the sum */
  parts: [number, number] | null;
  /** the whole line, laid out */
  posts: PostSpot[];
}

function windowHiddenAround(answer: number, max: 10 | 20, rnd: () => number): number[] {
  /* a contiguous window of 4 labels hidden — the answer INSIDE it, so
     the child counts from the nearest lit anchor instead of reading */
  const size = 4;
  const lo = Math.max(1, answer - (size - 1));
  const hi = Math.min(answer, max - (size - 1));
  const start = hi >= lo ? lo + Math.floor(rnd() * (hi - lo + 1)) : lo;
  const out: number[] = [];
  for (let n = start; n < start + size; n++) out.push(n);
  return out;
}

/**
 * A deterministic round for (tier, seed, variant).
 * Tier 0 stays variant-free by the house rule; tiers pin their variant
 * on the spec ('compositions' from tier 2, 'neighbors' from tier 3 —
 * SpecValidator floors). When a spec pins none, the tier's default
 * variant plays.
 */
export function roundFor(tier: number, seed: number, variant?: NumberLineVariant): NumberLineRound {
  const t = clampTier(tier);
  const v: NumberLineVariant = variant ?? defaultVariantFor(t);
  const rnd = mulberry32(hash2(seed, 401));
  const max = lineMaxFor(t);
  const posts = layoutFor(max);

  /* ---------- compositions (tier 2+): where does a+b live? ---------- */
  if (v === 'compositions') {
    const a = 1 + Math.floor(rnd() * 6); /* 1..6 */
    const b = 1 + Math.floor(rnd() * 6); /* 1..6 */
    const answer = a + b; /* 2..12 — always on the line */
    return {
      variant: v,
      max,
      cue: `אֵיפֹה גָּר ${a}+${b}?`,
      spoken: `${a} וְעוֹד ${b} — אֵיפֹה גָּרִים?`,
      answer,
      hidden: [],
      dark: [],
      parts: [a, b],
      posts,
    };
  }

  /* ---------- neighbors (tier 3): the dark house between two lit ones ---------- */
  if (v === 'neighbors') {
    const m = 3 + Math.floor(rnd() * 16); /* 3..18 — both neighbors on the line */
    /* a few mood lanterns stay unlit (labels ON — anchors stay honest);
       the ANSWER's house is dark AND unlabeled: that is the question */
    const others: number[] = [];
    let guard = 0;
    while (others.length < 3 && guard < 40) {
      guard++;
      const n = 1 + Math.floor(rnd() * max);
      if (n !== m && n !== m - 1 && n !== m + 1 && !others.includes(n)) others.push(n);
    }
    return {
      variant: v,
      max,
      cue: `מִי גָּר בֵּין ${m - 1} לְ־${m + 1}?`,
      spoken: `מִי גָּר בֵּין ${m - 1} לְ־${m + 1}?`,
      answer: m,
      hidden: [m],
      dark: [m, ...others],
      parts: null,
      posts,
    };
  }

  /* ---------- classic (tier 0-1): where does N live? ---------- */
  const answer = 1 + Math.floor(rnd() * max);
  const hidden = t === 0 ? [] : windowHiddenAround(answer, max, rnd);
  return {
    variant: 'classic',
    max,
    cue: `אֵיפֹה גָּר ${answer}?`,
    spoken: `אֵיפֹה גָּר ${answer}?`,
    answer,
    hidden,
    dark: [],
    parts: null,
    posts,
  };
}

/* ---------- the tap (pure) ---------- */

/** True when the child lit the right post. */
export function isHit(round: NumberLineRound, n: number): boolean {
  return n === round.answer;
}
