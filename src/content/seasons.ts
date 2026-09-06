/* ============================================================
 * seasons — the garden turns with the year (stage 2, work item 2.2).
 *
 * Pure functions, no assets. The local calendar month picks a season
 * (meteorological quarters — the child's own outdoors agrees):
 *
 *   spring  אָבִיב   Mar-May  fresh greens + blossom pinks
 *   summer  קַיִץ    Jun-Aug  warm golds, bright clear air
 *   autumn  סְתָיו   Sep-Nov  amber and rust, soft haze
 *   winter  חֹרֶף    Dec-Feb  pale frost, milky light — never gloomy
 *
 * Visual only — nothing here ever touches difficulty or gameplay
 * (see ETHICS: the season may change the LIGHT, never the challenge).
 *
 * A localStorage override (lenny-season-override = spring|summer|
 * autumn|winter) exists for e2e/debug — the exact same guarded
 * pattern as lenny-hour-override — so both worlds can be proven
 * deterministic.
 * ============================================================ */

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

const OVERRIDE_KEY = 'lenny-season-override';

/** Child-facing names, niqqud, plural/neutral voice (the house voice). */
export const SEASON_NAMES: Record<Season, string> = {
  spring: 'אָבִיב',
  summer: 'קַיִץ',
  autumn: 'סְתָיו',
  winter: 'חֹרֶף',
};

/** The garden header's season line (the map wears its season gently). */
export function seasonLine(season: Season): string {
  return `הַעוֹנָה בַּגַּן עַכְשָׁיו: ${SEASON_NAMES[season]}`;
}

/** The season of a local calendar date (pure): meteorological quarters. */
export function seasonForDate(now: Date): Season {
  const m = now.getMonth(); /* 0..11, local */
  if (m >= 2 && m <= 4) return 'spring';
  if (m >= 5 && m <= 7) return 'summer';
  if (m >= 8 && m <= 10) return 'autumn';
  return 'winter';
}

/**
 * The season right now, honoring the e2e/debug override.
 * An invalid or missing override falls back to the real clock.
 */
export function seasonNow(now: Date = new Date()): Season {
  try {
    const raw = localStorage.getItem(OVERRIDE_KEY);
    if (raw === 'spring' || raw === 'summer' || raw === 'autumn' || raw === 'winter') {
      return raw;
    }
  } catch {
    /* private mode: just use the calendar */
  }
  return seasonForDate(now);
}

/* ---------- the season tints the sky and the ground lean toward ---------- */

/**
 * Sky/ground tints per season (pure data). These are LEANED INTO the
 * hour palettes (WorldSky.seasonize) at a fixed gentle strength — the
 * hour keeps its identity (midday stays midday), the season breathes
 * through. Winter is soft pale FROST: milky whites, warm horizon,
 * sage-frost grass — deliberately never indigo/blue-dominant and
 * never dark (the world stays dreamy per ETHICS).
 */
export interface SeasonTint {
  /* the day sky leans (strength SEASON_DAY_STRENGTH) */
  skyTop: string;
  skyMid: string;
  skyLow: string;
  skyHorizon: string;
  /* the night sky leans (strength SEASON_NIGHT_STRENGTH — night stays night) */
  nightTop: string;
  nightMid: string;
  nightLow: string;
  nightHorizon: string;
  cloudTint: string;
  grassBase: string;
  grassDark: string;
  grassLight: string;
  hemiGround: string;
  fogColor: string;
}

