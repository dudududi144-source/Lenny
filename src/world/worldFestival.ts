/* ============================================================
 * worldFestival — the festival-of-the-week visit note (stage 2.2).
 *
 * Mirrors worldDaily / worldDiary (its pattern; worldDaily itself is
 * untouched): localStorage only, defensive reads, week-keyed, local
 * only, identifier-free. It records exactly ONE thing — whether THIS
 * week's festival place was already greeted — so the welcome can be
 * warm on a first hello and warmer on a return. No rewards, no
 * streaks, no counts of missed weeks: a missed festival leaves no
 * trace at all (ETHICS §2#6 — the festival always returns).
 *
 * Storage contract:
 *   - key `lenny-world-festival-v1`
 *   - schema: { week: 'YYYY-Www', place: string, visited: boolean }
 *     — place validated against WorldLayout.LANDMARKS, no free text
 *
 * Pure + storage/now-injectable (the worldQuests pattern).
 * ============================================================ */

import { festivalPlaceForWeek, weekKeyFor } from '../content/seasonJourney';
import { LANDMARKS } from './WorldLayout';

export const WORLD_FESTIVAL_KEY = 'lenny-world-festival-v1';

export interface FestivalState {
  week: string;
  place: string;
  visited: boolean;
}

type StorageLike = Pick<Storage, 'getItem' | 'setItem'>;

const VALID = new Set<string>(LANDMARKS.map((l) => l.id));

export function coerceFestival(raw: unknown): FestivalState {
  if (typeof raw !== 'object' || raw === null) return { week: '', place: '', visited: false };
  const r = raw as Record<string, unknown>;
  const week = typeof r.week === 'string' && /^\d{4}-W\d{2}$/.test(r.week) ? r.week : '';
  const place = typeof r.place === 'string' && VALID.has(r.place) ? r.place : '';
  return { week, place, visited: r.visited === true };
}

export class WorldFestival {
  private storage: StorageLike;
  private now: () => Date;

  constructor(storage: StorageLike = localStorage, now: () => Date = () => new Date()) {
    this.storage = storage;
    this.now = now;
  }

  private read(): FestivalState {
    try {
      const raw = this.storage.getItem(WORLD_FESTIVAL_KEY);
      if (!raw) return { week: '', place: '', visited: false };
      return coerceFestival(JSON.parse(raw) as unknown);
    } catch {
      return { week: '', place: '', visited: false }; /* private mode — the festival plays anyway */
    }
  }

  private write(state: FestivalState): void {
    try {
      this.storage.setItem(WORLD_FESTIVAL_KEY, JSON.stringify(state));
    } catch {
      /* private mode — this week's festival still stands, nothing persists */
    }
  }

  /**
   * This week's festival state (rollover is free): a new week picks a
   * fresh place and forgets nothing — there is nothing to remember.
   */
  current(): FestivalState {
    const week = weekKeyFor(this.now());
    const state = this.read();
    if (state.week !== week || state.place !== festivalPlaceForWeek(week)) {
      const fresh: FestivalState = { week, place: festivalPlaceForWeek(week), visited: false };
      this.write(fresh);
      return fresh;
    }
    return state;
  }

  /** The festival place was arrived at (idempotent, best effort). */
  markVisited(): FestivalState {
    const state = this.current();
    if (!state.visited) {
      state.visited = true;
      this.write(state);
    }
    return state;
  }
}
