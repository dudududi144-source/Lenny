/* ============================================================
 * seasonJourney — מסע־העונה לשבוע: the festival of the week
 * (stage 2, work item 2.2 + GDD §7.3).
 *
 * The journey of the day (worldDaily) extends to the WEEK: every
 * local week, ONE named place across the continent hosts a small
 * festival — lanterns and pennants (WorldFestivalDressing), a warm
 * greeting when the child arrives. Deterministic in the ISO week
 * key, exactly like the daily journey is deterministic in the day
 * key — the festival is a PLACE that exists, never an event that
 * expires.
 *
 * NO FOMO (the criterion, verbatim: ללא פחד-החמצה — הפסטיבל חוזר):
 *   - the copy says, in the child's own language, that the festival
 *     ALWAYS RETURNS (the «הַפֶּסְטִיבָל חוֹזֵר» family of lines)
 *   - a missed festival is never named, never shamed, never counted
 *   - no countdown, no timer, no deadline language anywhere
 *   - visiting is offered, never rewarded with progress (ETHICS:
 *     the festival is value of its own, like every discovery)
 *
 * Pure: week math + pick + copy. The visit note lives in
 * world/worldFestival.ts (the worldDiary pattern, local only).
 * ============================================================ */

import { LANDMARKS } from '../world/WorldLayout';

/** The season-of-the-week festival's place id pool is LANDMARKS itself. */

/**
 * The ISO-8601 week key of a local date: `YYYY-Www`, where week 1 is
 * the week holding the year's first Thursday (the child's own
 * midnight — mirrors worldDaily's day-key pattern, one grain up).
 */
export function weekKeyFor(now: Date): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dayNum = (d.getDay() + 6) % 7; /* Mon=0..Sun=6 */
  d.setDate(d.getDate() - dayNum + 3); /* this week's Thursday */
  const isoYear = d.getFullYear();
  const jan4 = new Date(isoYear, 0, 4);
  const jan4Day = (jan4.getDay() + 6) % 7;
  const week1Mon = new Date(jan4);
  week1Mon.setDate(jan4.getDate() - jan4Day);
  const week = Math.floor((d.getTime() - week1Mon.getTime()) / 604_800_000) + 1;
  return `${isoYear}-W${String(week).padStart(2, '0')}`;
}

/** Small deterministic hash of the week key — the week's festival seed. */
export function weekHash(weekKey: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < weekKey.length; i++) {
    h ^= weekKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h = Math.imul(h ^ (h >>> 15), 0x2545f491) >>> 0;
  return (h ^ (h >>> 13)) >>> 0;
}

/**
 * The one festival place of the week: deterministic in the week key,
 * always a real landmark, fairly rotated across the whole continent.
 */
export function festivalPlaceForWeek(weekKey: string): string {
  if (LANDMARKS.length === 0) return '';
  return LANDMARKS[weekHash(weekKey) % LANDMARKS.length].id;
}

/** The festival of a given moment: week key + its place (pure). */
export function festivalForDate(now: Date): { week: string; place: string } {
  const week = weekKeyFor(now);
  return { week, place: festivalPlaceForWeek(week) };
}

/* ---------- the copy: warm, niqqud, plural/neutral, zero urgency ---------- */

/**
 * The festival's words. Everything here is an INVITATION or a
 * REASSURANCE — never a deadline. The returns line is the heart:
 * the festival always comes back, missing one costs nothing.
 */
export const FESTIVAL_TEXT = {
  /** the weekly festival always returns — the no-FOMO promise */
  returns: 'הַפֶּסְטִיבָל תָּמִיד חוֹזֵר — שָׁבוּעַ אַחַר שָׁבוּעַ, בְּמָקוֹם חָדָשׁ. וְאִם בַּפַּעַם הַזֹּאת לֹא הִסְפַּקְנוּ — אֵין שׁוּם דָּבָר, הוּא כְּבָר בַּדֶּרֶךְ.',
  /** the festival speaks of lights and flags, never of time left */
  dressing: 'נֵרוֹת וְדִגְלוֹנִים — הַפֶּסְטִיבָל בָּאָרֶץ!',
} as const;

/**
 * The festival's one word in the world diary (worldDiary.noteArrival —
 * the existing read-by-ParentLens API, no schema change): the FIRST
 * visit of the week is written there so the parent's lens sees the
 * festival too. Niqqud, so if a lens line ever quotes it, it reads
 * as Hebrew, never as a raw id.
 */
export const FESTIVAL_DIARY_ZONE = 'פֶּסְטִיבָל';

/** The welcome when the child arrives at the festival place. */
export function festivalGreeting(visited: boolean, placeName: string): string {
  if (visited) {
    return `שׁוּבְכֶם בַּפֶּסְטִיבָל בְּ${placeName}! הַנֵּרוֹת שֶׁלָּנוּ שָׂמְחִים לִרְאוֹת אֶתְכֶם.`;
  }
  return `הַפֶּסְטִיבָל הַגִּיעַ לְ${placeName}! בּוֹאוּ לִטְיוּל בֵּין הַנֵּרוֹת וְהַדִּגְלוֹנִים.`;
}
