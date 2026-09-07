# Lenny - Gan shel Orot - Product Design Document

Bound by docs/ETHICS.md. Read it first.

## Vision

A calm, beautiful play-space for children aged 4-7. It invites a gentle, focused mood through soft visuals, slow pacing, and guided breathing - then offers small cognitive games to enjoy.

## What this product claims (and what it does NOT)

- It IS a relaxing, enjoyable play experience.
- It is NOT a medical device, therapy, or a scientifically-proven learning tool.
- It makes NO claims about brainwave entrainment, IQ, or developmental outcomes.

## Metrics (CI-verified)

<!-- metrics: specs=234 registry=84 derived=144 legacy=6 kinds=17 scenes=23 variants=103 -->


## Stage 2 — העונות חיות (2026-09)

**עונות (§12.5 2.2).** העולם והגן נושמים עם השנה: `seasons.ts`
(טהור, כמו dayCycle — תאריך → עונה, override `lenny-season-override`
ל-e2e) מגדיר ארבע פלטות מלאות (שמיים יום/לילה, עצים, אחו, יצורים,
ערפל, ומשתני-CSS למפת הגן). העונה משנה אור בלבד — לעולם לא אתגר
(ETHICS). המעבר נפרש על ה-dayBlend הקיים (הרמוניה איטית ומונוטונית,
באותו טיק של 160ms — רשום בהיתר ה-allowlist של שער הנצנוץ).

**פסטיבל השבוע.** `seasonJourney.ts` (טהור): שבוע-מפתח דטרמיניסטי,
מקום-פסטיבל אחד בשבוע מתוך ציוני-הדרך האמיתיים, ביקור נרשם ביומן
(שורה אחת, שבוע אחד — בלי ספירות, בלי רצף). ההבטחה נאמרת בקול:
הפסטיבל תמיד חוזר — פספוס אינו נזכר, אין ספירה לאחור, אין לחץ.
כשהילד עומד במקום הפסטיבל, הצעות-המשימה ממתינות בחוץ וברכת
הפסטיבל היא הקול היחיד (הקול שיכול לקטוע שורת משלוח).

e2e: override לכל עונה מאמת את צבע-השמיים המדויק בעולם ואת משתני
ה-CSS בגן; תאריך קבוע מאמת את מקום הפסטיבל; ההגעה מאמתת את
הברכה, את ההבטחה, ואת שורת היומן.
## Stage 2 — אי הזריחה ומשימות-האזורים (2026-09)

**אי הזריחה (אזור 13, §12.5 2.1).** היבשת גדלה באזור רחוק שלושה-עשר
בחוף המזרחי: מגדלור, חוף ורוד, שער שמש, בריכת בוקר, אחו זהב, צדפות
ואלמונים — פלטת זהרורית-זריחה בלבד (זהב/ורוד/אלמוג; פין יחידה: אדום
מעל ירוק מעל כחול, אין אינדיגו). השער על דרך אמיתית, שבע נקודות
ציון חדשות בפנקס המקומות (129 → 136), שלוש קרחות משחק נטועות באי.

**משימות-האזורים (§12.5 2.3).** לכל שלושה-עשר האזורים שרשרת
נרטיבית של שלושה צעדים — ביקור, הדלקה, וקרחת משחק בסוף (`zoneMissions.ts`,
מודול טהור עם פיני-שלמות: כל צעד מחובר למקום אמיתי באזור שלו, וכל
קרחת נפתרת בטווח הליכה). השרשראות מוצעות — לעולם לא כפויות: צעד
שהושלם נשאר, אין טיימרים, אין נזיפה, התעלמות חופשית. המנוע היומי
מצביע (בדטרמיניזם) על השרשרת של היום, היומן סופר צעדים, ועדשת
ההורים מדווחת בשפת-תרגול בלבד. e2e: הסייר מגיע לאי, משלים את
השרשרת, וחוזר הביתה ברגל.

**תיקון מוצר ש-e2e חשף.** פדים של קרחות רחוקות על שטח מגולגל
נבלעו בשיפוע (העיגול שקוע בצד הרחוק — ההקשה נקראה דשא). הפד
מורם כעת מעל הנקודה הגבוהה ביותר של העיגול עצמו, בכל מקום.


One line, machine-parsed by `src/__tests__/Ledger.test.ts`: every
number above is RECOMPUTED from the code on every unit run
(GAME_REGISTRY, SPEC_CATALOG, LEGACY_SPECS, the kind union in
SpecValidator.KIND_LIST, SCENE_REGISTRY, and the specs carrying a
mechanic variant) and compared to this line. A drift fails CI.

- `specs` — every live spec a child can play today:
  registry + derived + legacy (84 + 144 + 1).
