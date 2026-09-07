/* ============================================================
 * catalog — the living bridge between the seed registry and the
 * 144 derived specs.
 *
 * WHY a bridge (and not pushing into GAME_REGISTRY): the builder
 * module is frozen (Stage-6 rules: builder/* is untouchable) and
 * the garden's zone rings + e2e contract count the SEED specs
 * (light-path 0/1, memory-hill 0/3). So the seed registry stays
 * the "milestone spine" of each zone, and this module exposes the
 * merged per-zone catalog the game host and the game shelf play
 * through: seed specs first (identical behavior for every existing
 * save/e2e seed), then the 16 derived specs of the zone.
 * ============================================================ */

import { GAME_REGISTRY, gamesInZone } from '../games/builder/GameRegistry';
import type { GameSpec } from '../games/builder/GameSpec';
import type { GameCategory } from '../data/games';
import { catalogForZone, SPEC_CATALOG, NAME_BY_ID } from './SpecGenerator';
import { validateCatalog } from './SpecValidator';
import { finishCountOf } from './gameFinishes';

/* ============================================================
 * Legacy scene mapping (Stage 6, commit 3).
 *
 * Three existing games predate the 11 templates but must stay
 * reachable inside the catalog world:
 *   - PlayPathScene  (light-path) — unique scene, mapped to a spec
 *     with kind 'open-create' (genuinely no-wrong-answer) and a
 *     scene override so the spec system keeps routing to it.
 *   - BreathPoolScene as LennyStory — already spec-driven: kind
 *     'breath-guide' routes to the 'lenny-story' scene key.
 *   - OpenCanvasScene — already spec-driven: kind 'open-create'
 *     routes to the 'open-create' scene key; the 8 derived
 *     open-create specs play ON it with their own names.
 * ============================================================ */

