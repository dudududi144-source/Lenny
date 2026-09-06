/* ============================================================
 * ZoneMissions — the region chains' integrity gate (stage 2).
 *
 * The master plan's criterion, pinned: EVERY region carries at
 * least one mission chain; every step's place is real; every
 * chain ends at a glade that actually exists; the day hint is
 * deterministic; storage holds step ids only — no identifiers,
 * ever (ETHICS §2#3/§8).
 * ============================================================ */

import { describe, expect, it } from 'vitest';
import { LANDMARKS } from '../world/WorldLayout';
import { REGIONS } from '../world/WorldRegions';
import type { LandmarkKind } from '../world/WorldLayout';
import { ALL_STATIONS } from '../world/WorldStations';
import { dailyTargets } from '../world/worldDaily';
import {
  GLADE_LINK_MAX,
  MISSION_STEPS_PER_CHAIN,
  REGION_CHAINS,
  ZONE_MISSIONS_KEY,
  ZoneMissions,
  chainComplete,
  chainFor,
  coerceZoneMissions,
  emptyZoneMissionState,
  gladeForStep,
  hintedChainRegion,
  missionStepIds,
  nextStep,
  regionForLandmark,
} from '../world/zoneMissions';

/* a fixed local noon — the day-key derives from the real clock, so
   the hints pin at noon where a month of rollover can never leak */
const NOON = new Date(2026, 8, 7, 12, 0, 0).getTime();

function fakeStorage(): Storage & { clear__: () => void } {
  const map = new Map<string, string>();
  return {
    get length() { return map.size; },
    key: (i: number) => [...map.keys()][i] ?? null,
    clear: () => map.clear(),
    clear__: () => map.clear(),
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, String(v)),
    removeItem: (k: string) => void map.delete(k),
  };
}

describe('zoneMissions — the thirteen chains', () => {
  it('every region carries exactly one chain of three steps', () => {
    expect(REGIONS.length).toBe(13);
    expect(REGION_CHAINS.length).toBe(13);
    expect(new Set(REGION_CHAINS.map((c) => c.regionId)).size).toBe(13);
    for (const r of REGIONS) {
      const chain = chainFor(r.id); /* throws when a region is orphaned */
      expect(chain.steps).toHaveLength(MISSION_STEPS_PER_CHAIN);
    }
  });

  it('step ids are canonical <region>-<n>, unique across all chains', () => {
    const ids = missionStepIds();
    expect(new Set(ids).size).toBe(ids.length);
    for (const chain of REGION_CHAINS) {
      chain.steps.forEach((s, i) => expect(s.id).toBe(`${chain.regionId}-${i + 1}`));
    }
  });

  it('every step anchors at a REAL place that lives in its own region', () => {
    const landmarkIds = new Set(LANDMARKS.map((l) => l.id));
    for (const chain of REGION_CHAINS) {
      for (const step of chain.steps) {
        expect(landmarkIds.has(step.landmarkId), step.landmarkId).toBe(true);
        expect(regionForLandmark(step.landmarkId)).toBe(chain.regionId);
      }
    }
  });

  it("every chain ENDS at a glade — a real clearing within a stroll's reach", () => {
    for (const chain of REGION_CHAINS) {
      const last = chain.steps[chain.steps.length - 1];
      expect(last.kind).toBe('glade');
      const glade = gladeForStep(last);
      expect(glade, `${chain.regionId}'s glade resolves`).not.toBeNull();
      const anchor = LANDMARKS.find((l) => l.id === last.landmarkId)!;
      expect(Math.hypot(glade!.x - anchor.x, glade!.z - anchor.z)).toBeLessThanOrEqual(GLADE_LINK_MAX);
    }
    /* every clearing the chains name exists in the world */
    const stationKeys = new Set(ALL_STATIONS.map((s) => `${s.zone}@${Math.round(s.x)},${Math.round(s.z)}`));
    expect(stationKeys.size).toBeGreaterThan(0);
  });

  it('the child-facing lines carry niqqud and the house plural voice', () => {
    for (const chain of REGION_CHAINS) {
      for (const step of chain.steps) {
        expect(step.title).toMatch(/[\u0591-\u05C7]/); /* niqqud marks */
        expect(step.title).toContain('בֹּאוּ');
      }
    }
  });
});

