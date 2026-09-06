/* ============================================================
 * Seasons tests (stage 2.2) — the garden turns with the year.
 *
 * The season changes the LIGHT, never the difficulty (ETHICS):
 * so the contract here is the mapping itself, the override, and
 * the palettes' completeness/warmth — the same audit the day
 * cycle got (DayCycle.test.ts / WorldSky.test.ts), one grain up.
 * ============================================================ */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  SEASON_DRESSINGS,
  SEASON_GARDEN,
  SEASON_NAMES,
  SEASON_TINTS,
  lerpHex,
  lerpSeasonDressing,
  seasonForDate,
  seasonLine,
  seasonNow,
  type Season,
  type SeasonDressing,
  type SeasonGarden,
  type SeasonTint,
} from '../content/seasons';
import { MIDDAY_PALETTE, paletteForPhase, seasonize } from '../world/WorldSky';

const SEASONS: Season[] = ['spring', 'summer', 'autumn', 'winter'];

function rgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

/** Relative luminance (WCAG), 0..1 — for the light-on-dark sanity pins. */
function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const HEX = /^#[0-9a-fA-F]{6}$/;
const COLOR = /^(#[0-9a-fA-F]{6}|rgba\(\s*\d+,\s*\d+,\s*\d+,\s*[\d.]+\))$/;

describe('seasons — the local calendar picks the season', () => {
  it('meteorological quarters: Mar-May spring, Jun-Aug summer, Sep-Nov autumn, Dec-Feb winter', () => {
    /* dates built with local components — the child's own calendar */
    expect(seasonForDate(new Date(2026, 2, 1))).toBe('spring'); /* Mar 1 */
    expect(seasonForDate(new Date(2026, 4, 31))).toBe('spring'); /* May 31 */
    expect(seasonForDate(new Date(2026, 5, 1))).toBe('summer'); /* Jun 1 */
    expect(seasonForDate(new Date(2026, 7, 31))).toBe('summer'); /* Aug 31 */
    expect(seasonForDate(new Date(2026, 8, 1))).toBe('autumn'); /* Sep 1 */
    expect(seasonForDate(new Date(2026, 10, 30))).toBe('autumn'); /* Nov 30 */
    expect(seasonForDate(new Date(2026, 11, 1))).toBe('winter'); /* Dec 1 */
    expect(seasonForDate(new Date(2027, 1, 28))).toBe('winter'); /* Feb 28 */
    expect(seasonForDate(new Date(2028, 1, 29))).toBe('winter'); /* leap Feb 29 */
    expect(seasonForDate(new Date(2026, 0, 15))).toBe('winter'); /* Jan 15 */
  });

  it('every season carries its niqqud name — אָבִיב קַיִץ סְתָיו חֹרֶף', () => {
    expect(Object.keys(SEASON_NAMES).sort()).toEqual([...SEASONS].sort());
    expect(SEASON_NAMES.spring).toBe('אָבִיב');
    expect(SEASON_NAMES.summer).toBe('קַיִץ');
    expect(SEASON_NAMES.autumn).toBe('סְתָיו');
    expect(SEASON_NAMES.winter).toBe('חֹרֶף');
  });

  it('the garden header line names the season, in the house plural/neutral voice', () => {
    for (const s of SEASONS) {
      expect(seasonLine(s)).toContain('הַעוֹנָה');
      expect(seasonLine(s)).toContain(SEASON_NAMES[s]);
      /* no gendered imperatives ever — the line is a statement, not a command */
      expect(seasonLine(s)).not.toMatch(/בֹּאִי|שִׂימִי|הִסְתַּכְּלִי|זָכְרִי/);
    }
  });

  it('the override (e2e/debug) is honored and validated — the lenny-hour-override pattern', () => {
    const date = new Date(2026, 7, 15); /* a mid-August day = summer */
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => (k === 'lenny-season-override' ? 'autumn' : null),
      setItem: () => undefined,
    });
    expect(seasonNow(date)).toBe('autumn'); /* the override beats the calendar */

    vi.stubGlobal('localStorage', {
      getItem: (k: string) => (k === 'lenny-season-override' ? 'hot' : null),
      setItem: () => undefined,
    });
    expect(seasonNow(date)).toBe('summer'); /* an invalid override is ignored */

    vi.stubGlobal('localStorage', {
      getItem: (k: string) => (k === 'lenny-season-override' ? 'winter' : null),
      setItem: () => undefined,
    });
    expect(seasonNow(new Date(2026, 5, 10))).toBe('winter'); /* any date, any season */

    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined });
    expect(seasonNow(date)).toBe('summer'); /* no override — the real calendar */
    vi.unstubAllGlobals();
  });
});

