/* ============================================================
 * SeasonJourney tests (stage 2.2) — the festival of the week.
 *
 * The journey of the day, one grain up: ONE named place hosts a
 * small festival every local week. The pins here mirror
 * WorldDaily.test.ts (determinism, real landmarks, honest
 * rollover) plus the no-FOMO charter pins: the returns-copy
 * exists, and NO urgency vocabulary can ever sneak into the
 * festival's words.
 * ============================================================ */

import { describe, expect, it } from 'vitest';
import { LANDMARKS } from '../world/WorldLayout';
import {
  FESTIVAL_DIARY_ZONE,
  FESTIVAL_TEXT,
  festivalForDate,
  festivalGreeting,
  festivalPlaceForWeek,
  weekHash,
  weekKeyFor,
} from '../content/seasonJourney';
import {
  WORLD_FESTIVAL_KEY,
  WorldFestival,
  coerceFestival,
  type FestivalState,
} from '../world/worldFestival';

function memoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k: string) => map.get(k) ?? null,
    key: (i: number) => [...map.keys()][i] ?? null,
    removeItem: (k: string) => void map.delete(k),
    setItem: (k: string, v: string) => void map.set(k, v),
  } as Storage;
}

/** The words the child can ever see from the festival, niqqud-stripped. */
function festivalWords(): string[] {
  const strip = (s: string): string => s.replace(/[\u0591-\u05C7]/g, '');
  const names = LANDMARKS.map((l) => l.name);
  return [
    FESTIVAL_TEXT.returns,
    FESTIVAL_TEXT.dressing,
    festivalGreeting(false, 'הָעֵץ הַגָּדוֹל'),
    festivalGreeting(true, 'הָעֵץ הַגָּדוֹל'),
    ...names.map((n) => festivalGreeting(false, n)),
    ...names.map((n) => festivalGreeting(true, n)),
    FESTIVAL_DIARY_ZONE,
  ].map(strip);
}

describe('seasonJourney — the ISO week key', () => {
  it('is the ISO-8601 week: YYYY-Www, week 1 holds the first Thursday', () => {
    expect(weekKeyFor(new Date(2026, 0, 1))).toBe('2026-W01'); /* Thu Jan 1 */
    expect(weekKeyFor(new Date(2026, 0, 4))).toBe('2026-W01'); /* the week ends Sunday */
    expect(weekKeyFor(new Date(2026, 0, 5))).toBe('2026-W02'); /* Monday starts the next */
    expect(weekKeyFor(new Date(2026, 0, 11))).toBe('2026-W02'); /* Sunday ends it */
    expect(weekKeyFor(new Date(2026, 0, 12))).toBe('2026-W03');
  });

  it('the ISO year flips mid-December (2025-W52 -> 2026-W01), and 2026 has 53 weeks', () => {
    expect(weekKeyFor(new Date(2025, 11, 28))).toBe('2025-W52'); /* Sunday */
    expect(weekKeyFor(new Date(2025, 11, 29))).toBe('2026-W01'); /* Monday */
    expect(weekKeyFor(new Date(2026, 11, 28))).toBe('2026-W53'); /* Jan 1 2026 is a Thursday */
    expect(weekKeyFor(new Date(2027, 0, 4))).toBe('2027-W01');
  });

  it('all seven days of one week share the key (the festival lasts the week)', () => {
    const keys = new Set<string>();
    for (let d = 5; d <= 11; d++) keys.add(weekKeyFor(new Date(2026, 0, d)));
    expect([...keys]).toEqual(['2026-W02']);
  });

  it('uses the child\'s local midnight (the day-key pattern, one grain up)', () => {
    /* 23:59 Sunday and 00:01 Monday are different WEEKS exactly when
       they are different days — Sunday night belongs to its own week */
    expect(weekKeyFor(new Date(2026, 0, 11, 23, 59))).toBe(weekKeyFor(new Date(2026, 0, 11)));
    expect(weekKeyFor(new Date(2026, 0, 12, 0, 1))).toBe('2026-W03');
  });

  it('weekHash is deterministic and 32-bit', () => {
    expect(weekHash('2026-W07')).toBe(weekHash('2026-W07'));
    expect(weekHash('2026-W07')).toBeLessThanOrEqual(0xffffffff);
    expect(weekHash('2026-W07')).not.toBe(weekHash('2026-W08'));
  });
});

