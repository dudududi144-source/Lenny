/* ============================================================
 * SpecGenerator — the 144-name seed becomes a living catalog.
 *
 * data/games.ts holds the 144 Hebrew names (9 categories × 16,
 * 4 tiers × 4 games). This module derives a playable GameSpec
 * from EVERY name, using the 11 builder templates (GameKind).
 *
 *   memory      -> memory-pairs                (16)
 *   attention   -> find-target                 (16)
 *   logic       -> sort-order + sequence-echo  (8+8)
 *   spatial     -> match-shadow                (16)
 *   language    -> letter-find                 (16)
 *   emotion     -> emotion-name                (16)
 *   creativity  -> paint-fill + open-create    (8+8)
 *   rhythm      -> rhythm-tap                  (16)
 *   breath      -> breath-guide                (16)
 *
 * Everything is deterministic: same seed names in, same 144
 * specs out — no randomness, no clock, no storage.
 *
 * Params are tuned so every tier-0 spec behaves EXACTLY like the
 * hand-written seed specs the e2e suite grew up on (item counts,
 * round counts, speeds) — the catalog grows without moving the
 * ground under existing games.
 * ============================================================ */

import { GAMES, CATEGORY_ORDER, type GameCategory } from '../data/games';
import type { GameKind, GameNarrative, GameParams, GameSpec } from '../games/builder/GameSpec';
import type { ZoneId } from '../data/garden';

/* ---------- category -> garden zone ---------- */

export const ZONE_FOR_CATEGORY: Record<GameCategory, ZoneId> = {
  memory: 'memory-hill',
  attention: 'attention-stream',
  logic: 'thinking-forest',
  spatial: 'space-sky',
  language: 'words-valley',
  emotion: 'feelings-garden',
  creativity: 'creativity-meadow',
  rhythm: 'rhythm-square',
  breath: 'breath-pool',
  /* stage 2 — the numbers wave: the registry-only category hosts its
     16 hand-written specs in the garden's eleventh zone (the validator
     enforces the coherence for them, like every category) */
  numbers: 'numbers-square',
};

/* ---------- category -> template(s) ---------- */

/** 16 names = 4 tiers × 4; two-kind categories split 2+2 within each tier. */
export const KINDS_FOR_CATEGORY: Record<GameCategory, [GameKind] | [GameKind, GameKind]> = {
  memory: ['memory-pairs'],
  attention: ['find-target'],
  logic: ['sort-order', 'sequence-echo'],
  spatial: ['match-shadow'],
  language: ['letter-find'],
  emotion: ['emotion-name'],
  creativity: ['paint-fill', 'open-create'],
  rhythm: ['rhythm-tap'],
  breath: ['breath-guide'],
  /* stage 2 — the numbers wave: the category is REGISTRY-ONLY (the
     144-name derivation matrix stays 9×16 — CATEGORY_ORDER deliberately
     excludes 'numbers'), so this entry is documentation, never a
     derivation input. The zone's shelf rides the hand-written seeds:
     10 number-line + 6 count-tap specs in GameRegistry. */
  numbers: ['number-line'],
};

/* ---------- per-kind knobs (tier 0 mirrors the seed specs) ---------- */

type ParamRecipe = (tier: number) => GameParams;

const PARAMS: Record<GameKind, ParamRecipe> = {
  'memory-pairs': (t) => ({ itemCount: 4 + t * 2, rounds: 1 }),
  'find-target': (t) => ({ itemCount: 5 + t, speed: 1 }),
  'sort-order': (t) => ({ itemCount: 4 + t }),
  'match-shadow': (t) => ({ itemCount: 4 + t * 2 }),
  'letter-find': (t) => ({ itemCount: 6, rounds: 5 + t * 2 }),
  'emotion-name': (t) => ({ rounds: 5 + t * 2 }),
  'paint-fill': (t) => ({ itemCount: 5 + t }),
  'rhythm-tap': (t) => ({ rounds: Math.min(24, 8 + t * 4), speed: Math.min(102, 78 + t * 8) }),
  'breath-guide': (t) => ({ itemCount: Math.min(5, 3 + t * 2) }),
  'open-create': () => ({ itemCount: 7 }),
  'sequence-echo': (t) => ({ rounds: 3 + t }),
  /* stage 16-b kinds: the four new templates are NOT part of the 144
     derived catalog (KINDS_FOR_CATEGORY stays frozen — the e2e ground
     never moves); these recipes exist because the records are keyed by
     the full GameKind union, and they document each kind's knob map
     (the DDA profile the scenes actually read via dda.tier()). */
  'count-tap': (t) => ({ rounds: 3 + t }),
  'trace-path': (t) => ({ rounds: 2 + Math.min(2, t) }),
  'sound-hunt': (t) => ({ rounds: 4 + t }),
  'rhyme-pick': (t) => ({ rounds: 4 + t }),
  /* round E (WO-05): registry-only kind — the recipe exists for Record
     completeness and documents the knob map; the derived catalog never
     sees this kind (KINDS_FOR_CATEGORY stays frozen). */
  'syllable-build': (t) => ({ rounds: 3 + t }),
  /* stage 2 — the numbers wave: registry-only kind (same discipline).
     The knob map the scenes read through dda.tier(): rounds grow with
     the tier, the line itself grows 10 -> 20 at tier 2. */
  'number-line': (t) => ({ rounds: 3 + t }),
};

