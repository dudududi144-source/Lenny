/* ============================================================
 * SpecValidator — the GameFactory.validate() of the new shell.
 *
 * The builder's GameFactory lived in the old Phaser shell; the
 * 2026 PixiJS shell validates specs with this module instead
 * (same contract: return every problem, pass = null).
 *
 * The catalog install (src/content/catalog.ts) runs it on all
 * 144 derived specs + the legacy mapping at boot — one bad spec
 * never reaches a child.
 * ============================================================ */

import { CATEGORIES } from '../data/games';
import { ZONES } from '../data/garden';
import type { GameKind, GameSpec } from '../games/builder/GameSpec';
import { ZONE_FOR_CATEGORY } from './SpecGenerator';

/* The GameKind union, at runtime. One list, two consumers: the KINDS
   membership set below and the Ledger test (src/__tests__/Ledger.test.ts),
   which counts it against the CI-verified metrics line in docs/GDD.md —
   adding a kind without updating the docs fails the unit gate. */
export const KIND_LIST: readonly GameKind[] = [
  'memory-pairs',
  'find-target',
  'sort-order',
  'match-shadow',
  'rhythm-tap',
  'paint-fill',
  'emotion-name',
  'letter-find',
  'breath-guide',
  'open-create',
  'sequence-echo',
  /* stage 16-b — the games flood: four new hand-written kinds */
  'count-tap',
  'trace-path',
  'sound-hunt',
  'rhyme-pick',
  /* round E (WO-05) — the literacy ladder's second rung */
  'syllable-build',
  /* stage 2 — the numbers wave: the lantern number line */
  'number-line',
];

const KINDS: ReadonlySet<GameKind> = new Set(KIND_LIST);

const ZONE_IDS = new Set(ZONES.map((z) => z.id as string));

/* Mechanic variants (round C + round D): the only extras a derived spec
   may carry. Each kind accepts exactly its own variant at its own tier
   floor, and tier-0 must stay variant-free — the seed specs + e2e
   ground never move. Round D completes the ledger: EVERY catalog kind
   now owns one tier mechanic. */
const VARIANTS_BY_KIND: Partial<Record<string, ReadonlySet<string>>> = {
  'memory-pairs': new Set(['wind']),
  'letter-find': new Set(['first-sound']),
  'match-shadow': new Set(['rotated-shapes']),
  'sort-order': new Set(['descending']),
  'emotion-name': new Set(['situation']),
  'find-target': new Set(['dives']),
  'rhythm-tap': new Set(['inner-pulse']),
  'breath-guide': new Set(['breath-cycle']),
  'paint-fill': new Set(['wishes']),
  'open-create': new Set(['mirror']),
  'sequence-echo': new Set(['backward']),
  'syllable-build': new Set(['sound-swap', 'word-merge']),
  /* stage 2 — the numbers wave: the number-line engine unlocks its
     mechanics stepwise (compositions at 2, neighbors at 3) — the
     syllable-build per-variant-floor pattern. Tier 0 stays variant-free. */
  'number-line': new Set(['compositions', 'neighbors']),
};

/* the tier a variant may first appear at (mirrors SpecGenerator) */
const VARIANT_TIER_FLOOR: Partial<Record<string, number>> = {
  'match-shadow': 2,
  'find-target': 2,
  'rhythm-tap': 2,
  'open-create': 2,
  'sequence-echo': 2,
};

/* round E (WO-05): kinds whose variants have PER-VARIANT floors (the
   kind unlocks its mechanics stepwise: sound-swap at 1, word-merge at
   3). Consulted first; the kind-level floor above stays the fallback. */
const VARIANT_FLOOR_BY_VARIANT: Partial<Record<string, number>> = {
  'sound-swap': 1,
  'word-merge': 3,
  /* stage 2 — the numbers wave (the kind unlocks its mechanics stepwise) */
  compositions: 2,
  neighbors: 3,
};

/**
 * Validate one GameSpec. Returns null when the spec is playable,
 * otherwise a short human-readable problem list.
 */