describe('seasonJourney — the week\'s festival place', () => {
  it('is deterministic: the same week, the same place, on every device', () => {
    expect(festivalPlaceForWeek('2026-W07')).toBe(festivalPlaceForWeek('2026-W07'));
    expect(festivalForDate(new Date(2026, 1, 11)).place).toBe(festivalPlaceForWeek('2026-W07'));
  });

  it('always picks a real landmark (never an invented id)', () => {
    const valid = new Set<string>(LANDMARKS.map((l) => l.id));
    for (let w = 1; w <= 60; w++) {
      const key = `2026-W${String(w).padStart(2, '0')}`;
      expect(valid.has(festivalPlaceForWeek(key)), key).toBe(true);
    }
  });

  it('rotates fairly across the continent — the festival travels', () => {
    const places = new Set<string>();
    for (let w = 1; w <= 30; w++) {
      places.add(festivalPlaceForWeek(`2026-W${String(w).padStart(2, '0')}`));
    }
    expect(places.size).toBeGreaterThanOrEqual(12); /* 30 weeks, 129 landmarks */
  });

  it('festivalForDate pairs the week with its own place', () => {
    const f = festivalForDate(new Date(2026, 1, 11)); /* a Wednesday in W07 */
    expect(f.week).toBe('2026-W07');
    expect(f.place).toBe('honey-tree'); /* pinned: stage 2's +7 places shifted the rotation */
  });
});

describe('worldFestival — the honest visit note (the worldDaily pattern)', () => {
  it('a fresh week offers its festival — one place, nothing visited', () => {
    const now = new Date(2026, 1, 11);
    const festival = new WorldFestival(memoryStorage(), () => now);
    const state = festival.current();
    expect(state.week).toBe('2026-W07');
    expect(state.place).toBe(festivalPlaceForWeek('2026-W07'));
    expect(state.visited).toBe(false);
  });

  it('the visit note is idempotent and warms the welcome', () => {
    const festival = new WorldFestival(memoryStorage(), () => new Date(2026, 1, 11));
    expect(festival.current().visited).toBe(false);
    expect(festival.markVisited().visited).toBe(true);
    expect(festival.markVisited().visited).toBe(true); /* twice greeted, still one note */
    expect(festival.current().visited).toBe(true);
  });

  it('rolls over for free: a new week picks a fresh place and forgets nothing', () => {
    const storage = memoryStorage();
    let now = new Date(2026, 1, 11); /* W07 */
    const festival = new WorldFestival(storage, () => now);
    festival.current();
    festival.markVisited();

    now = new Date(2026, 1, 18); /* W08 — the week turned */
    const second = festival.current();
    expect(second.week).toBe('2026-W08');
    expect(second.place).toBe(festivalPlaceForWeek('2026-W08'));
    expect(second.visited).toBe(false); /* a missed or new week is never owed */
    /* the stored schema is EXACTLY {week, place, visited} — no streak,
       no count, no history: a missed festival leaves no trace at all */
    const raw = JSON.parse(storage.getItem(WORLD_FESTIVAL_KEY)!) as FestivalState;
    expect(Object.keys(raw).sort()).toEqual(['place', 'visited', 'week']);
    expect(raw.visited).toBe(false);
  });

  it('coerceFestival is hostile to garbage and to invented places', () => {
    expect(coerceFestival(null)).toEqual({ week: '', place: '', visited: false });
    expect(coerceFestival('hello')).toEqual({ week: '', place: '', visited: false });
    expect(coerceFestival({ week: 'soon', place: 'moon', visited: 'yes' })).toEqual({
      week: '',
      place: '',
      visited: false,
    });
    const ok = coerceFestival({ week: '2026-W07', place: 'heron-reed', visited: true });
    expect(ok).toEqual({ week: '2026-W07', place: 'heron-reed', visited: true });
  });

  it('survives a corrupt store and private mode — the festival plays anyway', () => {
    const storage = memoryStorage();
    storage.setItem(WORLD_FESTIVAL_KEY, '{not json');
    const festival = new WorldFestival(storage, () => new Date(2026, 1, 11));
    expect(festival.current().place).toBe(festivalPlaceForWeek('2026-W07'));
    const throwing = {
      getItem: () => {
        throw new Error('quota');
      },
      setItem: () => {
        throw new Error('quota');
      },
    } as unknown as Storage;
    const festival2 = new WorldFestival(throwing, () => new Date(2026, 1, 11));
    expect(festival2.current().visited).toBe(false);
    expect(festival2.markVisited().visited).toBe(true); /* in memory, best effort */
  });

  it('keeps the documented storage key', () => {
    expect(WORLD_FESTIVAL_KEY).toBe('lenny-world-festival-v1');
  });
});

