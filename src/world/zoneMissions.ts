/* ============================================================
 * zoneMissions — the region mission chains (stage 2, WO 2.3).
 *
 * "משימות-אזור לכל האזורים": every one of the THIRTEEN regions
 * carries one short narrative chain of THREE steps, and EVERY
 * chain ends at a game glade — a real clearing (WorldStations)
 * within a short stroll of the chain's last place, where the
 * games offer themselves through the existing pad mechanism.
 * Stage 2 planted a glade beside the last place of every chain
 * that had none yet (the sunrise isle's own three, plus shore,
 * rainbow, rocky and night), so no region's journey ends in a
 * promise instead of a place.
 *
 * Drive model (mirrors worldDaily):
 *   - missionHintFor(dayKey) (worldDaily, additive export) names a
 *     deterministic region-of-the-day; when one of TODAY's daily
 *     beacons stands in a chain region, the world shell surfaces
 *     that chain's next step as a quiet compass line.
 *   - The chains themselves are NOT daily chores: a step stays
 *     done. Nothing nags, nothing expires, ignoring is free.
 *
 * Storage contract (mirrors worldFound / worldDaily / worldQuests):
 *   - localStorage only, key `lenny-zone-missions-v1`
 *   - schema: { v: 1, done: string[] } — step ids ONLY, validated
 *     against REGION_CHAINS, canonical order, no free text,
 *     no identifiers, no timestamps
 *
 * Pure + storage/now-injectable (the worldDaily pattern), so the
 * unit tests pin chain integrity, the glade resolutions, the
 * deterministic day hint, and every storage path.
 * ============================================================ */

import { LANDMARKS, type LandmarkDef, type LandmarkKind } from './WorldLayout';
import { REGIONS, regionAt, type RegionId } from './WorldRegions';
import { ALL_STATIONS, type StationSpot } from './WorldStations';
import { dailyDayKey, missionHintFor } from './worldDaily';

export const ZONE_MISSIONS_KEY = 'lenny-zone-missions-v1';

/** One chain = three steps; the last ends at a glade (or a 'light'). */
export const MISSION_STEPS_PER_CHAIN = 3;

/** How far (world units) a glade may sit from its step's anchor place
 *  and still honestly count as "the glade beside it". Pinned per step. */
export const GLADE_LINK_MAX = 90;

export type MissionStepKind = 'visit' | 'light' | 'glade';

export interface MissionStep {
  /** stable id (`<region>-<n>`) — the only thing storage ever holds */
  id: string;
  /** child-facing line (niqqud, house plural/neutral voice) */
  title: string;
  /** the anchor place — must exist in WorldLayout.LANDMARKS */
  landmarkId: LandmarkKind;
  kind: MissionStepKind;
}

export interface ZoneMission {
  regionId: RegionId;
  steps: MissionStep[];
}

/* ---------- the voice (house plural/neutral, computed once) ---------- */

function landmarkOf(id: LandmarkKind): LandmarkDef {
  const l = LANDMARKS.find((x) => x.id === id);
  if (!l) throw new Error(`zoneMissions: unknown landmark ${id}`);
  return l;
}

/** The step title: the same invitation the quests speak, plural voice. */
function stepTitle(kind: MissionStepKind, landmarkId: LandmarkKind): string {
  const name = landmarkOf(landmarkId).name;
  if (kind === 'visit') return `בֹּאוּ נֵלֵךְ אֶל ${name}`;
  if (kind === 'light') return `בֹּאוּ נָדְלִיק אֶת ${name}`;
  return `בֹּאוּ נִשְׂחַק בַּקְּרֵחָה לְיַד ${name}`;
}

/** One stable step id: `<region>-<position 1..3>` — storage holds ids only. */
function stepId(regionId: RegionId, position: number): string {
  return `${regionId}-${position}`;
}

/**
 * The THIRTEEN chains (one per region, canonical REGIONS order).
 * Each is a small journey through its region: a place to visit,
 * a place to light, and the ending at a game glade — the clearing
 * within GLADE_LINK_MAX of the last place (gladeForStep resolves
 * it; the unit gate pins that the resolution always exists).
 */
