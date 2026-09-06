/* ============================================================
 * zoneEvidence — the honest "what does this zone practice" ledger
 * (round E, WO-10).
 *
 * ONE source of truth for WHAT each zone trains and WHERE the
 * framing comes from, consumed by BOTH the Parent Lens evidence
 * card and the shelf's small evidence line. Pure data: no imports
 * beyond the ZoneId type, no DOM, no storage, no claims.
 *
 * The honesty register (docs/ETHICS.md §4):
 *   - sentences describe what the child PRACTICES in-game
 *     ("כָּאן מִתְאַמְּנִים לְ..."), never a promised outcome.
 *   - no far transfer: nothing here may say (or hint) that the
 *     garden improves a brain, an IQ, grades, or therapy — the
 *     unit gate (ZoneEvidence.test.ts) scans every string against
 *     the banned-claims list.
 *   - ef carries only what the research tradition actually maps
 *     to executive functions; zones whose practice is spatial,
 *     literacy, emotional, creative, rhythmic or motor carry NO
 *     EF badge — an empty row is the honest row.
 * ============================================================ */

import type { ZoneId } from '../data/garden';

/** The three classic executive functions a zone may honestly claim
 *  to give practice in (Diamond 2013's core trio). */
export type ExecutiveFunction = 'inhibition' | 'working-memory' | 'flexibility';

export interface ZoneEvidence {
  zone: ZoneId;
  /** What the zone trains — short Hebrew phrases, niqqud, parent-facing. */
  skills: string[];
  /** EF practice inside the games of this zone (possibly none). */
  ef: ExecutiveFunction[];
  /** One honest sentence: what the child PRACTICES here. */
  sentence: string;
  /** The research the framing leans on — named honestly, small. */
  sources: string;
}