describe('season tints — complete, parseable, and warm', () => {
  const TINT_FIELDS = [
    'skyTop', 'skyMid', 'skyLow', 'skyHorizon',
    'nightTop', 'nightMid', 'nightLow', 'nightHorizon',
    'cloudTint', 'grassBase', 'grassDark', 'grassLight', 'hemiGround', 'fogColor',
  ] as const;

  it('all four seasons are fully specified with the same fields, every color parses', () => {
    for (const s of SEASONS) {
      const t: SeasonTint = SEASON_TINTS[s];
      expect(t).toBeTruthy();
      expect(Object.keys(t).sort()).toEqual([...TINT_FIELDS].sort());
      for (const f of TINT_FIELDS) expect(t[f], `${s}.${f}`).toMatch(HEX);
    }
  });

  it('the season leans into the hour gently — the hour keeps its identity', () => {
    for (const s of SEASONS) {
      const day = seasonize(paletteForPhase('midday'), s);
      expect(day.sun).not.toBeNull(); /* midday stays midday */
      expect(day.moon).toBe(false);
      expect(day.stars).toBe(0);
      /* every leaned color sits BETWEEN the base and the season tint (0 < k < 1) */
      for (const f of ['skyTop', 'skyMid', 'grassBase', 'fogColor'] as const) {
        const a = rgb(paletteForPhase('midday')[f]);
        const b = rgb(SEASON_TINTS[s][f]);
        const v = rgb(day[f]);
        for (let i = 0; i < 3; i++) {
          const lo = Math.min(a[i], b[i]);
          const hi = Math.max(a[i], b[i]);
          expect(v[i]).toBeGreaterThanOrEqual(lo);
          expect(v[i]).toBeLessThanOrEqual(hi);
        }
      }
      const night = seasonize(paletteForPhase('night'), s);
      expect(night.moon).toBe(true); /* night stays night */
      expect(night.stars).toBe(paletteForPhase('night').stars);
      /* the night sky leans toward the season's own NIGHT stops, never the day's */
      expect(night.skyTop).toBe(lerpHex(paletteForPhase('night').skyTop, SEASON_TINTS[s].nightTop, 0.2));
    }
  });

  it('is deterministic — the same hour and season paint the same sky', () => {
    const a = seasonize(MIDDAY_PALETTE, 'autumn');
    const b = seasonize(MIDDAY_PALETTE, 'autumn');
    expect(a).toEqual(b);
    expect(a).not.toEqual(MIDDAY_PALETTE); /* the season is actually in the air */
  });

  it('winter is soft pale FROST — never indigo/blue-dominant, never gloomy', () => {
    const t = SEASON_TINTS.winter;
    for (const f of ['skyTop', 'skyMid', 'skyLow', 'skyHorizon'] as const) {
      const [r, g, b] = rgb(t[f]);
      expect(Math.min(r, g, b), `winter ${f} must stay pale`).toBeGreaterThanOrEqual(140);
      expect(b - r, `winter ${f} must never go indigo`).toBeLessThanOrEqual(90);
    }
    /* the frost grass is sage — green leads, blue never does */
    for (const f of ['grassBase', 'grassDark', 'grassLight'] as const) {
      const [, g, b] = rgb(t[f]);
      expect(g, `winter ${f} stays a living green`).toBeGreaterThan(b);
    }
    /* the fog is warm milk, not a gray wall */
    const [r, g, b] = rgb(t.fogColor);
    expect(r).toBeGreaterThanOrEqual(250);
    expect(r).toBeGreaterThanOrEqual(g);
    expect(g).toBeGreaterThanOrEqual(b);
    expect(luminance(t.fogColor)).toBeGreaterThan(0.9);
  });

  it('every season keeps a warm, light horizon — the garden never turns gloomy', () => {
    for (const s of SEASONS) {
      expect(luminance(SEASON_TINTS[s].skyHorizon), `${s} horizon`).toBeGreaterThan(0.7);
      expect(luminance(SEASON_TINTS[s].cloudTint), `${s} clouds`).toBeGreaterThan(0.85);
    }
  });
});

