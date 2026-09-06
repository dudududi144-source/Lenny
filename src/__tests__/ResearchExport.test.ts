/* ============================================================
 * ResearchExport — stage 3.1 "מצב-מחקר" unit pins.
 *
 * The charter as code, for the one documented export exception:
 * consent-gated (default OFF), aggregates-only (no name, no raw
 * events, no moment-level timestamps of the child), pseudonym
 * dies on revoke. All state goes through the localStorage stub.
 * ============================================================ */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  RESEARCH_CONSENT_KEY,
  RESEARCH_CHILD_ID_KEY,
  RESEARCH_SCHEMA,
  aggregateEvents,
  aggregateDiary30,
  zoneAggregates,
  researchConsentDay,
  researchChildId,
  grantResearchConsent,
  revokeResearchConsent,
  buildResearchFile,
} from '../ui/parentlens/researchData';
import type { GardenData } from '../games/core/ProgressStore';

const NOW = new Date(2026, 8, 6, 12, 0, 0).getTime(); /* local noon, the ParentLensWorld.test.ts pattern */

function seedGarden(): GardenData {
  return {
    firstSeen: NOW - 6 * 86_400_000,
    lights: 5,
    zones: {
      'light-path': { finished: 3, unlocked: true, quality: 2 },
      'memory-hill': { finished: 1, unlocked: true },
    },
    finished: { 'light-path': 3, 'memory-hill': 1 },
  };
}

describe('ResearchExport — the documented keys', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('keeps the documented storage keys', () => {
    expect(RESEARCH_CONSENT_KEY).toBe('lenny-research-consent');
    expect(RESEARCH_CHILD_ID_KEY).toBe('lenny-research-child-id');
  });

  it('keeps the schema id stable (researchers pin the file shape)', () => {
    expect(RESEARCH_SCHEMA).toBe('lenny-research-aggregates/1');
  });
});

describe('ResearchExport — consent lifecycle', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('default OFF: no consent, no id, and the file builder refuses', () => {
    expect(researchConsentDay()).toBeNull();
    expect(researchChildId()).toBeNull();
    expect(() => buildResearchFile(NOW)).toThrow(/consent/);
  });

  it('granting writes the day + mints a stable 12-hex pseudonym', () => {
    const id = grantResearchConsent(NOW);
    expect(id).toMatch(/^[0-9a-f]{12}$/);
    expect(researchChildId()).toBe(id);
    expect(researchConsentDay()).toBe('2026-09-06');
    expect(researchChildId()).toBe(grantResearchConsent(NOW + 1_000)); /* stable, never re-minted */
  });

  it('revoking clears BOTH the consent and the pseudonym', () => {
    grantResearchConsent(NOW);
    revokeResearchConsent();
    expect(researchConsentDay()).toBeNull();
    expect(researchChildId()).toBeNull();
    expect(localStorage.getItem(RESEARCH_CONSENT_KEY)).toBeNull();
    expect(localStorage.getItem(RESEARCH_CHILD_ID_KEY)).toBeNull();
  });

  it('a revoked pseudonym never comes back — re-consent mints a fresh one', () => {
    const first = grantResearchConsent(NOW);
    revokeResearchConsent();
    const second = grantResearchConsent(NOW + 60_000);
    expect(second).not.toBe(first);
    expect(second).toMatch(/^[0-9a-f]{12}$/);
  });
});