export const ZONE_EVIDENCE: readonly ZoneEvidence[] = [
  {
    zone: 'light-path',
    skills: ['תְּכִנּוּן תְּנוּעָה', 'רֹגַע וּנְשִׁימָה'],
    ef: [],
    sentence: 'כָּאן מִתְאַמְּנִים לְתַכְנֵן תְּנוּעָה לְאֹרֶךְ הַשְּׁבִיל וּלִנְשֹׁם נְשִׁימוֹת אֲרֻכּוֹת — שֶׁקֶט לַגּוּף וְלַלֵּב.',
    sources: 'Diamond 2013 · Flook 2015',
  },
  {
    zone: 'memory-hill',
    skills: ['זִכּוֹן עוֹבֵד', 'זִכְרוֹן וְהַתְאָמוֹת'],
    ef: ['working-memory'],
    sentence: 'כָּאן מִתְאַמְּנִים לִזְכֹּר זוּגוֹת וּלְהַחֲזִיק סֵדֶר בָּרֹאשׁ.',
    sources: 'Diamond 2013',
  },
  {
    zone: 'attention-stream',
    skills: ['קֶשֶׁב וְרִכּוּז', 'עֲצִירָה וְהַמְתָנָה'],
    ef: ['inhibition'],
    sentence: 'כָּאן מִתְאַמְּנִים לְהִתְמַקֵּד בְּדָּג אֶחָד בִּלְבַד וּלְהַשְׁאִיר אֶת הַשְּׁאָר בְּמָקוֹם — לִרְאוֹת, לְהַמְתִּין וְאָז לִנְגֹּעַ.',
    sources: 'Diamond 2013 · McClelland et al. 2014',
  },
  {
    zone: 'thinking-forest',
    skills: ['מִיּוּן וְסֵדֶר', 'גִּמְלוּת מַחְשָׁבָה'],
    ef: ['flexibility'],
    sentence: 'כָּאן מִתְאַמְּנִים לְמַיֵּן וּלְסַדֵּר לְפִי כְּלָל — וּלְהַחֲלִיף כְּלָל בְּלִי לְהִתְבַּלְבֵּל.',
    sources: 'Zelazo 2006 (DCCS)',
  },
  {
    zone: 'space-sky',
    skills: ['הַתְאָמַת צוּרוֹת', 'סִבּוּב מְרַחֲבִי'],
    ef: [],
    sentence: 'כָּאן מִתְאַמְּנִים לְהַתְאִים צוּרוֹת וּלְזַהוֹת אוֹתָן גַּם כְּשֶׁהָן מְסֻבָּבוֹת וּבְלִי צֶבַע.',
    sources: 'Newcombe 2010',
  },
  {
    zone: 'words-valley',
    skills: ['הִכֶּר אוֹתִיּוֹת', 'מוּדָעוּת פוֹנוֹלוֹגִית'],
    ef: [],
    sentence: 'כָּאן מִתְאַמְּנִים לְהַכִּיר אוֹתִיּוֹת, לְהַקְשִׁיב לַצְּלִיל הָרִאשׁוֹן וּלְחַבֵּר הֲבָרוֹת — הַמַּדְרֵגוֹת הָרִאשׁוֹנוֹת בְּסֻלָּם הַקְּרִיאָה.',
    sources: 'Ehri 2005',
  },
  {
    zone: 'feelings-garden',
    skills: ['הִכֶּר רְגָשׁוֹת', 'אַמְפַּתְיָה'],
    ef: [],
    sentence: 'כָּאן מִתְאַמְּנִים לְהַכִּיר רְגָשׁוֹת בְּשֵׁם וּלְהַבִּין מָה מַרְגִּישׁ חָבֵר אַחֵר.',
    sources: 'Denham 2006',
  },
  {
    zone: 'creativity-meadow',
    skills: ['יְצִירָה חָפְשִׁית', 'חִשִּׁיבָה מְסֻעֶפֶת'],
    ef: [],
    sentence: 'כָּאן מִתְאַמְּנִים לְיַצֵּר בְּלִי תְּשׁוּבָה אַחַת נְכוֹנָה — כָּל רֵעֲיוֹן וְכָל צֶבַע מִתְקַבְּלִים.',
    sources: 'Runco 2010',
  },
  {
    zone: 'rhythm-square',
    skills: ['קֶצֶב וְתַזְמוּן', 'הַקְשָׁבָה לַצְּלִיל'],
    ef: [],
    sentence: 'כָּאן מִתְאַמְּנִים לְהַקְשִׁיב לַקֶּצֶב וּלְהַחֲזִיק אֶת הַתַּזְמוּן שֶׁל הַגּוּף — גַּם כְּשֶׁהַתֹּף מִשְׁתַּתֵּק.',
    sources: 'Tierney & Kraus 2013',
  },
  {
    zone: 'breath-pool',
    skills: ['נְשִׁימָה מוּדְרֶכֶת', 'רְגִיעָה עֲצָמִית'],
    ef: ['inhibition'],
    sentence: 'כָּאן מִתְאַמְּנִים לִנְשֹׁם נְשִׁימָה אֲרֻכָּה וּלְהִרְגַּע בְּעַצְמִנוּ — בְּלִי מָהִירוּת וּבְלִי לַחַץ.',
    sources: 'Flook 2015',
  },
  {
    /* stage 2 — the numbers square. Honest practice wording only: the
       child PRACTICES finding numbers on a line, naming neighbors and
       joining small quantities. No outcome claims. The anchor is the
       linear number-board-game line of research (Ramani & Siegler 2008,
       Child Development) — near-transfer-adjacent numerical practice,
       which is exactly what the register here may say. */
    zone: 'numbers-square',
    skills: ['קַו הַמִּסְפָּרִים', 'שְׁכָנִים וְחִיבּוּר קָטָן'],
    ef: [],
    sentence: 'כָּאן מִתְאַמְּנִים לְמָצֹא מִסְפָּרִים עַל קַו הַמִּסְפָּרִים, לְזַהוֹת שְׁכָנִים וּלְחַבֵּר כַּמּוּיוֹת קְטַנּוֹת — בְּלִי מָהִירוּת וּבְלִי לַחַץ.',
    sources: 'Ramani & Siegler 2008',
  },
];

/** Warm Hebrew labels for the EF badges (parent-facing, niqqud). */
export const EF_LABEL: Record<ExecutiveFunction, string> = {
  inhibition: 'עִכּוּב עַצְמִי',
  'working-memory': 'זִכּוֹן עוֹבֵד',
  flexibility: 'גִּמְלוּת מַחְשָׁבָה',
};

/** The evidence entry of a zone (zones are string ids everywhere). */
export function evidenceFor(zone: string): ZoneEvidence | undefined {
  return ZONE_EVIDENCE.find((e) => e.zone === zone);
}

/** The one small shelf line — the zone's skills, one source of truth. */
export function evidenceLine(zone: string): string {
  const entry = evidenceFor(zone);
  return entry ? entry.skills.join(' · ') : '';
}