/** Specs for unique legacy scenes (scene override via params.extra.scene). */
export const LEGACY_SPECS: readonly GameSpec[] = [
  {
    id: 'light-path-play-1',
    kind: 'open-create',
    zone: 'light-path',
    category: 'breath',
    skills: ['breath.regulation', 'motor.planning'],
    narrative: {
      intro: ['שְׁבִיל הָאוֹר מְנֻקָּד בִּפְנָסִים יְשֵׁנִים.', 'בּוֹא נְהַלֵּךְ וְנַדְלִיק — אֵין דֶּרֶךְ שֶׁגּוֹיָה יוֹתֵר.'],
      win: 'הַשְּׁבִיל כּוּלּוֹ זוֹהֵר. זֶה שֶׁלָּכֶם!',
      encourage: 'פָּנָס אֶחָד בְּכָל פַּעַם. הָאוֹר לֹא בּוֹרֵחַ.',
    },
    params: { itemCount: 7, extra: { scene: 'play' } },
    baseTier: 0,
    openEnded: true,
  },
  /* ============================================================
   * stage 22 — the light-path content wave (the owner's roast:
   * the JOURNEY'S FIRST ZONE held ONE game). Five real games on
   * the two engines that fit the lane's soul — light TRAILS you
   * draw with a finger (trace-path) and lanterns you light with
   * a BREATH (breath-guide on LennyStory). The category stays
   * breath (the zone's own), each scene pinned via extra.scene
   * (the validator's legacy exemption — same as the mapping
   * above), tiers 0-2 so the shelf ladder and the world's bands
   * fill out honestly. The garden ring contract stays 0/1: the
   * SEED registry is untouched.
   * ============================================================ */
  {
    id: 'light-trail-1',
    kind: 'trace-path',
    zone: 'light-path',
    category: 'breath',
    skills: ['motor.tracing', 'motor.planning'],
    narrative: {
      intro: ['נְצִיצֵי אוֹר קְטַנִּים רוֹצִים מַסְלּוּל בֵּין הַפְּנָסִים.', 'הִתְחִילוּ בַּנְּצִיץ הָאוֹרֵר וּגְרֹרוּ בְּעִקְבוֹת הַנְּקוּדוֹת!'],
      win: 'שְׁבִיל הַנְּצִיצִים דּוֹלֵק!',
      encourage: 'לְאַט, בְּעִקְבוֹת הָאוֹר. הַנְּצִיץ מְחַכֶּה.',
    },
    params: { rounds: 2, extra: { scene: 'trace-path' } },
    baseTier: 0,
    openEnded: false,
  },
  {
    id: 'light-trail-2',
    kind: 'trace-path',
    zone: 'light-path',
    category: 'breath',
    skills: ['motor.tracing', 'motor.planning', 'attention.focus'],
    narrative: {
      intro: ['הַלַּיְלָה הַשְּׁבִיל אָרֹךְ יוֹתֵר.', 'עֵינַיִם עַל הַנְּצִיץ הָאוֹרֵר — וּגְרֹרוּ לְאַט!'],
      win: 'הַשְּׁבִיל הָאָרֹךְ כֻּלּוֹ זוֹהֵר!',
      encourage: 'הָאוֹר מְחַכֶּה בַּדֶּרֶךְ. אֶפְשָׁר לְהִתְחִיל שׁוּב.',
    },
    params: { rounds: 3, extra: { scene: 'trace-path' } },
    baseTier: 1,
    openEnded: false,
  },
  {
    id: 'light-trail-3',
    kind: 'trace-path',
    zone: 'light-path',
    category: 'breath',
    skills: ['motor.tracing', 'motor.planning', 'logic.ordering'],
    narrative: {
      intro: ['הַקְּבוּצָה הַגְּדוֹלָה שֶׁל שְׁבִיל הָאוֹר מְחַכָּה.', 'גְּרֹרוּ בְּעִקְבוֹת הַנְּקוּדוֹת — וְהַשָּׁמַיִם יִדְלְקוּ!'],
      win: 'הַקְּבוּצָה כֻּלָּהּ נִסְגְּרָה. וָאו!',
      encourage: 'קְצָת לְאַט — וְהַקְּבוּצָה תִּסָּגֵר.',
    },
    params: { rounds: 3, extra: { scene: 'trace-path' } },
    baseTier: 2,
    openEnded: false,
  },
  {
    id: 'light-breath-1',
    kind: 'breath-guide',
    zone: 'light-path',
    category: 'breath',
    skills: ['breath.regulation', 'emotion.calm'],
    narrative: {
      intro: ['לְכָל נְשִׁימָה רַכָּה — פָּנָס שֶׁנִּדְלָק.', 'בּוֹא נִנְשֹׁם לְאַט וְנַדְלִיק אֶת הַדֶּרֶךְ.'],
      win: 'הַפְּנָסִים שֶׁלָּכֶם דוֹלְקִים.',
      encourage: 'נְשִׁימָה רַכָּה... וְעוֹד אַחַת.',
    },
    params: { itemCount: 3, extra: { scene: 'lenny-story' } },
    baseTier: 0,
    openEnded: false,
  },
  {
    id: 'light-breath-2',
    kind: 'breath-guide',
    zone: 'light-path',
    category: 'breath',
    skills: ['breath.regulation', 'emotion.calm', 'attention.calming'],
    narrative: {
      intro: ['הַשְּׁבִיל רוֹצֶה עוֹד אוֹר רַךְ.', 'שְׁלֹשָׁה... אַרְבָּעָה פְּנָסִים — בִּנְשִׁימוֹת שֶׁלָּכֶם.'],
      win: 'כֻּלָּם דּוֹלְקִים. אֵיזֶה שֶׁקֶט נָעִים.',
      encourage: 'אֵין מְהִירוּת בַּנְּשִׁימָה. רַק לְהֵאָרֵר.',
    },
    params: { itemCount: 4, extra: { scene: 'lenny-story' } },
    baseTier: 1,
    openEnded: false,
  },
];

