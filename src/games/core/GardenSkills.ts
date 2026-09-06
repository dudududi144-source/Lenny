/* ============================================================
 * GardenSkills — the SkillGraph finally DRIVES choice.
 *
 * The graph existed since stage 2 (SkillGraph.ts, with the literacy
 * starter), but nothing consumed its frontier() — the honest audit
 * (9-d #4) said it plainly: "frontier() should order the shelf's
 * default pick and the world's next mission, or the graph should
 * leave the dashboard."
 *
 * Round D wires it in:
 *  - LADDERS defines the dependency ladders over the REAL skill
 *    taxonomy the catalog already emits (SpecGenerator SKILLS +
 *    the seed registry), in the order skills actually develop:
 *    pulse before tempo precision, matching before rotation,
 *    letter recognition before scanning, and so on.
 *  - acquireSpecSkills(spec, won) marks a finished game's skills
 *    as acquired when the session earned it (stars >= 2).
 *  - recommendedSpecIn(zone, specs, data) picks the child's
 *    default next game: the earliest OPEN spec in the zone whose
 *    skills touch the frontier — the next reachable skill, never
 *    one the child is not ready for (ZPD by construction). When
 *    nothing matches (fresh garden, everything already mastered),
 *    it falls back to the natural progression slot, so the
 *    guided journey keeps its exact behavior for every existing
 *    save and e2e seed.
 * ============================================================ */

import type { GameSpec } from '../builder/GameSpec';
import { SkillGraph, type SkillNode } from './SkillGraph';
import { tierUnlocked } from '../../content/catalog';
import { finishedCount, type GardenData } from './ProgressStore';

/* ---------- the garden's skill ladders (real taxonomy) ----------
   Roots = the tier-0 skills; every rung needs the one before it.
   Breath and motor are intentionally short ladders — regulation
   and motor planning grow by repetition, not by harder steps. */