export const SEASON_TINTS: Record<Season, SeasonTint> = {
  spring: {
    skyTop: '#9fd8e8',
    skyMid: '#b8e6d8',
    skyLow: '#e2f6e2',
    skyHorizon: '#fdeef2',
    nightTop: '#16294a',
    nightMid: '#22406b',
    nightLow: '#294a6c',
    nightHorizon: '#3e5f80',
    cloudTint: '#fff5f8',
    grassBase: '#8cce62',
    grassDark: '#5fae48',
    grassLight: '#b2e88a',
    hemiGround: '#55883f',
    fogColor: '#fdeef2',
  },
  summer: {
    skyTop: '#5ab8de',
    skyMid: '#a5dcf0',
    skyLow: '#e8f4cf',
    skyHorizon: '#fff3c8',
    nightTop: '#152a46',
    nightMid: '#24436b',
    nightLow: '#2e5070',
    nightHorizon: '#4a6478',
    cloudTint: '#fffbe8',
    grassBase: '#8cc456',
    grassDark: '#639c40',
    grassLight: '#b8dc82',
    hemiGround: '#5a7f38',
    fogColor: '#fff3c8',
  },
  autumn: {
    skyTop: '#7fb2d8',
    skyMid: '#cfd8b8',
    skyLow: '#f0e3c0',
    skyHorizon: '#f7ddb0',
    nightTop: '#1c2740',
    nightMid: '#33405c',
    nightLow: '#41485f',
    nightHorizon: '#565470',
    cloudTint: '#fff3dd',
    grassBase: '#a8a052',
    grassDark: '#847c3e',
    grassLight: '#cfc274',
    hemiGround: '#7a6b35',
    fogColor: '#f7ddb0',
  },
  winter: {
    skyTop: '#8fc8e0',
    skyMid: '#d8ecf0',
    skyLow: '#f0f6f4',
    skyHorizon: '#fdf6ea',
    nightTop: '#1e3048',
    nightMid: '#3a4f6a',
    nightLow: '#4a607a',
    nightHorizon: '#6a7d92',
    cloudTint: '#ffffff',
    grassBase: '#c8d8c2',
    grassDark: '#9db898',
    grassLight: '#e8f2e4',
    hemiGround: '#8fa890',
    fogColor: '#fdf6ea',
  },
};

/* ---------- the living dressing the 3D world wears per season ---------- */

/**
 * Season colors for the world's living things (pure data). WorldApp
 * eases between two dressings with the SAME slow monotonic blend the
 * sky uses (lerpSeasonDressing) — a child never sees the meadow snap.
 * Every value is final hex; consumers only apply what they receive.
 */
export interface SeasonDressing {
  /** wild grass tufts (white texture, tinted) */
  tuft: string;
  shrub: string;
  /** wild flowers — the three base slots (rose / honey / meadow) */
  flower: [string, string, string];
  /** meadow tree crowns (spring fresh, summer deep, autumn amber, winter sage-frost) */
  leaf: string;
  stem: string;
  /** meadow flower heads */
  petal: [string, string, string];
  /** butterfly wing accents (three, one per butterfly) */
  creature: [string, string, string];
  fish: string;
  firefly: string;
}

export const SEASON_DRESSINGS: Record<Season, SeasonDressing> = {
  spring: {
    tuft: '#a8e07e',
    shrub: '#5fae4e',
    flower: ['#ffd6e8', '#fff3b8', '#ffb7d0'],
    leaf: '#6db85a',
    stem: '#57a04a',
    petal: ['#f6c1d2', '#f7e6a2', '#d8f0e0'],
    creature: ['#ffd6e8', '#a8e07e', '#f2549a'],
    fish: '#ffb0a0',
    firefly: '#ffe9a6',
  },
  summer: {
    tuft: '#9ccc66',
    shrub: '#4f9a42',
    flower: ['#ffd76a', '#ffab66', '#fff3b0'],
    leaf: '#4f9a42',
    stem: '#4a9040',
    petal: ['#ffd76a', '#f7b26a', '#f2e2a0'],
    creature: ['#ffd76a', '#f2549a', '#7dffb8'],
    fish: '#ffb066',
    firefly: '#fff3b0',
  },
  autumn: {
    tuft: '#c8b060',
    shrub: '#a8783a',
    flower: ['#ffab66', '#e8955c', '#d86a4a'],
    leaf: '#c8823c',
    stem: '#8a7a3c',
    petal: ['#f2c179', '#e8955c', '#d86a4a'],
    creature: ['#ffab66', '#ffd76a', '#e86a5c'],
    fish: '#f2955c',
    firefly: '#ffd0a0',
  },
  winter: {
    tuft: '#dceee2',
    shrub: '#9db898',
    flower: ['#f0f6f4', '#ffe9f0', '#e2f2ea'],
    leaf: '#8fae90',
    stem: '#8aa08c',
    petal: ['#f0f6f4', '#ffe4ec', '#e6f2ea'],
    creature: ['#e8f4f2', '#ffd6e8', '#d8f0e8'],
    fish: '#c8dce8',
    firefly: '#f0f6e8',
  },
};

