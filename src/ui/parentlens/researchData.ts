/* ============================================================
   researchData — stage 3.1 "מצב-מחקר" (master plan §12.6).

   ONE aggregates file, ONLY behind the parent gate + explicit
   consent, default OFF. The file holds counts and rungs — no
   name, no raw event stream, no moment-level timestamps of the
   child — and NOTHING is ever sent anywhere: the parent
   downloads the file herself (a client-side blob) and holds it.
   The charter's data clause (ETHICS §2#3/§8) stays intact; this
   is the single documented exception (ETHICS §8), revocable at
   any moment — and revoking deletes the pseudonym with it.

   Design contract:
   - every localStorage touch for the two research keys lives
     HERE as file-local consts (the ethics gate resolves keys
     single-hop, per file);
   - aggregates are computed fresh from the read-only core
     stores (the lensData pattern), never cached;
   - buildResearchFile() THROWS without consent — the UI may
     disable the button, the data layer enforces the truth.
   ============================================================ */

import { finishedCount, qualityCount, type GardenData } from '../../games/core/ProgressStore';
import { PlayerModel } from '../../games/core/PlayerModel';
import { AdaptiveDifficulty } from '../../games/core/AdaptiveDifficulty';
import { WorldDiary, dayKeyFor, type WorldDiaryData } from '../../world/worldDiary';
import { WorldQuests } from '../../world/worldQuests';
import { countRegionsFound, loadFound } from '../../world/worldFound';
import { loadCrystals } from '../../world/worldCollect';
import { loadAcornSave } from '../../world/worldAcorns';
import { loadWardrobe } from '../../world/worldWardrobe';
import { LANDMARKS } from '../../world/WorldLayout';
import { ZONES } from '../../data/garden';

export const RESEARCH_CONSENT_KEY = 'lenny-research-consent';
export const RESEARCH_CHILD_ID_KEY = 'lenny-research-child-id';
export const RESEARCH_SCHEMA = 'lenny-research-aggregates/1';

/* file-local store keys (whitelisted in scripts/ethics-gate.config.json;
   they are re-read raw here — read-only — for shapes the classes
   keep private) */
const SIG_KEY = 'lenny-signals-v1';
const DDA_KEY = 'lenny-dda-v1';
const FINISHES_KEY = 'lenny-game-finishes-v1';

export interface ResearchZoneAgg {
  finished: number;
  quality: number;
  ddaRounds: number;
  ddaTier: number | null; /* 1..4, the rung the parent sees; null = no history */
  best: number | null; /* the child's own best; null = never finished */
}

export interface ResearchSignalsAgg {
  eventsTotal: number;
  byKind: Record<string, number>;
  errorKinds: Record<string, number>;
  avgReactionMs: number | null;
}

export interface ResearchWorldAgg {
  minutes30: number;
  opens30: number;
  arrivals30: number;
  picks30: number;
  gathers30: number;
  well30: number;
  missions30: number;
  questCompletions: Record<string, number>;
  landmarksFound: number;
  landmarksTotal: number;
  regionsFound: number;
  crystalsFound: number;
  acornsGathered: number;
  scarvesOwned: number;
}

export interface ResearchAggregates {
  schema: string;
  childId: string;
  exportedAt: string; /* the parent's action moment — never child data */
  garden: {
    firstSeenDay: string | null; /* day grain — the diary's own convention */
    lights: number;
    approxMinutes: number;
    zoneRounds: number;
    zones: Record<string, ResearchZoneAgg>; /* only zones with real history */
  };
  skills: Record<string, number>; /* correct attempts per skill id */
  signals: ResearchSignalsAgg;
  world: ResearchWorldAgg;
  finishes: Record<string, number>; /* per game spec, counts only */
}

/* ---------- pure aggregation (unit-pinned) ---------- */

interface RawEvent {
  t: number;
  kind: string;
  skill: string;
  detail?: string;
  reactionMs?: number;
}

interface RawSignals {
  events?: RawEvent[];
  correctSkills?: Record<string, number>;
}