/* ---------- per-kind skills (tier adds depth) ---------- */

type SkillRecipe = (tier: number, indexInCategory: number) => string[];

const SKILLS: Record<GameKind, SkillRecipe> = {
  'memory-pairs': (t) => [
    'memory.pairs',
    'attention.focus',
    ...(t >= 1 ? ['memory.sequence'] : []),
    ...(t >= 2 ? ['attention.selective'] : []),
  ],
  'sequence-echo': (t) => [
    'memory.working',
    'memory.sequence',
    ...(t >= 1 ? ['attention.focus'] : []),
    ...(t >= 3 ? ['memory.chain'] : []),
  ],
  'find-target': (t) => [
    'attention.visual',
    'attention.selective',
    ...(t >= 1 ? ['attention.sustained'] : []),
    ...(t >= 2 ? ['attention.focus'] : []),
  ],
  'sort-order': (t) => [
    'logic.ordering',
    'logic.size',
    ...(t >= 1 ? ['motor.planning'] : []),
    ...(t >= 2 ? ['logic.patterns'] : []),
  ],
  'match-shadow': (t) => [
    'spatial.matching',
    'spatial.shape',
    ...(t >= 1 ? ['spatial.memory'] : []),
    ...(t >= 2 ? ['spatial.rotation'] : []),
  ],
  'letter-find': (t) => [
    'language.letter-recognition',
    ...(t >= 1 ? ['language.scanning'] : []),
    ...(t >= 2 ? ['language.fluency'] : []),
  ],
  'emotion-name': (_t, i) => ['emotion.recognition', i % 2 === 0 ? 'emotion.vocabulary' : 'emotion.empathy'],
  'paint-fill': () => ['creativity.color', 'creativity.choice'],
  'open-create': () => ['creativity.divergent', 'creativity.expression'],
  'rhythm-tap': (t) => [
    'rhythm.timing',
    t === 0 ? 'rhythm.pulse' : t < 3 ? 'rhythm.sequence' : 'rhythm.mastery',
  ],
  'breath-guide': () => ['breath.regulation', 'emotion.calm'],
  /* stage 16-b kinds (registry-only — see the PARAMS note above) */
  'count-tap': (t) => [
    'logic.counting',
    'attention.focus',
    ...(t >= 1 ? ['logic.cardinality'] : []),
  ],
  'trace-path': (t) => [
    'motor.tracing',
    'motor.planning',
    ...(t >= 2 ? ['spatial.shape'] : []),
  ],
  'sound-hunt': (t) => [
    'attention.auditory',
    'attention.selective',
    ...(t >= 1 ? ['attention.sustained'] : []),
  ],
  'rhyme-pick': (t) => [
    'language.rhyme',
    'memory.working',
    ...(t >= 2 ? ['language.phonemes'] : []),
  ],
  /* round E (WO-05): the literacy rungs — hear, build, then read */
  'syllable-build': (t) => [
    'language.letter-recognition',
    'language.syllables',
    ...(t >= 3 ? ['language.words'] : []),
  ],
  /* stage 2 — the numbers ladder: count -> order -> neighbors -> join */
  'number-line': (t) => [
    'logic.counting',
    'numbers.sequence',
    ...(t >= 1 ? ['numbers.neighbors'] : []),
    ...(t >= 2 ? ['numbers.composition'] : []),
  ],
};

/* ---------- per-kind narrative voice ---------- */

interface NarrativeRecipe {
  intro(name: string, i: number): string[];
  win: string[];
  encourage: string[];
}