describe('the festival\'s words — warm, niqqud, and free of urgency', () => {
  it('says, out loud, that the festival ALWAYS returns (the no-FOMO promise)', () => {
    expect(FESTIVAL_TEXT.returns).toContain('הַפֶּסְטִיבָל');
    expect(FESTIVAL_TEXT.returns).toContain('חוֹזֵר');
    expect(FESTIVAL_TEXT.returns).toContain('תָּמִיד');
    /* and a missed visit is never named or shamed */
    expect(FESTIVAL_TEXT.returns).toContain('אֵין שׁוּם דָּבָר');
  });

  it('describes lights and flags — never a task or a deadline', () => {
    expect(FESTIVAL_TEXT.dressing).toContain('נֵרוֹת');
    expect(FESTIVAL_TEXT.dressing).toContain('דִגְלוֹנִים');
  });

  it('greets the first hello and the return differently, both naming the place', () => {
    const name = 'טַחֲנַת הָרוּחַ';
    const first = festivalGreeting(false, name);
    const again = festivalGreeting(true, name);
    expect(first).not.toBe(again);
    expect(first).toContain(name);
    expect(again).toContain(name);
    expect(first).toContain('בּוֹאוּ'); /* the house plural voice */
  });

  it('the diary line is one Hebrew word that fits the diary\'s zone-key contract', () => {
    expect(FESTIVAL_DIARY_ZONE).toMatch(/^[\u0590-\u05FF]+$/u);
    expect(FESTIVAL_DIARY_ZONE.length).toBeLessThanOrEqual(40);
  });

  it('ZERO urgency/countdown vocabulary can ever appear in the festival copy', () => {
    /* scan every place's greetings with every banned pressure word —
       a countdown, a deadline, a shame line: none may ever exist */
    const banned = [
      'רק היום', 'מהר', 'הזדמנות', 'אחרון', 'נגמר', 'מסתיים', 'לפני ש',
      'ספירה', 'טיימר', 'דדליין', 'אל תפספסו', 'חבל שפספסתם', 'ממהרים',
      'countdown', 'hurry', 'last chance', "don't miss", 'limited time', 'ends soon', 'expires', 'streak',
    ];
    for (const word of banned) {
      for (const line of festivalWords()) {
        expect(line.toLowerCase().includes(word), `festival copy must never say "${word}"`).toBe(false);
      }
    }
  });

  it('every child-facing line carries niqqud', () => {
    const hasNiqqud = (s: string): boolean => /[\u0591-\u05C7]/.test(s);
    expect(hasNiqqud(FESTIVAL_TEXT.returns)).toBe(true);
    expect(hasNiqqud(FESTIVAL_TEXT.dressing)).toBe(true);
    expect(hasNiqqud(festivalGreeting(false, 'הָעֵץ הַגָּדוֹל'))).toBe(true);
    expect(hasNiqqud(festivalGreeting(true, 'הָעֵץ הַגָּדוֹל'))).toBe(true);
  });
});