export function validateSpec(spec: GameSpec): string | null {
  const problems: string[] = [];

  if (!spec || typeof spec !== 'object') return 'spec is not an object';

  /* identity */
  if (typeof spec.id !== 'string' || spec.id.length === 0) problems.push('id missing');
  else if (/\s/.test(spec.id)) problems.push(`id has whitespace: "${spec.id}"`);

  /* template + placement */
  if (!KINDS.has(spec.kind)) problems.push(`unknown kind: ${String(spec.kind)}`);
  if (!ZONE_IDS.has(spec.zone)) problems.push(`unknown zone: ${String(spec.zone)}`);
  if (!(spec.category in CATEGORIES)) problems.push(`unknown category: ${String(spec.category)}`);
  /* category->zone coherence applies to derived specs only; a legacy
     scene spec pins its own scene via params.extra.scene and may live
     in the zone that scene belongs to (e.g. breath-category PlayPath
     in light-path). */
  const sceneOverride = spec.params?.extra?.scene;
  if (
    !sceneOverride &&
    spec.category in ZONE_FOR_CATEGORY &&
    spec.zone !== ZONE_FOR_CATEGORY[spec.category]
  ) {
    problems.push(`zone "${spec.zone}" does not host category "${spec.category}"`);
  }

  /* skills */
  if (!Array.isArray(spec.skills) || spec.skills.length === 0) {
    problems.push('skills empty');
  } else if (spec.skills.some((s) => typeof s !== 'string' || s.length === 0)) {
    problems.push('skills contain empty entries');
  } else if (new Set(spec.skills).size !== spec.skills.length) {
    problems.push('skills contain duplicates');
  }

  /* narrative */
  if (!spec.narrative) {
    problems.push('narrative missing');
  } else {
    if (!Array.isArray(spec.narrative.intro) || spec.narrative.intro.length === 0 ||
        spec.narrative.intro.some((l) => typeof l !== 'string' || l.trim().length === 0)) {
      problems.push('narrative.intro empty');
    }
    if (typeof spec.narrative.win !== 'string' || spec.narrative.win.trim().length === 0) {
      problems.push('narrative.win empty');
    }
    if (typeof spec.narrative.encourage !== 'string' || spec.narrative.encourage.trim().length === 0) {
      problems.push('narrative.encourage empty');
    }
  }

  /* params */
  if (!spec.params || typeof spec.params !== 'object') {
    problems.push('params missing');
  } else {
    const numeric = [spec.params.itemCount, spec.params.speed, spec.params.rounds];
    if (numeric.some((v) => v !== undefined && (typeof v !== 'number' || !Number.isFinite(v) || v <= 0))) {
      problems.push('params contain non-positive numbers');
    }
    if (spec.params.itemCount !== undefined && spec.params.itemCount > 12) {
      problems.push(`itemCount too large for a 4-7 attention span: ${spec.params.itemCount}`);
    }
    /* variant coherence (round C + round E per-variant floors) */
    const variant = spec.params.extra?.variant;
    if (variant !== undefined) {
      const allowed = VARIANTS_BY_KIND[spec.kind];
      if (!allowed || typeof variant !== 'string' || !allowed.has(variant)) {
        problems.push(`unknown variant "${String(variant)}" for kind ${spec.kind}`);
      } else if (spec.baseTier === 0) {
        problems.push('tier-0 spec must stay variant-free (e2e ground never moves)');
      } else {
        const floor = VARIANT_FLOOR_BY_VARIANT[variant] ?? VARIANT_TIER_FLOOR[spec.kind] ?? 1;
        if (spec.baseTier < floor) {
          problems.push(
            `variant "${String(variant)}" waits for tier ${floor} (got ${spec.baseTier})`,
          );
        }
      }
    }
  }

  /* tier */
  if (!Number.isInteger(spec.baseTier) || spec.baseTier < 0 || spec.baseTier > 3) {
    problems.push(`baseTier out of 0..3: ${String(spec.baseTier)}`);
  }

  /* open-ended coherence: pure-creation templates must be open,
     cognitive ones must not lie */
  if ((spec.kind === 'open-create' || spec.kind === 'paint-fill') && !spec.openEnded) {
    problems.push(`kind ${spec.kind} must be openEnded`);
  }
  if (spec.openEnded && spec.kind !== 'open-create' && spec.kind !== 'paint-fill') {
    problems.push(`openEnded spec has cognitive kind: ${String(spec.kind)}`);
  }

  return problems.length > 0 ? problems.join('; ') : null;
}

/** Validate a whole catalog; returns a map of id -> problems (empty = all good). */
export function validateCatalog(specs: readonly GameSpec[]): Record<string, string> {
  const bad: Record<string, string> = {};
  for (const s of specs) {
    const problem = validateSpec(s);
    if (problem) bad[s.id] = problem;
  }
  return bad;
}