describe('ResearchExport — aggregates math (pure)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('aggregateEvents counts kinds, error kinds and average reaction', () => {
    const agg = aggregateEvents([
      { t: 1, kind: 'attempt', skill: 'a', reactionMs: 2000 },
      { t: 2, kind: 'attempt', skill: 'a', reactionMs: 4000 },
      { t: 3, kind: 'error-type', skill: 'a', detail: 'near-miss-same-suit' },
      { t: 4, kind: 'error-type', skill: 'a', detail: 'near-miss-same-suit' },
      { t: 5, kind: 'error-type', skill: 'b', detail: 'wrong-emotion' },
      { t: 6, kind: 'mastery', skill: 'a' },
      { t: 7, kind: 'attempt', skill: 'a' }, /* no reaction recorded */
    ]);
    expect(agg.eventsTotal).toBe(7);
    expect(agg.byKind).toEqual({ attempt: 3, 'error-type': 3, mastery: 1 });
    expect(agg.errorKinds).toEqual({ 'near-miss-same-suit': 2, 'wrong-emotion': 1 });
    expect(agg.avgReactionMs).toBe(3000);
  });

  it('aggregateEvents with no reactions reports null, not 0', () => {
    expect(aggregateEvents([{ t: 1, kind: 'attempt', skill: 'a' }]).avgReactionMs).toBeNull();
    expect(aggregateEvents([]).eventsTotal).toBe(0);
  });

  it('aggregateDiary30 sums the 30-day window only (day-string compare)', () => {
    const old = aggregateDiary30(
      {
        v: 1,
        days: {
          '2026-07-01': { ms: 600_000, opens: 9, arrivals: 9, shelfOpens: 0, picks: 9, zones: {}, gathers: 9, well: 9, missions: 9 },
          '2026-09-05': { ms: 120_000, opens: 2, arrivals: 3, shelfOpens: 1, picks: 1, zones: {}, gathers: 4, well: 1, missions: 2 },
          '2026-09-06': { ms: 60_000, opens: 1, arrivals: 1, shelfOpens: 0, picks: 2, zones: {}, gathers: 1, well: 0, missions: 0 },
        },
      },
      NOW,
    );
    expect(old.minutes30).toBe(3);
    expect(old.opens30).toBe(3);
    expect(old.arrivals30).toBe(4);
    expect(old.picks30).toBe(3);
    expect(old.gathers30).toBe(5);
    expect(old.well30).toBe(1);
    expect(old.missions30).toBe(2);
  });

  it('zoneAggregates keeps only zones with real history, rung is 1-based', () => {
    const agg = zoneAggregates(
      seedGarden(),
      { 'light-path': { rounds: 4 } },
      { 'light-path': 90 },
    );
    expect(Object.keys(agg)).toEqual(['light-path', 'memory-hill']);
    expect(agg['light-path']).toEqual({ finished: 3, quality: 2, ddaRounds: 4, ddaTier: expect.any(Number), best: 90 });
    expect(agg['light-path'].ddaTier).toBeGreaterThanOrEqual(1);
    expect(agg['light-path'].ddaTier).toBeLessThanOrEqual(4);
    expect(agg['memory-hill'].ddaTier).toBeNull();
    expect(agg['memory-hill'].best).toBeNull();
    /* an untouched zone (numbers-square) never appears — quiet stays quiet */
    expect(agg['numbers-square']).toBeUndefined();
  });
});

describe('ResearchExport — the file itself', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('holds aggregates ONLY — no name, no raw event stream', () => {
    localStorage.setItem('lenny-garden', JSON.stringify(seedGarden()));
    localStorage.setItem(
      'lenny-signals-v1',
      JSON.stringify({
        events: [
          { t: NOW, kind: 'attempt', skill: 'memory.pairs', detail: 'correct', reactionMs: 2100 },
          { t: NOW - 1000, kind: 'error-type', skill: 'memory.pairs', detail: 'near-miss-same-suit' },
        ],
        correctSkills: { 'memory.pairs': 1 },
      }),
    );
    localStorage.setItem('lenny-dda-v1', JSON.stringify({ 'light-path': { skill: 0.6, streak: 1, rounds: 4, frustration: 0 } }));
    localStorage.setItem('lenny-game-finishes-v1', JSON.stringify({ 'mem-pairs-1': 2 }));
    localStorage.setItem('lenny-best-light-path', '90');
    localStorage.setItem('lenny-name', 'נִירִים');
    grantResearchConsent(NOW);

    const file = buildResearchFile(NOW);
    expect(file.name).toMatch(/^lenny-research-[0-9a-f]{12}\.json$/);
    const parsed = JSON.parse(file.json) as Record<string, unknown>;

    expect(parsed['schema']).toBe(RESEARCH_SCHEMA);
    expect(parsed['childId']).toBe(researchChildId());
    /* the name NEVER travels — not as a key, not as a value */
    expect('name' in parsed).toBe(false);
    expect(file.json.includes('נִירִים')).toBe(false);
    /* no raw event objects: the event fingerprint (t + kind adjacency) is absent */
    expect(/"t":\s*\d+/.test(file.json)).toBe(false);
    const signals = parsed['signals'] as Record<string, unknown>;
    expect(signals['eventsTotal']).toBe(2);
    expect(signals['avgReactionMs']).toBe(2100);
    const garden = parsed['garden'] as Record<string, unknown>;
    expect(garden['firstSeenDay']).toBe('2026-08-31');
    const zones = garden['zones'] as Record<string, Record<string, unknown>>;
    expect(zones['light-path']['finished']).toBe(3);
    expect(zones['light-path']['quality']).toBe(2);
    expect(zones['light-path']['best']).toBe(90);
    expect(parsed['skills']).toEqual({ 'memory.pairs': 1 });
    expect(parsed['finishes']).toEqual({ 'mem-pairs-1': 2 });
  });

  it('an empty garden exports an honest near-empty file (consent is still the key)', () => {
    grantResearchConsent(NOW);
    const file = buildResearchFile(NOW);
    const parsed = JSON.parse(file.json) as { garden: { zones: Record<string, number>; lights: number } };
    expect(parsed.garden.zones).toEqual({});
    expect(parsed.garden.lights).toBe(0);
  });

  it('revoking consent closes the tap immediately', () => {
    grantResearchConsent(NOW);
    revokeResearchConsent();
    expect(() => buildResearchFile(NOW)).toThrow(/consent/);
  });
});