const NARRATIVES: Record<GameKind, NarrativeRecipe> = {
  'memory-pairs': {
    intro: (n, i) => [
      [`${n}! הַפַּרְפַּר שָׁכַח אֵיפֹה הַזּוּגוֹת — בּוֹא נַעֲזֹר לוֹ לִזְכֹּר.`, 'הַפְּכוּ כָּרְטִיס, מָצְאוּ זוּג.'],
      [`${n} — הָאֲבָנִים יְשֵׁנוֹת. זִכְרוֹן עָדִין יָעִיר אוֹתָן.`, 'מַה חָבוּי מֵאֲחָר?'],
      [`${n}! בּוֹא נִזְכֹּר לְאַט, בְּכִיף.`, 'עֵינַיִם עֲלֵיהֶן, לֵב שָׁקֵט.'],
      [`${n} — הַזִּכָּרוֹן מִתְחַזֵּק כְּמוֹ שְׁרִיר.`, 'כָּל זוּג שֶׁנִּמְצָא — נִיצָה שֶׁנִּפְתָּחַת.'],
    ][i % 4],
    win: ['הַכֹּל זָכוּר! הַפַּרְפַּר מְקַשְׁקֵשׁ בְּשִׂמְחָה!', 'הַזִּכָּרוֹן זוֹהֵר כְּמוֹ כּוֹכָבִים!'],
    encourage: ['נִסּוּ שׁוּב — הַזּוּגוֹת מְחַכִּים לָכֶם.', 'לֹא נוֹרָא. הַזִּכָּרוֹן מִתְאַמֵּן אִתְּכֶם.'],
  },
  'sequence-echo': {
    intro: (n, i) => [
      [`${n}! הַגּוּפִים הַזּוֹהֲרִים יְנַגְּנוּ סֵדֶר קָסוּם.`, 'הִסְתַּכְּלוּ... וְעַכְשָׁו חַזְרוּ!'],
      [`${n} — הַלַּיְלָה מְלֻדָּךְ. אֵיזֶה אוֹר יָבוֹא אַחֲרֵי אֵיזֶה אוֹר?`, 'עֵינַיִם פְּקוּחוֹת, אֶצְבַּע מוּכָן.'],
      [`${n}! סֵדֶר הָאוֹרוֹת מִתְאָרְךְ.`, 'כְּמוֹ מְלוֹדִיָּה — רַק שֶׁל אוֹר.'],
      [`${n} — הַזִּכָּרוֹן הָעוֹבֵד הַחָכָם בַּגַּן.`, 'רְגַע, עוֹד רֶגַע... וְעַכְשָׁו!'],
    ][i % 4],
    win: ['כָּל הַסְּדָרִים זָכוּרִים! הַגַּן נוֹצֵץ מִשִּׂמְחָה!', 'מֶלֶךְ וּמַלְכַּת הַסֵּדֶר! הָאוֹרוֹת מִתְפַּעֲלִים.'],
    encourage: ['כִּמְעַט! בּוֹא נִרְאֶה אֶת הַסֵּדֶר עוֹד פַּעַם.', 'הָאוֹרוֹת סַבְלָנִים. עוֹד פַּעַם, בִּרְגִיעָה.'],
  },
  'find-target': {
    intro: (n, i) => [
      [`${n}! הַדָּגִים שׂוֹחִים בַּנַּחַל — מִי מֵהֶם הַמְבֻקָּשׁ?`, 'עֵינַיִם שְׁנוֹנוֹת, לֹא צָרִיךְ לְמַהֵר.'],
      [`${n} — הַנַּחַל מָלֵא גַּלְגִּילִים.`, 'רַק לְהִסְתַּכֵּל... אוֹן הַזֹּהַר?'],
      [`${n}! חִפּוּשׂ בַּמַּיִם הַשְּׁקֵטִים.`, 'הַדָּג הַנָּכוֹן תָּמִיד מְצַפֶּה לָכֶם.'],
      [`${n} — מַסָּע שֶׁל חִפּוּשׂ עָדִין.`, 'כָּל סִבּוּב מְגַלֶּה מַשֶּׁהוּ.'],
    ][i % 4],
    win: ['נִמְצָא! עֵינַיִם חַדּוֹת כְּמוֹ שֶׁל עֵיט!', 'הַנַּחַל מְרַעִיף כַּפַּיִם (בְּגַלִּים)!'],
    encourage: ['הִסְתַּכְּלוּ בְּרַכּוּת — הַזֹּהַר שָׁם.', 'עוֹד סִבּוּב קָטָן — קָרוֹב, קָרוֹב!'],
  },
  'sort-order': {
    intro: (n, i) => [
      [`${n}! הַסְּנַאי אוֹסֵף בְּלוּטִים — רַק צָרִיךְ סֵדֶר.`, 'מֵהַקָּטָן אֶל הַגָּדוֹל!'],
      [`${n} — לַכֹּל יֵשׁ מָקוֹם. מָצְאִים אוֹתוֹ בִּיחָד.`, 'רֶגַע שֶׁל חִשִׁיבָה... וּמִקְמוֹ.'],
      [`${n}! סִדּוּר זְהָב.`, 'אֵיפֹה שֶׁהוּא יֵרָאֶה הֵיטֵב?'],
      [`${n} — הַמִּגְדָּל נִבְנֶה צַעַד אַחַר צַעַד.`, 'קֹדֶם חוֹשְׁבִים, אַחֲר כָּךְ נוֹגְעִים.'],
    ][i % 4],
    win: ['סֵדֶר מוּשְׁלָם! הַסְּנַאי מְרַקֵּד מֵרֹב שִׂמְחָה!', 'הַכֹּל בְּמָקוֹמוֹ — אַדְרִיכָל אֲמִתִּי!'],
    encourage: ['אֵיזֶה קָטָן יוֹתֵר? בּוֹא נִמְדֹּד בִּיחָד.', 'לֹא נוֹרָא — גַּם הַסְּנַאי מִתְבַּלְבֵּל לְפַעֲמִים.'],
  },
  'match-shadow': {
    intro: (n, i) => [
      [`${n}! הָעִפְעוֹפִים הִתְבַּלְבְּלוּ בַּשָּׁמַיִם.`, 'כָּל צֵל רוֹצֶה אֶת הַגוּף שֶׁלּוֹ בַּחֲזָרָה.'],
      [`${n} — צוּרוֹת רוֹקְדוֹת עִם הַצְּלָלִים.`, 'מִסְתַּכְּלִים לְאַט... וּמוֹצְאִים אֶת הַחֲבֵר.'],
      [`${n}! מִשְׂחַק צֵל בַּשֶּׁמֶשׁ שֶׁל אַחֲרֵי הַצָּהֳרַיִם.`, 'הַצֵּל הַנָּכוֹן תָּמִיד בּוֹלֵט.'],
      [`${n} — הַמֶּרְחָב מְשַׂחֵק מַחְבֵּאוֹת.`, 'רַק לְהַבִּיט בַּקְּצֵווֹת.'],
    ][i % 4],
    win: ['כָּל הַצְּלָלִים מָצְאוּ אֶת עַצְמָם! מַדְהִים!', 'הַשָּׁמַיִם סְדוּרִים — הָעִפְעוֹפִים שָׂמֵחִים!'],
    encourage: ['הִסְתַּכְּלוּ בַּצּוּרָה שֶׁל הַצֵּל.', 'כַּמָּה קְצֵווֹת? בּוֹא נִסְפֹּר בִּיחָד.'],
  },
  'letter-find': {
    intro: (n, i) => [
      [`${n}! הָאַרְנֶבֶת אִבְּדָה אוֹתִיּוֹת בַּעֵמֶק.`, 'מִי יַעֲזֹר לָהּ לְאַסֹּף אוֹתָן?'],
      [`${n} — אוֹתִיּוֹת מִסְתַּתֶּרוֹת בֵּין הַפְּרָחִים.`, 'הָאוֹת שֶׁל הַיּוֹם מְחַכָּה.'],
      [`${n}! עֵמֶק הַמִּלִּים מְנֻקֶּד בְּאוֹתִיּוֹת.`, 'מֵאוֹת אַחַת מִתְחִילָה מִלָּה גְּדוֹלָה.'],
      [`${n} — צָד אוֹתִיּוֹת, בִּלִּי לְמַהֵר.`, 'הַעֵינַיִם סוֹרְקוֹת, הַלֵּב רָגוּעַ.'],
    ][i % 4],
    win: ['כָּל הָאוֹתִיּוֹת נִמְצְאוּ! הָאַרְנֶבֶת מְרַקֶּדֶת!', 'הָאוֹתִיּוֹת חוֹזְרוֹת הַבַּיְתָה. אַלּוּף!'],
    encourage: ['הִסְתַּכְּלוּ בַּצּוּרָה שֶׁל הָאוֹת — הִיא שָׁם.', 'עוֹד חֵץ מֵהָאַרְנֶבֶת: הִיא מַאֲמִינָה בָּכֶם.'],
  },
  'emotion-name': {
    intro: (n, i) => [
      [`${n}! הַצָּב מַרְגִּישׁ מַשֶּׁהוּ — מָה הוּא מַרְגִּישׁ?`, 'לְכָל רֶגֶשׁ יֵשׁ מָקוֹם. גַּם כָּאן.'],
      [`${n} — פָּנִים מְסַפְּרִים בְּלִי מִלִּים.`, 'מִסְתַּכְּלִים עַל הָעֵינַיִם... וְהַפֶּה.'],
      [`${n}! הַלֵּב מְדַבֵּר בִּצְבָעִים.`, 'אֵיךְ הָיִיתֶם מַרְגִּישִׁים?'],
      [`${n} — רְגָשׁוֹת בָּאִים וְהוֹלְכִים כְּמוֹ עָנָנִים.`, 'נִזְהֶה... וּמְזַהִים.'],
    ][i % 4],
    win: ['הַצָּב מַרְגִּישׁ שֶׁמְּבִינִים אוֹתוֹ. תּוֹדָה רַבָּה!', 'אֵיזֶה זִיהוּי! הַלֵּב נֶחְמָד כְּשֶׁקּוֹרְאִים אוֹתוֹ.'],
    encourage: ['הִסְתַּכְּלוּ בַּפָּנִים. מָה הֵם אוֹמְרִים?', 'לֹא נוֹרָא — גַּם לְמָבוּגִים קָשֶׁה לְפַעֲמִים.'],
  },
  'paint-fill': {
    intro: (n, i) => [
      [`${n}! הַדְּבוֹרָה רוֹצָה לְצַיֵּר — וְאֵין לָהּ צְבָעִים.`, 'בְּחָרוּ צֶבַע וּמַלְאוּ עָלֶה.'],
      [`${n} — הַגַּן מְחַכֶּה לַצֶּבַע שֶׁלָּכֶם.`, 'אֵין צֶבַע נָכוֹן. יֵשׁ צֶבַע שֶׁלָּכֶם.'],
      [`${n}! פַּטִּיפּוֹן צָבוּעַ עוֹשֶׂה אֶת הַיּוֹם.`, 'מַלְאוּ, רִקְדוּ, צָבְעוּ!'],
      [`${n} — הַמַּכַּחֹשֶׁת שֶׁל לֶנִי מוּכָנָה.`, 'כָּל צֶבַע מְסַפֵּר סִפּוּר.'],
    ][i % 4],
    win: ['וָאו, מַה פֵּרַח! הַדְּבוֹרָה מְרַחֶפֶת מֵרֹב שִׂמְחָה!', 'הַגַּן נִצְבַּע בַּצִּבּוּעַ שֶׁלָּכֶם!'],
    encourage: ['תְּנוּעָה מְעַנְיֶנֶת! תַּמְשִׁיךְ.', 'אֵין טָעוּת בַּצִּבּוּעַ — יֵשׁ גִּלּוּי.'],
  },
  'open-create': {
    intro: (n, i) => [
      [`${n}! בְּרוּכִים הַבָּאִים לַאֲחוּ הַיְּצִירָה.`, 'אֵין נָכוֹן וְלֹא נָכוֹן — יֵשׁ שֶׁלָּכֶם.'],
      [`${n} — קַו, עִגּוּל, צֶבַע. מִמְךָּ וְהָלְאָה.`, 'תַּעֲשׂוּ מַה שֶּׁבָּא לָכֶם!'],
      [`${n}! הַמַּטֶּה הַקָּסוּם הַזֶּה בְּיַדֵיכֶם.`, 'כָּל נְגִיעָה מְשַׁנָּה אֶת הָעוֹלָם.'],
      [`${n} — הַחֲלוֹמוֹת אוֹהֲבִים צִבּוּעַ.`, 'רַק תַּתְחִילוּ. הַשֶּׁאָר יָבוֹא.'],
    ][i % 4],
    win: ['וָאו — מַה שֶּׁיָּצַרְתֶּם שֶׁלָּכֶם לְגַמְרֵי!', 'יְצָרְתָּ עוֹלָם. הַגַּן גָּאֶה בָּכֶם.'],
    encourage: ['תְּנוּעָה מְעַנְיֶנֶת!', 'כָּל קַו הוּא הַתְחָלָה.'],
  },
  'rhythm-tap': {
    intro: (n, i) => [
      [`${n}! הַתֹּף הַגָּדוֹל הִפְסִיק לְתַפֵּעַ.`, 'בּוֹא נַחֲזִיר לוֹ אֶת הַקֶּצֶב!'],
      [`${n} — הַקֶּצֶב בָּרַגְלַיִם וּבַכַּפּוֹת.`, 'טַפּ, טַפּ, טַפּ... עַכְשָׁו!'],
      [`${n}! הָאוֹרוֹת פּוֹעֲמִים — פּוֹעֵם אִתָּם.`, 'הַאֲזָנָה... וְאָז הַפְּעִימָה.'],
      [`${n} — לֵב הַגַּן דוֹפֵק. מַקְשִׁיבִים?`, 'לְאַט... חָזָק... לְאַט.'],
    ][i % 4],
    win: ['הַקֶּצֶב חָזַר! הַכִּכָּר רוֹקֵד!', 'הַתֹּף וְאַתֶּם — לְהָקָה אַחַת!'],
    encourage: ['הַאֲזִינוּ לַקֶּצֶב — הוּא עוֹזֵר לָכֶם.', 'לֹא נוֹרָא. הַפְּעִימָה הַבָּאָה תִּפֹּל בַּמָּקוֹם.'],
  },
  'breath-guide': {
    intro: (n, i) => [
      [`${n}! הַבְּרֵכָה שְׁקֵטָה. נִנְשֹׁם אִתָּהּ.`, 'שָׁאִיפָה... וְעַכְשָׁו נְשִׁיפָה אֲרֻכָּה.'],
      [`${n} — פָּנָס קָטָן מְחַכֶּה לִנְשִׁימָה שֶׁלָּכֶם.`, 'לְאַט מְאֹד. כְּמוֹ רוּחַ רַכָּה.'],
      [`${n}! הָאוֹר נוֹשֵׁם אִתְּכֶם.`, 'הַבִּטְנוֹ עוֹלֶה... הַבִּטְנוֹ יוֹרֵד...'],
      [`${n} — שֶׁקֶט בִּפְנִים מַתְחִיל בִּנְשִׁימָה.`, 'אַתֶּם וְהָאוֹר. אֵין עוֹד כְּלוּם.'],
    ][i % 4],
    win: ['הַפָּנָסִים זוֹהֲרִים. הַשֶּׁקֶט נִשְׁאָר אִתְּכֶם.', 'נִנְשַׁם יָפֶה. הַבְּרֵכָה תוֹדָה לָכֶם.'],
    encourage: ['נְשִׁימָה רַכָּה, בְּלִי לְמַהֵר.', 'אֵין פֹּה נָכוֹן וְלֹא נָכוֹן. רַק לִנְשֹׁם.'],
  },
  /* stage 16-b kinds (registry-only — the derived catalog never sees
     these; the hand-written specs carry their own narratives) */
  'count-tap': {
    intro: (n) => [`${n}! הַסְּנַאי פִּזֵר בְּלוּטִים.`, 'גְּעוּ בְּכָל בְּלוּט — אַחַת, שְׁתַּיִם, שָׁלוֹשׁ!'],
    win: ['הַסְּנַאי סָפַר הַכֹּל! אֲבָל אֵיזוֹ סְפִירָה!'],
    encourage: ['עוֹד בְּלוּט מְחַכֶּה — גְּעוּ בּוֹ.'],
  },
  'trace-path': {
    intro: (n) => [`${n}! הַכּוֹכָבִים רוֹצִים מַסְלּוּל.`, 'הִתְחִילוּ בַּכּוֹכָב הָאוֹרֵר וּגְרֹרוּ בְּעִקְבוֹת הַנְּקוּדוֹת!'],
    win: ['הַמַּסְלּוּל כֻּלּוֹ זוֹהֵר!'],
    encourage: ['הַנְּקוּדָה הַבָּאָה מְחַכָּה — גְּרֹרוּ אֲלֵיהָ.'],
  },
  'sound-hunt': {
    intro: (n) => [`${n}! צָפְרְדֵּעַ מִתְחַבֵּא בַּבְּרֵכָה.`, 'הַקְשִׁיבוּ לַקּוֹרֵא... וּגְעוּ בָּעָלֶה שֶׁמְּבַעְבַּעַ!'],
    win: ['הַצָּפְרְדֵּעַ נִמְצָא! הַבְּרֵכָה שָׂרָה!'],
    encourage: ['הַקְשִׁיבוּ שׁוּב — הַבּוּעוֹת יָדִיעוּ.'],
  },
  'rhyme-pick': {
    intro: (n) => [`${n}! הַיַּנְשׁוּף שָׁר מִלָּה.`, 'מִי מֵהַמִּלִּים מִתְחָרֵז אִתָּהּ? הַקְשִׁיבוּ!'],
    win: ['חֲרִיזָה מֻשְׁלֶמֶת! הָאָזֶן שֶׁלָּכֶם קְסֻמָּה!'],
    encourage: ['הַקְשִׁיבוּ שׁוּב — הַמִּלָּה תָּשִׁיר לְבַד.'],
  },
  /* round E (WO-05): registry-only — hand-written specs carry their own */
  'syllable-build': {
    intro: (n) => [`${n}! הָאֲבָנִים אוֹהֲבוֹת לְהִתְחַבֵּר.`, 'הַקְשִׁיבוּ לַהֲבָרָה וּבְנוּ אוֹתָהּ!'],
    win: ['הַהֲבָרוֹת מִתְחַבְּרוֹת!'],
    encourage: ['הַקְשִׁיבוּ שׁוּב — הָאֲבָנִים מְחַכּוֹת.'],
  },
  /* stage 2: registry-only — hand-written specs carry their own */
  'number-line': {
    intro: (n) => [`${n}! שׁוּרַת הַפָּנָסִים מְחַכָּה.`, 'מָצְאוּ אֶת הַמִּסְפָּר — וְהַדְלִיקוּ אוֹתוֹ!'],
    win: ['הַכִּכָּר זוֹהֵר!'],
    encourage: ['הַפָּנָס הַנָּכוֹן מְחַכֶּה — גְּעוּ בּוֹ.'],
  },
};