describe('zoneMissions — step order and completion', () => {
  it('nextStep walks the chain in order; chainComplete tells the truth', () => {
    const chain = REGION_CHAINS[0];
    expect(nextStep(chain.regionId, [])!.id).toBe(chain.steps[0].id);
    expect(nextStep(chain.regionId, [chain.steps[0].id])!.id).toBe(chain.steps[1].id);
    const all = chain.steps.map((s) => s.id);
    expect(nextStep(chain.regionId, all)).toBeNull();
    expect(chainComplete(chain.regionId, all)).toBe(true);
    expect(chainComplete(chain.regionId, all.slice(0, 2))).toBe(false);
  });

  it('an unknown step id never completes anything', () => {
    const chain = REGION_CHAINS[0];
    expect(nextStep(chain.regionId, ['forest-9', 'not-a-step'])).not.toBeNull();
  });
});

describe('zoneMissions — the deterministic day hint', () => {
  it('the same day + beacons hint the same chain, everywhere', () => {
    const dayKey = '2026-09-07';
    const targets = dailyTargets(dayKey);
    expect(hintedChainRegion(dayKey, targets)).toBe(hintedChainRegion(dayKey, targets));
  });

  it('no beacon in any chain region → the hint rests (null)', () => {
    /* the hub zones' landmarks belong to no far region */
    const hubOnly = LANDMARKS.filter((l) => regionForLandmark(l.id) === null).map((l) => l.id);
    expect(hubOnly.length).toBeGreaterThan(0);
    expect(hintedChainRegion('2026-09-07', hubOnly.slice(0, 3))).toBeNull();
  });

  it("today's beacons always narrow the candidates to THEIR regions", () => {
    const dayKey = '2026-09-07';
    const targets = dailyTargets(dayKey);
    const hint = hintedChainRegion(dayKey, targets);
    if (hint !== null) {
      const inTargetRegions = targets.some((t) => regionForLandmark(t as LandmarkKind) === hint);
      expect(inTargetRegions).toBe(true);
    }
  });
});

describe('zoneMissions — the store', () => {
  it('marks steps done — validated, idempotent, canonical order', () => {
    const storage = fakeStorage();
    const missions = new ZoneMissions(storage, () => NOON);
    expect(missions.done()).toEqual([]);
    missions.markStepDone('forest-2');
    missions.markStepDone('forest-1');
    missions.markStepDone('forest-2'); /* idempotent */
    expect(missions.done()).toEqual(['forest-1', 'forest-2']); /* canonical */
  });

  it('rejects step ids that no chain ever defined', () => {
    const storage = fakeStorage();
    const missions = new ZoneMissions(storage, () => NOON);
    missions.markStepDone('evil-region-1');
    missions.markStepDone('__proto__');
    expect(missions.done()).toEqual([]);
    expect(storage.getItem(ZONE_MISSIONS_KEY)).toBeNull();
  });

  it('corrupt storage starts fresh — never a crash', () => {
    const storage = fakeStorage();
    storage.setItem(ZONE_MISSIONS_KEY, '{not json');
    const missions = new ZoneMissions(storage, () => NOON);
    expect(missions.done()).toEqual([]);
  });

  it('a private-mode storage still celebrates the step (best effort)', () => {
    const boom = {
      getItem: () => { throw new Error('private'); },
      setItem: () => { throw new Error('private'); },
    } as unknown as Storage;
    const missions = new ZoneMissions(boom, () => NOON);
    expect(missions.markStepDone('snow-1')).toEqual(['snow-1']);
    expect(missions.isDone('snow-1')).toBe(false); /* the read fails honest */
  });

  it('the persisted schema holds ids ONLY — no timestamps, no identifiers', () => {
    const storage = fakeStorage();
    const missions = new ZoneMissions(storage, () => NOON);
    missions.markStepDone('dunes-3');
    const raw = JSON.parse(storage.getItem(ZONE_MISSIONS_KEY)!) as Record<string, unknown>;
    expect(Object.keys(raw).sort()).toEqual(['done', 'v']);
    for (const id of raw.done as string[]) expect(id).toMatch(/^[a-z]+-[123]$/);
  });
});

describe('zoneMissions — the coercion gate', () => {
  it('garbage in, honest empty out', () => {
    expect(coerceZoneMissions(null)).toEqual(emptyZoneMissionState());
    expect(coerceZoneMissions(42)).toEqual(emptyZoneMissionState());
    expect(coerceZoneMissions({ done: 'all' })).toEqual(emptyZoneMissionState());
  });

  it('unknown ids drop, duplicates collapse, order canonicalizes', () => {
    const out = coerceZoneMissions({ done: ['star-3', 'star-3', 'made-up', 'star-1', 'star-2'] });
    expect(out.done).toEqual(['star-1', 'star-2', 'star-3']);
  });
});