function legacyForZone(zone: string): GameSpec[] {
  return LEGACY_SPECS.filter((s) => s.zone === zone);
}

/* ---------- child-facing names for the seed + legacy specs ----------
   The 144 derived specs name themselves from data/games.ts; the
   hand-written seed specs (and the PlayPath mapping) deserve real
   Hebrew names too — a shelf card that says "breath-lanterns-1" is
   a broken feeling for a 4-year-old and her parent. */

const SEED_DISPLAY: Record<string, string> = {
  'memory-pairs-1': 'זוּגוֹת פְּרָחִים',
  'memory-pairs-2': 'זוּגוֹת נוֹסְפִים',
  'sequence-echo-1': 'מַקְהֵלַת הָאוֹר',
  'find-fish-1': 'הַדָּג הַזָּהוּב',
  'find-fish-2': 'עוֹד דָּגִים בַּנַּחַל',
  'find-fish-3': 'הַנַּחַל הַמָּלֵא',
  'find-fish-4': 'אַלּוּף הַדָּגִים',
  'sort-acorns-1': 'סִדּוּר בְּלוּטִים',
  'sort-acorns-2': 'בְּלוּטִים נוֹסְפִים',
  'match-kites-1': 'עִפְעוֹפִים וּצְלָלִים',
  'match-kites-2': 'עִפְעוֹפִים נוֹסְפִים',
  'find-letter-1': 'הָאוֹת הָרִאשׁוֹנָה',
  'find-letter-2': 'עוֹד אוֹתִיּוֹת',
  'find-letter-3': 'הָאַרְנֶבֶת צָרִיכָה עָזְרָה',
  'find-letter-4': 'אַלּוּף הָאוֹתִיּוֹת',
  'emotion-turtle-1': 'מָה הַצָּב מַרְגִּישׁ?',
  'emotion-turtle-2': 'רְגָשׁוֹת נוֹסְפִים',
  'emotion-turtle-3': 'הַצָּב לָמַד הַרְבֵּה',
  'emotion-turtle-4': 'אַלּוּף הָרְגָשׁוֹת',
  'paint-flower-1': 'הַפֶּרַח שֶׁל הַדְּבוֹרָה',
  'drum-beat-1': 'הַתֹּף הַקָּטָן',
  'drum-beat-2': 'הַקֶּצֶב הֶאָרֹךְ',
  'drum-beat-3': 'קֶצֶב מָהִיר',
  'drum-beat-4': 'אַלּוּף הַתֹּף',
  'drum-beat-5': 'לְהָקָה שְׁלֵמָה',
  'breath-lanterns-1': 'פָּנָסֵי הַלַּיְלָה',
  'breath-lanterns-2': 'עוֹד פָּנָסִים',
  'open-create-1': 'הַצַּיִר הַחָפְשִׁי',
  'light-path-play-1': 'שְׁבִיל הַפָּנָסִים',
  /* stage 22 — the light-path wave's own names */
  'light-trail-1': 'נְצִיצֵי הָאוֹר',
  'light-trail-2': 'שְׁבִיל הַנְּצִיצִים הָאָרֹךְ',
  'light-trail-3': 'הַקְּבוּצָה הַגְּדוֹלָה שֶׁל הָאוֹר',
  'light-breath-1': 'נְשִׁימַת הַפָּנָס',
  'light-breath-2': 'עוֹד פְּנָסִים בַּנְּשִׁימָה',
  /* stage 15-C — the content flood */
  'rainbow-bridge-1': 'גֶּשֶׁר הַקֶּשֶׁת',
  'rainbow-bridge-2': 'גֶּשֶׁר הַקֶּשֶׁת — חֲמִשָּׁה צְבָעִים',
  'rainbow-bridge-3': 'גֶּשֶׁר הַקֶּשֶׁת הַמְלֵא',
  'leaf-nests-1': 'קִנֵּי הֶעָלִים',
  'leaf-nests-2': 'עָלִים נוֹפְלִים',
  'leaf-nests-3': 'קִנֵּי הַסְּתָיו',
  'true-shadows-1': 'צְלָלִים מְדֻיֶּיקִים',
  'true-shadows-2': 'עוֹד צְלָלִים אֲמִתִּיִּים',
  'true-shadows-3': 'אַלּוּף הַצְּלָלִים',
  'star-threads-1': 'קִשּׁוּר הַכּוֹכָבִים',
  'star-threads-2': 'קְבוּצָה גְּדוֹלָה',
  'star-threads-3': 'עֶשֶׂרָה כּוֹכָבִים',
  'wind-melody-1': 'פַּעֲמוֹנֵי הָרוּחַ',
  'wind-melody-2': 'מֶלוֹדִיּוֹת הָרוּחַ',
  'wind-melody-3': 'קוֹנְצֶרְט הָרוּחַ',
  /* stage 16-b — the games flood */
  'sequence-echo-2': 'הַסֵּדֶר הָרִאשׁוֹן',
  'memory-pairs-3': 'זוּגוֹת הַלַּיְלָה',
  'count-acorns-1': 'סְפִירַת בְּלוּטִים',
  'count-acorns-2': 'עוֹד בְּלוּטִים לִסְפֹּר',
  'count-acorns-3': 'סוּפַת הַבְּלוּטִים',
  'trace-stars-1': 'שְׁבִיל הַכּוֹכָבִים',
  'trace-stars-2': 'שְׁבִיל אָרֹךְ',
  'trace-stars-3': 'הַקְּבוּצָה הַגְּדוֹלָה',
  'match-kites-3': 'שְׁמוֹנָה עִפְעוֹפִים',
  'find-frog-1': 'אֵיפֹה הַצָּפְרְדֵּעַ?',
  'find-frog-2': 'הַצָּפְרְדֵּעַ מִתְחַבֵּא',
  'find-frog-3': 'שֵׁשׁ עֲלֵי בְּרֵכָה',
  'rhyme-pick-1': 'מִי חוֹרֵפֶת?',
  'rhyme-pick-2': 'חֲרִיזוֹת נוֹסְפוֹת',
  'rhyme-pick-3': 'אַלּוּף הַחֲרִיזָה',
  /* round E (WO-05) — the syllables speak */
  'syllable-build-1': 'הַהֲבָרָה הָרִאשׁוֹנָה',
  'syllable-build-2': 'עוֹד הֲבָרוֹת',
  'syllable-build-3': 'הֲבָרוֹת אֲרֻכּוֹת',
  'syllable-build-4': 'הַתְּנוּעָה מִתְחַלֶּפֶת',
  'syllable-build-5': 'אָזֶן קְסוּמָה',
  'syllable-build-6': 'שְׁלֹשׁ אֲבָנִים',
  'syllable-build-7': 'הָאָזֶן מְסַנֶּנֶת',
  'syllable-build-8': 'הַמִּלָּה אַבָּא',
  'syllable-build-9': 'הַמִּלָּה אִמָּא',
  'syllable-build-10': 'אַלּוּף הַהֲבָרוֹת',
  /* stage 2 — the numbers wave: the lantern number line + the
     square's tap-to-count lanterns */
  'number-line-1': 'הַפָּנָס הָרִאשׁוֹן',
  'number-line-2': 'עוֹד פָּנָסִים עַל הַקַּו',
  'number-line-3': 'הַחֲלוֹן הֶחָבוּי',
  'number-line-4': 'סְפִירָה מֵהָעֲגָנִים',
  'number-line-5': 'כַּמּוּיוֹת מִתְחַבְּרוֹת',
  'number-line-6': 'עוֹד חִיבּוּרִים',
  'number-line-7': 'הַקַּו הָאָרֹךְ',
  'number-line-8': 'הַבַּיִת הֶחָשׁוּךְ',
  'number-line-9': 'שְׁכָנִים בַּלַּיְלָה',
  'number-line-10': 'אַלּוּף הַשְּׁכָנִים',
  'count-lanterns-1': 'סְפִירַת פָּנָסִים',
  'count-lanterns-2': 'פָּנָסִים נוֹפְלִים',
  'count-lanterns-3': 'הַסְּפִירָה הַמְדֻיֶּקֶת',
  'count-lanterns-4': 'אָסֶף הָאוֹרוֹת',
  'count-lanterns-5': 'סוּפַת הַפָּנָסִים',
  'count-lanterns-6': 'אַלּוּף הַסְּפִירָה',
};