/* ---------- tier mechanic variants (round C + round D) ----------
 *
 * The hostile audit's first question: "the description says 144 games,
 * how many actually play differently?" Round C answered for five
 * engines; round D answers for the remaining six — now EVERY engine
 * in the catalog changes HOW a game plays at higher tiers, not just
 * HOW MUCH:
 *
 *   memory-pairs  tier>=1  'wind'            — after every miss the wind
 *                                            swaps two face-down cards:
 *                                            re-encode positions, not just
 *                                            recall them
 *   letter-find   tier>=1  'first-sound'    — hear a WORD, pick the letter
 *                                            it starts with (phonemic
 *                                            awareness, pre-reading)
 *   match-shadow  tier>=2  'rotated-shapes' — shadows go neutral dark AND
 *                                            rotated: match by silhouette
 *                                            under rotation (color can no
 *                                            longer key the answer)
 *   sort-order    tier>=1  'descending'     — arrange big -> small: the
 *                                            planning direction inverts
 *   emotion-name  tier>=1  'situation'      — hear a situation vignette,
 *                                            infer the feeling (empathy /
 *                                            perspective taking), then the
 *                                            true face is revealed
 *   find-target   tier>=2  'dives'          — targets lose their glow
 *                                            crown and EVERY fish dives
 *                                            (fades) on its own rhythm:
 *                                            track objects through
 *                                            transient occlusion instead
 *                                            of keying on a highlight
 *   rhythm-tap    tier>=2  'inner-pulse'    — the last three beats fall
 *                                            SILENT: the drum stops, the
 *                                            child keeps the pulse alone
 *                                            (external beat -> internalized
 *                                            pulse, the real music step)
 *   breath-guide  tier>=1  'breath-cycle'   — a tap no longer lights a
 *                                            lantern: press & hold through
 *                                            a full inhale-exhale cycle
 *                                            (the gesture IS one breath)
 *   paint-fill    tier>=1  'wishes'         — the bee WISHES a color per
 *                                            petal: free painting becomes
 *                                            color-to-name comprehension
 *                                            (still no fail — a wrong
 *                                            color gently bounces)
 *   open-create   tier>=2  'mirror'         — a model half-shape glows on
 *                                            the left; the child completes
 *                                            its mirror half (symmetry,
 *                                            visual-spatial analysis)
 *   sequence-echo tier>=2  'backward'       — echo the melody BACKWARDS:
 *                                            working memory switches from
 *                                            maintenance to manipulation
 *
 * Tier 0 NEVER carries a variant: the seed specs and the e2e ground
 * stay byte-still. Deterministic and pure.
 */