- `kinds` — the hand-built GameKind union (11 catalog templates +
  5 registry-only kinds from the stage-16 games flood and round E's
  literacy ladder + stage 2's number-line).
- `scenes` — real scene modules in the scene registry, minus the
  coming-soon guard.
- `variants` — specs whose `params.extra.variant` is set: 92 of the
  144 derived + 11 hand-written (5 syllable-build + 6 number-line).
  Tier-0 never carries one (the e2e ground stays byte-still; pinned
  in the Ledger test).

README.md and docs/GARDEN.md quote these numbers; this line is the
source.

## The 144-Game Matrix — and what "144" honestly means

9 categories x 16 games (4 levels x 4 games each).

| Category | Skill it playfully exercises |
|----------|------------------------------|
| memory | matching, recall, sequences |
| attention | spotting, focus, tracking |
| logic | patterns, cause and effect |
| spatial | shapes, rotation, maps |
| language | letters, sounds, words |
| emotion | naming and recognizing feelings |
| creativity | drawing, imagining, making |
| rhythm | timing, movement, music |
| breath | slow breathing, calming |

The honest count (claims-vs-reality; the CI-verified metrics block
above is the ledger now): the 144 names derive into 144 specs that
ride the hand-built game kinds — 17 of them today (the 11 catalog
templates + 5 that arrived with the stage-16 games flood and round
E's literacy ladder + stage 2's number-line). Within a kind, a spec differs by difficulty
knobs (counts, paces, rounds), narrative and skill tags — and, since
round C, the MECHANIC itself changes at higher tiers (five engines
joined in round C):

- memory, tier 1+: `wind` — after a miss the wind swaps two face-down
  cards; the child re-encodes positions, not just recalls them
- language, tier 1+: `first-sound` — hear a word, pick the letter it
  starts with (the phonemic step the literacy chain was missing)
- spatial, tier 2+: `rotated-shapes` — shadows lose their color and
  gain rotations; matching is by silhouette under rotation
- logic, tier 1+: `descending` — arrange big -> small; the planning
  direction inverts
- emotion, tier 1+: `situation` — hear a vignette, infer the feeling,
  then the true face is revealed (empathy practice, not face reading)

Round D completed the ledger — the remaining six engines joined, so
EVERY catalog kind changes the mechanic at higher tiers (92 of the
144 derived specs carry a variant; the hand-written specs add eleven
more — 5 syllable + 6 numbers — 103 of the 234 live specs in all; stage 22 added six variant-free legacy specs in light-path):

- attention, tier 2+: `dives` — targets lose their glow crown and
  every fish dives on its own rhythm; the child tracks objects
  through transient occlusion instead of keying on a highlight
- rhythm, tier 2+: `inner-pulse` — the last three beats fall silent;
  the drum stops and the child keeps the pulse alone (external beat
  -> internalized pulse)
- breath, tier 1+: `breath-cycle` — a tap no longer lights a lantern;
  press & hold through a full inhale-then-LONG-exhale cycle, the
  gesture itself is one calming breath (the lantern waits; releasing
  early only invites the next try)
- creativity, tier 1+: `wishes` — the bee wishes a color per petal;
  free painting becomes color-to-name comprehension (still no fail:
  a wrong color gently bounces and names the wish)
- creativity (open canvas), tier 2+: `mirror` — a model half-shape
  glows on the left; every stroke grows its mirrored ghost; the
  child completes the symmetry
- logic (working memory), tier 2+: `backward` — echo the melody
  BACKWARDS; maintenance becomes manipulation (the backward-span rung)

Tier 0 never carries a variant: the seed specs and e2e ground keep
their exact gameplay params and logic (unit-pinned).

Levels: seed, sprout, tree, blossom (roughly ages 3-7).

## Honesty about progress

All 213 live specs are playable today: every spec resolves to one of
16 real game kinds (22 hand-built scenes + a coming-soon guard),
seeded per zone with tier unlocks (×3 per tier). The 3D world (stage 7) is the garden's default for real
visitors; the classic 2D map remains a complete fallback — one chip
away, and the automatic fallback whenever the world cannot run.

The parent's lens (ParentLens) reads the same device-local data: game
finishes, learning signals, and — since stage 8 — an honest local diary
of the world (minutes, visits, island arrivals, shelf picks). No
identifiers, a 30-day rolling window, and it never leaves the device.

## How choice works (round D)

- **Competence opens gates.** A zone unlocks on STARRED finishes
  (ceremony stars >= 2) of its prerequisite — participation lights the
  rings and grows the flowers, but only earned finishes move the
  journey. Legacy saves (before the gate) keep their old meaning.
- **The frontier picks the default.** The SkillGraph now models the
  real skill taxonomy (GardenSkills ladders); a starred session marks
  skills acquired; the default game of every zone is the earliest open
  spec whose skills sit on the child's frontier — the next reachable
  skill, never one the child is not ready for. With nothing to steer
  (fresh garden, all mastered), the natural progression plays, byte
  for byte.
- **The shelf recommends, never gates.** One open card per shelf may
  carry the gentle 'מֻמְלָץ' chip — the frontier made visible.
- **The DDA hears struggle both ways.** Three consecutive misses arm
  the frustration cooldown WITHOUT inventing a DDA round — rounds stay
  round-granular (the e2e ledger pins them), and the next round comes
  eased, in every template that can miss.

## The literacy ladder (round E)
The language chain — letter -> sound -> syllable -> word — now has
two playable rungs. `letter-find`'s first-sound variant (round C)
heard a word and picked its initial letter. Round E added the
`syllable-build` engine: the child hears a syllable, taps its
letter-stones IN ORDER (consonant, then the vowel stone — a bare א
carrying its niqqud, which is already a syllable), and the stones
glide to a merge shelf and speak. Tier 1+ swaps the vowel under the
same consonant (בָּ -> בִּ, the ear's game); tier 3 builds TWO
syllables and merges them into the first read words (אַבָּא, אִמָּא).
The SkillGraph ladder gained `language.syllables` and
`language.words`, so a starred session on a syllable game steers the
next choice along the chain. Honest scope: this is phonological
practice — near transfer only, no reading-outcomes claims.

## Safety & Privacy

- No audio by default (silent visual experience).
- Visual pulses are low-amplitude and photosensitivity-safe.
- No tracking, no ads, no purchases, no external links. COPPA-clean.
- Encouragement messages are fully visible to the child - never hidden.
- All progress is stored locally on the device only.

## First Playable

Game #0 is Lenny Star Jump (scene 'play').