export function aggregateEvents(events: RawEvent[]): ResearchSignalsAgg {
  const byKind: Record<string, number> = {};
  const errorKinds: Record<string, number> = {};
  let reactions = 0;
  let reactionSum = 0;
  for (const e of events) {
    byKind[e.kind] = (byKind[e.kind] ?? 0) + 1;
    if (e.kind === 'error-type') {
      const key = e.detail || 'unknown';
      errorKinds[key] = (errorKinds[key] ?? 0) + 1;
    }
    if (typeof e.reactionMs === 'number' && Number.isFinite(e.reactionMs)) {
      reactions++;
      reactionSum += e.reactionMs;
    }
  }
  return {
    eventsTotal: events.length,
    byKind,
    errorKinds,
    avgReactionMs: reactions > 0 ? Math.round(reactionSum / reactions) : null,
  };
}

export function aggregateDiary30(diary: WorldDiaryData, nowMs: number): {
  minutes30: number;
  opens30: number;
  arrivals30: number;
  picks30: number;
  gathers30: number;
  well30: number;
  missions30: number;
} {
  const cutoff = dayKeyFor(nowMs - 30 * 86_400_000);
  let ms = 0;
  let opens = 0;
  let arrivals = 0;
  let picks = 0;
  let gathers = 0;
  let well = 0;
  let missions = 0;
  for (const [key, stat] of Object.entries(diary.days)) {
    if (key < cutoff) continue;
    ms += stat.ms;
    opens += stat.opens;
    arrivals += stat.arrivals;
    picks += stat.picks;
    gathers += stat.gathers ?? 0;
    well += stat.well ?? 0;
    missions += stat.missions ?? 0;
  }
  return {
    minutes30: Math.round(ms / 60_000),
    opens30: opens,
    arrivals30: arrivals,
    picks30: picks,
    gathers30: gathers,
    well30: well,
    missions30: missions,
  };
}

/** Only zones with real history make it into the file — quiet zones stay quiet. */
export function zoneAggregates(
  garden: GardenData,
  ddaRaw: Record<string, { rounds?: number }> | null,
  bests: Record<string, number>,
): Record<string, ResearchZoneAgg> {
  const out: Record<string, ResearchZoneAgg> = {};
  for (const zone of ZONES) {
    const finished = finishedCount(garden, zone.id);
    const quality = qualityCount(garden, zone.id);
    const ddaRounds = ddaRaw?.[zone.id]?.rounds ?? 0;
    const best = bests[zone.id];
    if (finished <= 0 && quality <= 0 && ddaRounds <= 0 && (best === undefined || best <= 0)) continue;
    let ddaTier: number | null = null;
    if (ddaRounds > 0) ddaTier = new AdaptiveDifficulty(zone.id).tier() + 1;
    out[zone.id] = {
      finished,
      quality,
      ddaRounds,
      ddaTier,
      best: best === undefined || best <= 0 ? null : best,
    };
  }
  return out;
}

/* ---------- read-only store readers (the lensData pattern) ---------- */

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function readBests(): Record<string, number> {
  const bests: Record<string, number> = {};
  try {
    for (const zone of ZONES) {
      const raw = localStorage.getItem(`lenny-best-${zone.id}`);
      if (raw) {
        const n = Number(raw);
        if (Number.isFinite(n) && n > 0) bests[zone.id] = n;
      }
    }
  } catch {
    /* no bests — quiet */
  }
  return bests;
}

/* ---------- consent + pseudonym lifecycle ---------- */

function mintId(): string {
  try {
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    return Math.floor(Math.random() * 0xffffffffffff).toString(16).padStart(12, '0');
  }
}

/** The local day consent was granted, or null — absent means OFF, the default. */
export function researchConsentDay(): string | null {
  try {
    const raw = localStorage.getItem(RESEARCH_CONSENT_KEY);
    return raw && raw.length > 0 ? raw : null;
  } catch {
    return null;
  }
}

/** The per-device research pseudonym — exists only while consent lives. */
export function researchChildId(): string | null {
  try {
    return localStorage.getItem(RESEARCH_CHILD_ID_KEY);
  } catch {
    return null;
  }
}