export type SpecVariant =
  | 'wind'
  | 'first-sound'
  | 'rotated-shapes'
  | 'descending'
  | 'situation'
  | 'dives'
  | 'inner-pulse'
  | 'breath-cycle'
  | 'wishes'
  | 'mirror'
  | 'backward'
  /* stage 2 — the numbers wave: 'compositions' and 'neighbors' join the
     variant VOCABULARY, but the derived catalog never carries them —
     number-line is a registry-only kind (the syllable-build pattern:
     its variants are whitelisted + floored in SpecValidator, and the
     hand-written specs pin them via params.extra.variant). */
  | 'compositions'
  | 'neighbors';

const VARIANTS: Partial<Record<GameKind, { name: SpecVariant; fromTier: number }>> = {
  'memory-pairs': { name: 'wind', fromTier: 1 },
  'letter-find': { name: 'first-sound', fromTier: 1 },
  'match-shadow': { name: 'rotated-shapes', fromTier: 2 },
  'sort-order': { name: 'descending', fromTier: 1 },
  'emotion-name': { name: 'situation', fromTier: 1 },
  'find-target': { name: 'dives', fromTier: 2 },
  'rhythm-tap': { name: 'inner-pulse', fromTier: 2 },
  'breath-guide': { name: 'breath-cycle', fromTier: 1 },
  'paint-fill': { name: 'wishes', fromTier: 1 },
  'open-create': { name: 'mirror', fromTier: 2 },
  'sequence-echo': { name: 'backward', fromTier: 2 },
};