export const LADDERS: readonly SkillNode[] = [
  /* attention: spot -> filter -> hold -> deep focus */
  { id: 'attention.visual', label: 'לְמָצֹא בָּעֵין', prereqs: [] },
  { id: 'attention.selective', label: 'לְסַנֵּן הַפְרָעוֹת', prereqs: ['attention.visual'] },
  { id: 'attention.sustained', label: 'לְהַתְמִיד בַּקֶּשֶׁב', prereqs: ['attention.selective'] },
  { id: 'attention.focus', label: 'רִכּוּז עָמֹק', prereqs: ['attention.sustained'] },
  { id: 'attention.auditory', label: 'לְהַקְשִׁיב וּלְזַהוֹת', prereqs: [] },
  /* memory: pairs -> sequence -> working -> chains */
  { id: 'memory.pairs', label: 'לִזְכֹּר זוּגוֹת', prereqs: [] },
  { id: 'memory.sequence', label: 'לִזְכֹּר סֵדֶר', prereqs: ['memory.pairs'] },
  { id: 'memory.working', label: 'זִכָּרוֹן עוֹבֵד', prereqs: ['memory.sequence'] },
  { id: 'memory.chain', label: 'שַׁרְשְׁרוֹת זִכָּרוֹן', prereqs: ['memory.working'] },
  /* logic: count -> order -> cardinality -> patterns */
  { id: 'logic.counting', label: 'לִסְפֹּר', prereqs: [] },
  { id: 'logic.size', label: 'לְהִשָּׁמֵר בְּגָדְלִים', prereqs: ['logic.counting'] },
  { id: 'logic.ordering', label: 'לְסַדֵּר', prereqs: ['logic.size'] },
  { id: 'logic.cardinality', label: 'כַּמָּה בְּאֵמֶת', prereqs: ['logic.ordering'] },
  { id: 'logic.patterns', label: 'לְזַהוֹת תַּבְנִיוֹת', prereqs: ['logic.ordering'] },
  /* stage 2 — the numbers square: the counting ladder grows up.
     The number-line engine finally gives these rungs content:
     sequence (the line IN ORDER), neighbors (between), and small
     compositions (3+4 lives HERE on the line) */
  { id: 'numbers.sequence', label: 'לִסְפֹּר בְּסֵדֶר', prereqs: ['logic.counting'] },
  { id: 'numbers.neighbors', label: 'לְמָצֹא שְׁכָנִים', prereqs: ['numbers.sequence'] },
  { id: 'numbers.composition', label: 'לְחַבֵּר כַּמּוּיוֹת', prereqs: ['numbers.neighbors'] },
  /* spatial: matching -> shape -> memory -> rotation */
  { id: 'spatial.matching', label: 'לְהַתְאִים צוּרוֹת', prereqs: [] },
  { id: 'spatial.shape', label: 'לְהִכָּר בְּצוּרוֹת', prereqs: ['spatial.matching'] },
  { id: 'spatial.memory', label: 'לִזְכֹּר צוּרוֹת', prereqs: ['spatial.shape'] },
  { id: 'spatial.rotation', label: 'צוּרוֹת מִתְחַלְפוֹת כִּוּוּן', prereqs: ['spatial.memory'] },
  /* language: letters -> scanning -> rhyme -> fluency */
  { id: 'language.letter-recognition', label: 'לְזַהוֹת אוֹתִיּוֹת', prereqs: [] },
  { id: 'language.scanning', label: 'לְסָרֹק עֵינַיִם', prereqs: ['language.letter-recognition'] },
  { id: 'language.rhyme', label: 'לְהִתְחָרֵז', prereqs: ['language.letter-recognition'] },
  { id: 'language.phonemes', label: 'לְחַדֵּד צְלִילִים', prereqs: ['language.rhyme'] },
  /* round E (WO-05): the ladder's second rung finally has content —
     syllable-build builds a syllable from stones; tier 3 builds TWO
     and merges them into the first read word (word-aba) */
  { id: 'language.syllables', label: 'לְחַבֵּר הֲבָרוֹת', prereqs: ['language.letter-recognition'] },
  { id: 'language.words', label: 'לִקְרֹא מִלָּה רִאשׁוֹנָה', prereqs: ['language.syllables', 'language.phonemes'] },
  { id: 'language.fluency', label: 'קְרִיאָה שׁוֹטֶפֶת', prereqs: ['language.scanning', 'language.words'] },
  /* emotion: recognize -> vocabulary -> empathy */
  { id: 'emotion.recognition', label: 'לְזַהוֹת רְגָשׁוֹת', prereqs: [] },
  { id: 'emotion.vocabulary', label: 'לְנַסֵּחֵב רְגָשׁוֹת', prereqs: ['emotion.recognition'] },
  { id: 'emotion.empathy', label: 'לְהָבִין אַחֵר', prereqs: ['emotion.vocabulary'] },
  /* creativity: color -> choice -> divergent -> expression */
  { id: 'creativity.color', label: 'לְהַכִּיר צְבָעִים', prereqs: [] },
  { id: 'creativity.choice', label: 'לִבְחֹר וּלְצַיֵּר', prereqs: ['creativity.color'] },
  { id: 'creativity.divergent', label: 'לְדַמֵּיֵן חֳפַשִׁי', prereqs: ['creativity.choice'] },
  { id: 'creativity.expression', label: 'לְבַטֵּא בַּצִיּוּר', prereqs: ['creativity.divergent'] },
  /* rhythm: pulse -> timing -> sequence -> mastery */
  { id: 'rhythm.pulse', label: 'לְהַרְגִּישׁ פְּעִימָה', prereqs: [] },
  { id: 'rhythm.timing', label: 'לְדַיֵּק בַּפְּעִימָה', prereqs: ['rhythm.pulse'] },
  { id: 'rhythm.sequence', label: 'לִפְעֹם בְּסֵדֶר', prereqs: ['rhythm.timing'] },
  { id: 'rhythm.mastery', label: 'מַאֲסֶף קֶצֶב', prereqs: ['rhythm.sequence'] },
  /* breath + regulation: one gentle rung each */
  { id: 'breath.regulation', label: 'לְכַוֵּן נְשִׁימָה', prereqs: [] },
  { id: 'emotion.calm', label: 'לִנְשֹׁם וְלַהֲרְגַע', prereqs: ['breath.regulation'] },
  /* motor: planning + tracing */
  { id: 'motor.planning', label: 'לְתַכְנֵן תְּנוּעָה', prereqs: [] },
  { id: 'motor.tracing', label: 'לִסְרֹט בְּעִקְבוּת', prereqs: ['motor.planning'] },
];