/** Record explicit consent (the local day) and mint the pseudonym once. */
export function grantResearchConsent(nowMs: number = Date.now()): string {
  const day = dayKeyFor(nowMs);
  let id = researchChildId();
  if (!id) {
    id = mintId();
    try {
      localStorage.setItem(RESEARCH_CHILD_ID_KEY, id);
    } catch {
      /* private mode: consent without persistence — export still works this session */
    }
  }
  try {
    localStorage.setItem(RESEARCH_CONSENT_KEY, day);
  } catch {
    /* same as above — the in-memory state of THIS call still returns the id */
  }
  return id;
}

/** Revoke consent — the pseudonym dies with it (a revoked id can never be re-linked). */
export function revokeResearchConsent(): void {
  try {
    localStorage.removeItem(RESEARCH_CONSENT_KEY);
  } catch { /* noop */ }
  try {
    localStorage.removeItem(RESEARCH_CHILD_ID_KEY);
  } catch { /* noop */ }
}

/* ---------- the aggregates file ---------- */

export function buildResearchAggregates(nowMs: number = Date.now()): ResearchAggregates {
  const childId = researchChildId();
  if (researchConsentDay() === null || !childId) {
    throw new Error('research export requires explicit consent (ETHICS §8 exception)');
  }
  const garden = readJson<GardenData>('lenny-garden') ?? {
    firstSeen: nowMs,
    lights: 0,
    zones: {},
    finished: {},
  };
  const signals = readJson<RawSignals>(SIG_KEY) ?? {};
  const events = Array.isArray(signals.events) ? signals.events : [];
  const player = new PlayerModel().snapshot();
  const ddaRaw = readJson<Record<string, { rounds?: number }>>(DDA_KEY);
  const diary = new WorldDiary().snapshot();
  const questDays = new WorldQuests().snapshot();

  let zoneRounds = 0;
  let approxSeconds = 0;
  for (const stat of Object.values(player.zones)) {
    zoneRounds += stat.rounds;
    approxSeconds += (stat.avgTime || 0) * stat.rounds;
  }

  const d30 = aggregateDiary30(diary, nowMs);
  const questCompletions: Record<string, number> = {};
  for (const [family, stat] of Object.entries(questDays.families ?? {})) {
    questCompletions[family] = stat.completions;
  }

  return {
    schema: RESEARCH_SCHEMA,
    childId,
    exportedAt: new Date(nowMs).toISOString(),
    garden: {
      firstSeenDay: garden.firstSeen ? dayKeyFor(garden.firstSeen) : null,
      lights: garden.lights || 0,
      approxMinutes: Math.max(1, Math.round(approxSeconds / 60)),
      zoneRounds,
      zones: zoneAggregates(garden, ddaRaw, readBests()),
    },
    skills: { ...(signals.correctSkills ?? {}) },
    signals: aggregateEvents(events),
    world: {
      minutes30: d30.minutes30,
      opens30: d30.opens30,
      arrivals30: d30.arrivals30,
      picks30: d30.picks30,
      gathers30: d30.gathers30,
      well30: d30.well30,
      missions30: d30.missions30,
      questCompletions,
      landmarksFound: loadFound().length,
      landmarksTotal: LANDMARKS.length,
      regionsFound: countRegionsFound(loadFound()),
      crystalsFound: loadCrystals().length,
      acornsGathered: loadAcornSave().ids.length,
      scarvesOwned: loadWardrobe().owned.length,
    },
    finishes: readJson<Record<string, number>>(FINISHES_KEY) ?? {},
  };
}

export interface ResearchFile {
  name: string;
  json: string;
}

export function buildResearchFile(nowMs: number = Date.now()): ResearchFile {
  const agg = buildResearchAggregates(nowMs);
  return {
    name: `lenny-research-${agg.childId}.json`,
    json: `${JSON.stringify(agg, null, 2)}\n`,
  };
}

/** The one and only delivery path: a local blob the parent saves herself. */
export function downloadResearchAggregates(nowMs: number = Date.now()): ResearchFile | null {
  const file = buildResearchFile(nowMs);
  if (typeof document === 'undefined') return file; /* node/unit: the builder is the contract */
  const url = URL.createObjectURL(new Blob([file.json], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = file.name;
  document.body.append(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
  return file;
}