function buildChains(): ZoneMission[] {
  const table: Array<[RegionId, Array<[LandmarkKind, MissionStepKind]>]> = [
    ['forest', [['giant-tree', 'visit'], ['wood-hut', 'light'], ['giant-mushrooms', 'glade']]],
    ['snow', [['igloo', 'visit'], ['ice-arch', 'light'], ['ice-tower', 'glade']]],
    ['river', [['willow-tree', 'visit'], ['waterfall-rock', 'light'], ['watermill', 'glade']]],
    ['flower', [['rose-ring', 'visit'], ['petal-arch', 'light'], ['mega-flower', 'glade']]],
    ['dunes', [['sand-pyramid', 'visit'], ['obelisk', 'light'], ['oasis', 'glade']]],
    ['rocky', [['stone-arch', 'visit'], ['crystal-cluster', 'light'], ['ruined-gate', 'glade']]],
    ['night', [['lantern-tree', 'visit'], ['owl-hollow', 'light'], ['night-bell', 'glade']]],
    ['crystal', [['crystal-peak', 'visit'], ['gem-bridge', 'light'], ['honey-tree', 'glade']]],
    ['rainbow', [['rainbow-tower', 'visit'], ['kite-tree', 'light'], ['color-spring', 'glade']]],
    ['shore', [['lighthouse', 'visit'], ['tide-pools', 'light'], ['shell-bed', 'glade']]],
    ['cloud', [['sky-lantern', 'visit'], ['cloud-ladder', 'light'], ['cloud-pier', 'glade']]],
    ['star', [['dawn-stone', 'visit'], ['sparkle-brush', 'light'], ['star-well', 'glade']]],
    ['sunrise', [['rose-shore', 'visit'], ['morning-pool', 'light'], ['gold-meadow', 'glade']]],
  ];
  return table.map(([regionId, steps]) => ({
    regionId,
    steps: steps.map(([landmarkId, kind], i) => ({
      id: stepId(regionId, i + 1),
      title: stepTitle(kind, landmarkId),
      landmarkId,
      kind,
    })),
  }));
}

export const REGION_CHAINS: ZoneMission[] = buildChains();

/** The chain of one region (every region has exactly one). */
export function chainFor(regionId: RegionId): ZoneMission {
  const chain = REGION_CHAINS.find((c) => c.regionId === regionId);
  if (!chain) throw new Error(`zoneMissions: no chain for region ${regionId}`);
  return chain;
}

/** Every step id, canonical order (storage validation + tests). */
export function missionStepIds(): string[] {
  return REGION_CHAINS.flatMap((c) => c.steps.map((s) => s.id));
}

/** The region a landmark belongs to (or null in the hub / the wilds). */
export function regionForLandmark(landmarkId: LandmarkKind): RegionId | null {
  const l = LANDMARKS.find((x) => x.id === landmarkId);
  if (!l) return null;
  return regionAt(l.x, l.z)?.id ?? null;
}

/**
 * The glade that hosts a 'glade' step: the nearest clearing to the
 * step's anchor place, within GLADE_LINK_MAX. Regions whose nearest
 * clearing is farther never carry a 'glade' step (they end 'light'),
 * so a resolved glade always exists for an honest chain — pinned.
 */
export function gladeForStep(step: MissionStep): StationSpot | null {
  if (step.kind !== 'glade') return null;
  const anchor = landmarkOf(step.landmarkId);
  let best: StationSpot | null = null;
  let bestDist = Infinity;
  for (const s of ALL_STATIONS) {
    const d = Math.hypot(s.x - anchor.x, s.z - anchor.z);
    if (d < bestDist) {
      bestDist = d;
      best = s;
    }
  }
  return best && bestDist <= GLADE_LINK_MAX ? best : null;
}

/** The first not-yet-done step of a chain (null when the chain is complete). */
export function nextStep(regionId: RegionId, doneIds: ReadonlyArray<string>): MissionStep | null {
  for (const s of chainFor(regionId).steps) {
    if (!doneIds.includes(s.id)) return s;
  }
  return null;
}

/** True when every step of the chain is done. */
export function chainComplete(regionId: RegionId, doneIds: ReadonlyArray<string>): boolean {
  return nextStep(regionId, doneIds) === null;
}

/**
 * Which chain does today's journey point at? Among the regions that
 * host at least one of today's daily beacons, the day's deterministic
 * hint (missionHintFor) picks the one — the same on every device.
 * No beacon in any chain region today → null (the chip rests; the
 * chains still wait quietly in the world).
 */