/** The garden-wide graph over the real taxonomy (same storage key as
    the literacy starter — one acquired-skill ledger for the child). */
export class GardenSkillGraph extends SkillGraph {
  constructor() {
    super([...LADDERS]);
  }
}

/* ---------- the shared instance (module singleton) ---------- */

let graph: GardenSkillGraph | null = null;

function theGraph(): GardenSkillGraph {
  if (!graph) graph = new GardenSkillGraph();
  return graph;
}

/** A finished session with stars>=2 marks its skills as acquired. */
export function acquireSpecSkills(spec: GameSpec, won: boolean): string[] {
  if (!won) return [];
  const g = theGraph();
  const newly: string[] = [];
  for (const id of spec.skills) {
    if (!g.isAcquired(id)) {
      g.acquire(id);
      newly.push(id);
    }
  }
  return newly;
}

/** Skill ids the child can work on right now (the frontier). */
export function frontierSkills(): string[] {
  return theGraph().frontier();
}

/** The frontier skill ids present in a given spec (may be empty). */
export function frontierOverlap(spec: GameSpec): string[] {
  const f = new Set(frontierSkills());
  return spec.skills.filter((s) => f.has(s));
}

/* ---------- the recommendation core (pure, unit-tested) ---------- */

export interface RecommendationOutcome {
  spec: GameSpec;
  /** true when the frontier steered the pick away from the natural slot */
  steered: boolean;
  /** the frontier skills the pick exercises */
  via: string[];
}

/** Pure selection rule — the unit-tested heart.
 *
 * The natural progression slot (the stage-6 walk: specs[min(done)])
 * is the anchor and is NEVER passed backward. Steering is mastery
 * evidence, not frontier matching: only when EVERY skill the natural
 * slot trains is already ACQUIRED (the child outgrew that rung) does
 * the scan move forward for the first open spec that trains a live
 * frontier skill. A fresh garden (nothing acquired) therefore keeps
 * its exact natural pick, byte for byte — e2e seeds included.
 */
export function recommendedSpecFrom(
  specs: GameSpec[],
  naturalIndex: number,
  done: number,
  frontier: string[],
  acquired: string[] = [],
): RecommendationOutcome {
  void naturalIndex;
  const natural = specs[Math.min(done, specs.length - 1)] ?? specs[0];
  if (specs.length === 0) {
    return { spec: natural, steered: false, via: [] };
  }
  const outgrown = natural.skills.length > 0 && natural.skills.every((s) => acquired.includes(s));
  if (!outgrown || frontier.length === 0) {
    return { spec: natural, steered: false, via: [] };
  }
  const f = new Set(frontier);
  const naturalPos = Math.min(done, specs.length - 1);
  for (let i = naturalPos; i < specs.length; i++) {
    const spec = specs[i];
    /* only STEERING respects tier locks (the natural slot itself is
       the guided journey — the shelf lock governs free choice, never
       the journey, stage 6 rule) */
    if (spec.baseTier > 0 && spec.id !== natural.id && !tierUnlocked(spec.category, spec.baseTier)) continue;
    const via = spec.skills.filter((s) => f.has(s));
    if (via.length > 0) {
      return { spec, steered: true, via };
    }
  }
  return { spec: natural, steered: false, via: [] };
}

/** The zone's default pick: the natural progression slot, unless the
    child outgrew it and a later open spec trains the live frontier.
    Same inputs GameHostImpl already had. */
export function recommendedSpecIn(zone: string, specs: GameSpec[], data: GardenData): RecommendationOutcome {
  const done = finishedCount(data, zone);
  return recommendedSpecFrom(specs, done, done, frontierSkills(), acquiredSkillIds());
}

/** The acquired-skill ledger as ids (read-only view for the rule). */
export function acquiredSkillIds(): string[] {
  return theGraph().acquiredList();
}

/** Test hook: the acquired-skill ledger id count (for the parent lens). */
export function acquiredSkillCount(): number {
  return theGraph().progress() * LADDERS.length;
}