describe('season dressings — the living world wears the year', () => {
  const DRESSING_FIELDS = [
    'tuft', 'shrub', 'flower', 'leaf', 'stem', 'petal', 'creature', 'fish', 'firefly',
  ] as const;

  it('all four seasons are fully specified with the same fields, every color parses', () => {
    for (const s of SEASONS) {
      const d: SeasonDressing = SEASON_DRESSINGS[s];
      expect(Object.keys(d).sort()).toEqual([...DRESSING_FIELDS].sort());
      expect(d.flower).toHaveLength(3);
      expect(d.petal).toHaveLength(3);
      expect(d.creature).toHaveLength(3);
      for (const f of DRESSING_FIELDS) {
        const v = d[f];
        const colors = Array.isArray(v) ? v : [v];
        for (const c of colors) expect(c, `${s}.${f}`).toMatch(HEX);
      }
    }
  });

  it('the seasons read as the year: spring blossom-greens, summer golds, autumn amber, winter pale frost', () => {
    /* spring's wild flowers bloom pink/white; summer's bloom gold */
    expect(SEASON_DRESSINGS.spring.flower[0]).toMatch(/ffd6e8|ffb7d0/i);
    expect(parseInt(SEASON_DRESSINGS.summer.flower[0].slice(1, 3), 16)).toBe(255); /* full red-gold */
    /* autumn's crown is amber (red leads green leads blue) */
    const [ar, ag, ab] = SEASON_DRESSINGS.autumn.leaf.replace('#', '').match(/../g)!.map((h) => parseInt(h, 16));
    expect(ar).toBeGreaterThan(ag);
    expect(ag).toBeGreaterThan(ab);
    /* winter's crown is pale sage — light, never a dark soggy brown */
    expect(luminance(SEASON_DRESSINGS.winter.leaf)).toBeGreaterThan(0.35);
  });

  it('the dressing lerp is monotonic and exact at the ends', () => {
    const a = SEASON_DRESSINGS.summer;
    const b = SEASON_DRESSINGS.autumn;
    expect(lerpSeasonDressing(a, b, 0)).toEqual(a);
    expect(lerpSeasonDressing(a, b, 1)).toEqual(b);
    const mid = lerpSeasonDressing(a, b, 0.5);
    for (const f of DRESSING_FIELDS) {
      const va = Array.isArray(a[f]) ? (a[f] as string[]) : [a[f] as string];
      const vb = Array.isArray(b[f]) ? (b[f] as string[]) : [b[f] as string];
      const vm = Array.isArray(mid[f]) ? (mid[f] as string[]) : [mid[f] as string];
      va.forEach((_, i) => {
        const ca = rgb(va[i]);
        const cb = rgb(vb[i]);
        const cm = rgb(vm[i]);
        for (let ch = 0; ch < 3; ch++) {
          expect(cm[ch]).toBeGreaterThanOrEqual(Math.min(ca[ch], cb[ch]));
          expect(cm[ch]).toBeLessThanOrEqual(Math.max(ca[ch], cb[ch]));
        }
      });
    }
  });

  it('lerpHex holds its endpoints and stays deterministic', () => {
    expect(lerpHex('#000000', '#ffffff', 0)).toBe('#000000');
    expect(lerpHex('#000000', '#ffffff', 1)).toBe('#ffffff');
    expect(lerpHex('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(lerpHex('#000000', '#ffffff', 2)).toBe('#ffffff'); /* clamped */
    expect(lerpHex('#000000', '#ffffff', -1)).toBe('#000000'); /* clamped */
    expect(lerpHex('#0a0b0c', '#0a0b0c', 0.7)).toBe('#0a0b0c');
  });
});

describe('the classic garden map wears the season too', () => {
  it('all four seasons carry veil + accent + soil', () => {
    for (const s of SEASONS) {
      const g: SeasonGarden = SEASON_GARDEN[s];
      expect(Object.keys(g).sort()).toEqual(['accent', 'soil', 'veil'].sort());
      expect(g.accent).toMatch(HEX);
    }
  });

  it('the veil is a whisper (alpha <= 0.12) — the map stays fully readable', () => {
    for (const s of SEASONS) {
      const m = SEASON_GARDEN[s].veil.match(/^rgba\(\s*\d+,\s*\d+,\s*\d+,\s*([\d.]+)\)$/);
      expect(m, `${s} veil is an rgba color`).not.toBeNull();
      expect(Number(m![1]), `${s} veil alpha`).toBeLessThanOrEqual(0.12);
    }
  });

  it('the season accent is light-on-dark — readable on the night garden', () => {
    for (const s of SEASONS) {
      /* the garden's base is a deep dark (luminance ≈ 0.03): a light
         accent (≥ 0.65) yields a contrast ratio far above 4.5:1 */
      expect(luminance(SEASON_GARDEN[s].accent), `${s} accent contrast`).toBeGreaterThan(0.65);
    }
  });
});

describe('seasons are VISUAL ONLY — nothing here can steer gameplay', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('every season data structure carries colors and nothing else', () => {
    /* a deep walk: every leaf value is a color string — no numbers,
       no booleans, no difficulty knobs hiding in the data */
    const walk = (v: unknown, path: string): void => {
      if (Array.isArray(v)) {
        v.forEach((x, i) => walk(x, `${path}[${i}]`));
        return;
      }
      if (typeof v === 'object' && v !== null) {
        for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`);
        return;
      }
      expect(typeof v, path).toBe('string');
      expect(v as string, path).toMatch(COLOR);
    };
    for (const s of SEASONS) {
      walk(SEASON_TINTS[s], `tints.${s}`);
      walk(SEASON_DRESSINGS[s], `dressings.${s}`);
      walk(SEASON_GARDEN[s], `garden.${s}`);
    }
  });
});