export function hintedChainRegion(dayKey: string, dailyTargetIds: ReadonlyArray<string>): RegionId | null {
  const candidates = new Set<RegionId>();
  for (const id of dailyTargetIds) {
    const r = regionForLandmark(id as LandmarkKind);
    if (r) candidates.add(r);
  }
  if (candidates.size === 0) return null;
  const hint = missionHintFor(dayKey);
  const order = REGIONS.map((r) => r.id);
  const hintIdx = order.indexOf(hint);
  let best: RegionId | null = null;
  let bestRank = Infinity;
  for (const c of candidates) {
    const rank = (order.indexOf(c) - hintIdx + order.length) % order.length;
    if (rank < bestRank) {
      bestRank = rank;
      best = c;
    }
  }
  return best;
}

/* ---------- the store (thin, injectable — the worldDaily pattern) ---------- */

export interface ZoneMissionState {
  v: 1;
  done: string[];
}

const VALID = new Set<string>(missionStepIds());

export function emptyZoneMissionState(): ZoneMissionState {
  return { v: 1, done: [] };
}

export function coerceZoneMissions(raw: unknown): ZoneMissionState {
  if (typeof raw !== 'object' || raw === null) return emptyZoneMissionState();
  const r = raw as Record<string, unknown>;
  const done: string[] = [];
  if (Array.isArray(r.done)) {
    for (const id of r.done) {
      if (typeof id === 'string' && VALID.has(id) && !done.includes(id)) done.push(id);
    }
  }
  /* canonical order — the ledger reads the same no matter what wrote it */
  const canonical = missionStepIds().filter((id) => done.includes(id));
  return { v: 1, done: canonical };
}

/** The done step ids, canonical order (read-only, for the parent's lens). */
export function loadZoneMissions(storage: Pick<Storage, 'getItem'> = localStorage): string[] {
  try {
    const raw = storage.getItem(ZONE_MISSIONS_KEY);
    if (!raw) return [];
    return coerceZoneMissions(JSON.parse(raw) as unknown).done;
  } catch {
    return []; /* private mode / corrupt — the chains start fresh */
  }
}

export class ZoneMissions {
  private storage: Pick<Storage, 'getItem' | 'setItem'>;
  private now: () => number;

  constructor(storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage, now: () => number = () => Date.now()) {
    this.storage = storage;
    this.now = now;
  }

  private read(): ZoneMissionState {
    try {
      const raw = this.storage.getItem(ZONE_MISSIONS_KEY);
      if (!raw) return emptyZoneMissionState();
      return coerceZoneMissions(JSON.parse(raw) as unknown);
    } catch {
      return emptyZoneMissionState(); /* private mode / corrupt */
    }
  }

  private write(state: ZoneMissionState): void {
    try {
      this.storage.setItem(ZONE_MISSIONS_KEY, JSON.stringify(state));
    } catch {
      /* private mode / quota — this step still celebrates */
    }
  }

  /** The done step ids, canonical order. */
  done(): string[] {
    return this.read().done;
  }

  /** True when the given step id was already completed. */
  isDone(stepId: string): boolean {
    return this.read().done.includes(stepId);
  }

  /** One more step done (validated, idempotent, best effort). */
  markStepDone(stepId: string): string[] {
    if (!VALID.has(stepId)) return this.done();
    const state = this.read();
    if (!state.done.includes(stepId)) {
      state.done = missionStepIds().filter((id) => state.done.includes(id) || id === stepId);
      this.write(state);
    }
    return state.done;
  }

  /**
   * Today's mission hint: the chain today's daily beacons point at,
   * with its next step and (for 'glade' steps) the resolved glade.
   * A completed chain yields step: null — the chip rests, honestly.
   */
  hintFor(dailyTargetIds: ReadonlyArray<string>): { regionId: RegionId; step: MissionStep | null; glade: StationSpot | null } | null {
    const regionId = hintedChainRegion(dailyDayKey(this.now()), dailyTargetIds);
    if (!regionId) return null;
    const step = nextStep(regionId, this.done());
    return { regionId, step, glade: step ? gladeForStep(step) : null };
  }
}