/** The name a child (or parent) reads on a shelf card — Hebrew for
 *  every game: derived, seed, and legacy alike. */
export function displayNameFor(spec: GameSpec): string {
  return NAME_BY_ID[spec.id] ?? SEED_DISPLAY[spec.id] ?? spec.id;
}

/** Boot-time gate: all 144 derived specs + the hand-written registry
 *  + the legacy mappings must validate. Throws loudly in dev/CI when
 *  one does not — a bad spec never reaches a child. (Stage 15-C: the
 *  registry joined the gate — it holds hand-written specs now too.) */
export function installCatalog(): void {
  const bad = validateCatalog([...SPEC_CATALOG, ...LEGACY_SPECS, ...GAME_REGISTRY]);
  const ids = Object.keys(bad);
  if (ids.length > 0) {
    console.error(`[catalog] ${ids.length} invalid specs`, bad);
    throw new Error(`catalog: ${ids.length} specs failed validation`);
  }
}

/** The full playable list for a zone: seed spine first, then the
 *  derived catalog games (tiers 0..3), then any legacy scene specs. */
export function zoneCatalog(zone: string): GameSpec[] {
  return [...gamesInZone(zone), ...catalogForZone(zone), ...legacyForZone(zone)];
}

/** Legacy + derived lookup. */
export function anySpec(id: string): GameSpec | undefined {
  return (
    GAME_REGISTRY.find((s) => s.id === id) ??
    SPEC_CATALOG.find((s) => s.id === id) ??
    LEGACY_SPECS.find((s) => s.id === id)
  );
}