/** The mechanic variant a derived spec of this kind+tier plays, if any. */
export function variantFor(kind: GameKind, tier: number): SpecVariant | undefined {
  const v = VARIANTS[kind];
  return v && tier >= v.fromTier ? v.name : undefined;
}

/* ---------- derivation ---------- */

function kindForIndex(cat: GameCategory, i: number): GameKind {
  const kinds = KINDS_FOR_CATEGORY[cat];
  if (kinds.length === 1) return kinds[0];
  /* 16 names = 4 tiers × 4. Two-kind categories split WITHIN each tier:
     first 2 names of a tier -> kind A, last 2 -> kind B — so both
     templates exist at every difficulty (8+8 across the category). */
  const posInTier = i % 4;
  return posInTier < 2 ? kinds[0] : kinds[1];
}

function idFor(cat: GameCategory, kind: GameKind, i: number): string {
  return `${cat}-${kind}-${String(i).padStart(2, '0')}`;
}

/** Derive the full 144-spec catalog. Deterministic and pure. */
export function deriveSpecs(): { specs: GameSpec[]; names: Record<string, string> } {
  const specs: GameSpec[] = [];
  const names: Record<string, string> = {};
  for (const cat of CATEGORY_ORDER) {
    const catNames = GAMES.filter((g) => g.category === cat);
    for (let i = 0; i < catNames.length; i++) {
      const def = catNames[i];
      const kind = kindForIndex(cat, i);
      const tier = def.level; /* 0..3 straight from the seed layout */
      const recipe = NARRATIVES[kind];
      const variant = variantFor(kind, tier);
      const spec: GameSpec = {
        id: idFor(cat, kind, i),
        kind,
        zone: ZONE_FOR_CATEGORY[cat],
        category: cat,
        skills: SKILLS[kind](tier, i),
        narrative: {
          intro: recipe.intro(def.name, i),
          win: recipe.win[i % recipe.win.length],
          encourage: recipe.encourage[i % recipe.encourage.length],
        } satisfies GameNarrative,
        params: variant
          ? { ...PARAMS[kind](tier), extra: { variant } }
          : PARAMS[kind](tier),
        baseTier: tier,
        openEnded: kind === 'open-create' || kind === 'paint-fill',
      };
      specs.push(spec);
      names[spec.id] = def.name;
    }
  }
  return { specs, names };
}

/* ---------- the catalog (module constant, built once) ---------- */

const derived = deriveSpecs();

export const SPEC_CATALOG: readonly GameSpec[] = derived.specs;

/** spec id -> the child-facing Hebrew name (shelves, charts, HUD). */
export const NAME_BY_ID: Readonly<Record<string, string>> = derived.names;

/** Display name of a derived spec (undefined for seed specs). */
export function catalogName(id: string): string | undefined {
  return NAME_BY_ID[id];
}

/** Derived specs that live in a zone (the 144 only; no legacy specs). */
export function catalogForZone(zone: string): GameSpec[] {
  return SPEC_CATALOG.filter((s) => s.zone === zone);
}

/** Derived spec by id. */
export function catalogSpec(id: string): GameSpec | undefined {
  return SPEC_CATALOG.find((s) => s.id === id);
}

/** Sanity meta for debugging/telemetry: names -> kinds -> zones. */
export function catalogMeta(): { total: number; perCategory: Record<GameCategory, number> } {
  const perCategory = Object.fromEntries(
    CATEGORY_ORDER.map((c) => [c, SPEC_CATALOG.filter((s) => s.category === c).length]),
  ) as Record<GameCategory, number>;
  return { total: SPEC_CATALOG.length, perCategory };
}
