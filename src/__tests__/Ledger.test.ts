/* ============================================================
 * Ledger — documentation vs code, enforced (round E WO-07).
 *
 * The hostile audits' deepest wound was never a missing feature —
 * it was a number that lied. "144 games" when 10 played; "12
 * engines" long after 16 kinds ran. Round C/D repaired the counts
 * by hand; this suite pins them so they can NEVER drift again:
 *
 *   docs/GDD.md carries ONE machine-parsed metric line —
 *
 *     <!-- metrics: specs=213 registry=68 derived=144 ... -->
 *
 *   and this test recomputes EVERY number from the code itself
 *   (GAME_REGISTRY, SPEC_CATALOG, LEGACY_SPECS, the kind union in
 *   SpecValidator.KIND_LIST, SCENE_REGISTRY, and the specs that
 *   carry a mechanic variant). A docs edit that does not match the
 *   code — or a code change that does not update the docs — fails
 *   the unit gate. No inflated claims, no hidden shrinkage.
 *
 * Variant definition (honest, mechanical): a spec "carries a
 * variant" iff `params.extra.variant` is set on it, counted across
 * the hand-written registry + the derived catalog + the legacy
 * mapping. Tier-0 never carries one (pinned below — the e2e
 * ground stays byte-still).
 * ============================================================ */

import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { GAME_REGISTRY } from '../games/builder/GameRegistry';
import { SPEC_CATALOG } from '../content/SpecGenerator';
import { LEGACY_SPECS } from '../content/catalog';
import { KIND_LIST } from '../content/SpecValidator';
import { SCENE_REGISTRY } from '../games/scenes/registry';
import type { GameSpec } from '../games/builder/GameSpec';

/* vitest runs ESM — no __dirname; the suite always runs from the repo root */
const ROOT = process.cwd();

/** The code truth, recomputed here — not imported from anywhere. */
const LIVE_SPECS: readonly GameSpec[] = [...GAME_REGISTRY, ...SPEC_CATALOG, ...LEGACY_SPECS];

const CODE_TRUTH: Record<string, number> = {
  /* every live spec a child can play today */
  specs: LIVE_SPECS.length,
  /* hand-written GameRegistry specs */
  registry: GAME_REGISTRY.length,
  /* the 144-name derived matrix (9 categories x 16) */
  derived: SPEC_CATALOG.length,
  /* legacy scene specs (the PlayPath mapping) */
  legacy: LEGACY_SPECS.length,
  /* the GameKind union (SpecValidator.KIND_LIST) */
  kinds: KIND_LIST.length,
  /* real scenes: SCENE_REGISTRY minus the coming-soon guard */
  scenes: Object.keys(SCENE_REGISTRY).filter((k) => k !== 'coming-soon').length,
  /* specs whose params.extra.variant is set (mechanic variants) */
  variants: LIVE_SPECS.filter((s) => s.params?.extra?.variant !== undefined).length,
};

/** Parse `<!-- metrics: k=v k=v -->` into a strict number map. */
function parseMetricLine(doc: string): Record<string, number> {
  const matches = [...doc.matchAll(/<!--\s*metrics:\s*([^>]*?)-->/g)];
  if (matches.length !== 1) {
    throw new Error(
      `expected exactly ONE metrics line, found ${matches.length}. ` +
        'Keep the canonical <!-- metrics: ... --> line unique.',
    );
  }
  const out: Record<string, number> = {};
  for (const [, key, val] of matches[0][1].matchAll(/(\w+)=(-?\d+)/g)) {
    out[key] = Number(val);
  }
  return out;
}

describe('Ledger — the docs numbers ARE the code numbers (WO-07)', () => {
  it('docs/GDD.md metrics line equals the recomputed code truth', () => {
    const gdd = readFileSync(join(ROOT, 'docs', 'GDD.md'), 'utf-8');
    let metrics: Record<string, number>;
    try {
      metrics = parseMetricLine(gdd);
    } catch (err) {
      throw new Error(
        `docs/GDD.md metric line is broken: ${(err as Error).message}. ` +
          `The code truth is: ${JSON.stringify(CODE_TRUTH)}`,
      );
    }
    expect(Object.keys(metrics).sort(), 'metric keys drifted from the ledger keys').toEqual(
      Object.keys(CODE_TRUTH).sort(),
    );
    for (const key of Object.keys(CODE_TRUTH)) {
      expect(metrics[key], `docs metric "${key}" drifted from the code`).toBe(CODE_TRUTH[key]);
    }
  });

  it('README.md and docs/GARDEN.md quote the very same line (one source of truth)', () => {
    const gdd = readFileSync(join(ROOT, 'docs', 'GDD.md'), 'utf-8');
    const line = gdd.match(/<!--\s*metrics:[^>]*-->/)?.[0];
    expect(line, 'GDD metric line missing').toBeTruthy();
    for (const doc of ['README.md', join('docs', 'GARDEN.md')]) {
      expect(readFileSync(join(ROOT, doc), 'utf-8'), `${doc} must quote the GDD metric line`).toContain(
        line as string,
      );
    }
  });

  it('the kind list is exactly the kinds the live specs use', () => {
    const used = new Set(LIVE_SPECS.map((s) => s.kind));
    for (const spec of LIVE_SPECS) {
      expect(KIND_LIST, `spec ${spec.id} has a kind outside KIND_LIST: ${spec.kind}`).toContain(
        spec.kind,
      );
    }
    for (const kind of KIND_LIST) {
      expect(used.has(kind), `KIND_LIST kind "${kind}" has no live spec`).toBe(true);
    }
  });

  it('tier-0 stays variant-free — the e2e ground never moves', () => {
    for (const spec of LIVE_SPECS) {
      if (spec.baseTier === 0) {
        expect(
          spec.params?.extra?.variant,
          `${spec.id} is tier-0 and must not carry a variant`,
        ).toBeUndefined();
      }
    }
  });
});