/* ---------- hex lerp helpers (self-contained; mirrors WorldSky's) ---------- */

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

function clamp255(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

export function lerpHex(a: string, b: string, k: number): string {
  const t = Math.max(0, Math.min(1, k));
  if (t <= 0) return a;
  if (t >= 1) return b;
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  return `#${clamp255(ca[0] + (cb[0] - ca[0]) * t).toString(16).padStart(2, '0')}${clamp255(
    ca[1] + (cb[1] - ca[1]) * t,
  )
    .toString(16)
    .padStart(2, '0')}${clamp255(ca[2] + (cb[2] - ca[2]) * t).toString(16).padStart(2, '0')}`;
}

/** A dressing between two seasons (pure): every color eases by k. */
export function lerpSeasonDressing(a: SeasonDressing, b: SeasonDressing, k: number): SeasonDressing {
  return {
    tuft: lerpHex(a.tuft, b.tuft, k),
    shrub: lerpHex(a.shrub, b.shrub, k),
    flower: [lerpHex(a.flower[0], b.flower[0], k), lerpHex(a.flower[1], b.flower[1], k), lerpHex(a.flower[2], b.flower[2], k)],
    leaf: lerpHex(a.leaf, b.leaf, k),
    stem: lerpHex(a.stem, b.stem, k),
    petal: [lerpHex(a.petal[0], b.petal[0], k), lerpHex(a.petal[1], b.petal[1], k), lerpHex(a.petal[2], b.petal[2], k)],
    creature: [
      lerpHex(a.creature[0], b.creature[0], k),
      lerpHex(a.creature[1], b.creature[1], k),
      lerpHex(a.creature[2], b.creature[2], k),
    ],
    fish: lerpHex(a.fish, b.fish, k),
    firefly: lerpHex(a.firefly, b.firefly, k),
  };
}

/* ---------- the classic garden's (2D map) season values ---------- */

/**
 * Garden-map season values (pure data): a soft veil color, a season
 * accent for the header line, and a faint meadow tint for the soil
 * bed. Veil alphas stay ≤ 0.12 and accents are very light — the map
 * stays fully readable (the unit test pins the contrast).
 */
export interface SeasonGarden {
  /** rgba veil painted over the map (behind the cards) */
  veil: string;
  /** the season line's accent (light — high contrast on the dark garden) */
  accent: string;
  /** the soil bed's faint seasonal tint */
  soil: string;
}

export const SEASON_GARDEN: Record<Season, SeasonGarden> = {
  spring: { veil: 'rgba(255, 214, 232, 0.10)', accent: '#ffd6e8', soil: 'rgba(140, 206, 98, 0.10)' },
  summer: { veil: 'rgba(255, 233, 166, 0.10)', accent: '#ffe9a6', soil: 'rgba(156, 204, 102, 0.10)' },
  autumn: { veil: 'rgba(255, 171, 102, 0.10)', accent: '#ffcf9e', soil: 'rgba(200, 176, 96, 0.12)' },
  winter: { veil: 'rgba(240, 246, 244, 0.12)', accent: '#eaf6f4', soil: 'rgba(220, 238, 226, 0.12)' },
};