/* ---------- tier locking (Stage 6, commit 2) ---------- */

/** Finishes needed on a previous-tier game to open the next tier. */
export const TIER_UNLOCK_AFTER = 3;

/**
 * A tier-t game opens when some tier-(t-1) game of the SAME category
 * was completed ×3 (t=0 always open). Reads real recorded finishes
 * (lenny-game-finishes-v1) — nothing invented. Stage 2: the pool of
 * "games of the category" is the SEED SPINE + the derived catalog —
 * the hand-written specs are real games a child really finished (the
 * numbers category is registry-ONLY, so its whole ladder lives on
 * seeds; every other category just gains honest extra evidence).
 */
function categorySpecs(category: GameCategory): GameSpec[] {
  return [...GAME_REGISTRY, ...SPEC_CATALOG].filter((s) => s.category === category);
}

export function tierUnlocked(category: GameCategory, tier: number, exceptSpecId?: string): boolean {
  if (tier <= 0) return true;
  const prev = categorySpecs(category).filter(
    (s) => s.baseTier === tier - 1 && s.id !== exceptSpecId,
  );
  return prev.some((s) => finishCountOf(s.id) >= TIER_UNLOCK_AFTER);
}

/** How many more finishes are missing to open this tier (0 = open). */
export function tierMissing(category: GameCategory, tier: number, exceptSpecId?: string): number {
  if (tierUnlocked(category, tier, exceptSpecId)) return 0;
  const best = Math.max(
    ...categorySpecs(category)
      .filter((s) => s.baseTier === tier - 1)
      .map((s) => finishCountOf(s.id)),
    0,
  );
  return Math.max(0, TIER_UNLOCK_AFTER - best);
}
