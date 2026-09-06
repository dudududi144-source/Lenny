# Roadmap — what the audits left us (ordered by value)

> Source: the four hostile audits of 2026-09 (claims-vs-reality 9-a,
> UX 9-b, engineering 9-c, pedagogy 9-d). Fixed-in-this-wave items are
> NOT listed here — only the honest remainder, with its evidence.
> NOTE: the sections below are DATED HISTORY — counts in them record
> what was true at that wave. The current truth is the CI-verified
> metrics line in docs/GDD.md (pinned by src/__tests__/Ledger.test.ts).

## Delivered since (stage 21 — the commercial wave, 2026-09)

The owner's verdict: "צריך לשפר את כל התפריטים · הכתב יוצא מפרופורציה
כשמנצים · עיצוב בסיסי ולא מסחרי · לפזר את המשחקים במרחב מרוחק · כל
המרחב הגדול ריק מכלום · צריך להכניס המון תוכן". Four answers, all
painted on the SAME cognitive core (no contract moved):

- **The results ceremony is PROPORTIONAL** (`ResultsCeremony` v2): one
  unit `u = clamp(min(W,H)/760, 0.72, 1.45)` drives every panel metric
  and font size — the fixed-380px panel that read as a stamp on wide
  desktops (and overflowed on small phones) is gone. Commercial layer:
  lit aura, masked violet glow band, rotating ray behind the stars,
  hairline-divided stat rows that stagger in, pill buttons with drawn
  icons and an outer glow, ambient twinkles. debugState/hit contracts
  unchanged (e2e replays untouched).
- **The garden map fills the screen**: the 1140px spine grew to 1560px
  with a third column at ≥1280px; cards grew (112px, 72px icons, count
  chip, sheen sweep, icon pop on hover); the header became a glass
  command bar with gradient title and REAL stat chips (zones open,
  stars won); and a layered SVG terrain horizon — hills, tree
  silhouettes, glow flowers — anchors the bottom so the wide screen
  never reads as a void. All e2e-pinned classes preserved.
- **The world's content deserts closed**: the 400–700 silent band now
  holds TWELVE crossring clearings (one per 30° bearing, ~430–480u,
  every zone's shelf appears somewhere on the ring) and four DEEP
  outposts (~1290–1330u) answer the empty rim sectors — 62 → 78
  clearings, positions generated against the same clearance gates and
  pinned by the unit suite. The MEADOW no longer dies at r≈300: a far
  band (280–900) and a frontier band (850–1420) of grass, flowers,
  stones and shrubs blanket the whole continent on standard/rich
  devices — as their own thin-instance masters, gated by
  setAtmosphere so WEAK tier (the CI fps floor) keeps the historical
  core meadow exactly; butterflies orbit home centers along a
  golden-angle spiral out to ~755u (3→8); 26 fireflies hold stations
  across the night world (was 12 around spawn).
- **Menus earned "commercial"**: the pause menu is a real glass panel
  (was bare text on a dim) with a spring entrance and a light crown;
  the shelf panel got a gradient glass + gold crown line + richer
  cards; the HUD score chip and the dialogue bubble wear the house
  glow language. Every pinned selector/id untouched.

Gates at merge time: lint 0 warnings · typecheck clean · unit 675/675
(66 files) · build ok.

## Delivered since (stage-3 prep — the evidence wave, 2026-09)

The master plan's stage-3 opening moves that CODE and DOCS can
actually deliver (§12.6): the one documented export exception,
built like the charter demanded — and the printed partner kit.

- **3.1 DELIVERED — research mode.** "יְצוּא לְמַחְקָר" inside the
  Parent Lens dashboard (additive card, `#research-card`): ONE
  aggregates JSON file (`lenny-research-<pseudonym>.json`) holding
  counts and rungs only — per-zone finishes/quality/DDA rung/best,
  signal-kind and error-kind counts, 30-day world diary totals,
  skill and finish counters. NO name, NO raw event stream, NO
  moment-level child timestamps; a random 12-hex per-device
  pseudonym (`lenny-research-child-id`) is minted only on consent
  and DELETED the moment consent is revoked. Default OFF (button
  born disabled); export refuses without consent at the data layer,
  not just the UI; the only delivery path is a local blob the
  parent downloads herself — zero network (the gate's scans and
  EthicsContract verify both). 13 unit tests pin the keys, the
  consent lifecycle, the aggregates math and the no-name/no-events
  contract; a 2-journey e2e plays consent → download → revoke and
  the fresh-garden empty export. The exception is now DOCUMENTED
  in the charter itself (ETHICS §8).
- **3.2 DELIVERED — the kindergarten kit** (`docs/partners/`):
  a three-page teacher guide (what Lenny is, an honest 8-week ×
  3 × 15–20min run-sheet, what to do with what you see), the
  printable two-page A4 calibration form (the one CALIBRATION.md
  always promised), spoken Hebrew scripts for the two external
  EF task measures (HTKS; DCCS) with scoring and kindness rules,
  and the pilot MOU template whose §2 (data) and §3 (pre-register,
  publish-even-if-negative, claims-matrix duty) are non-negotiable.
- **3.3 HONESTLY OPEN** — the institutional pilot needs humans:
  university partners, Helsinki approval, parental consents. The
  kit above is the preparation; the pilot itself cannot be
  committed from a repo.

## Delivered since (round E — the reading wave + the guarding wave, 2026-09)

The execution plan's remaining work orders (WO-05..WO-10), after round
D closed WO-01..04. Two waves in one: a new engine for the literacy
ladder, and the mechanical guarding of truth, ethics and access.

- **WO-05 DELIVERED — the literacy ladder's second rung plays.**
  New kind `syllable-build` (registry-only, the stage-16-b pattern)
  with its own scene: HEAR a syllable, tap its letter-stones in order,
  the stones glide to a merge shelf and the syllable speaks itself.
  Ten hand-written specs joined words-valley (registry 58 -> **68**),
  tiers 0..3. The tier mechanics: `sound-swap` (t1+ — same consonant,
  the vowel flips; the ear hears the change) and `word-merge` (t3 —
  two builds assemble the first read words, אַבָּא and אִמָּא). The
  graph ladder grew `language.syllables` and `language.words` — for
  the first time the SkillGraph navigates to content built for it.
  The e2e plays all three tiers end-to-end; 19 unit tests pin the
  pure logic, the floors, and the no-duplicate-stones board rule.
- **WO-07 DELIVERED — the truth ledger.** One machine-parsed
  metrics line in docs/GDD.md (`specs=213 registry=68 derived=144
  legacy=1 kinds=16 scenes=22 variants=97`), recomputed from the code
  by `Ledger.test.ts` on every unit run; README and GARDEN quote it
  verbatim and the test pins the quoters too. Documentation drift now
  fails CI instead of waiting for the next hostile audit.
- **WO-06 DELIVERED — the ethics gate is mechanical.**
  `scripts/ethics-gate.mjs` (+ `gate:ethics`, wired into CI after
  typecheck): five scans — network APIs (the one same-origin
  versionWatch fetch whitelisted), the 25 documented storage keys,
  dark-pattern vocabulary (with the honest AdaptiveDifficulty
  'streak' allowance justified in the config), sub-334ms flicker
  (WCAG 2.3.1), and banned-claim phrases (Hebrew + English) across
  src AND docs. Two real findings were FIXED, not whitelisted: a
  dead per-category band-frequency field (words the charter bans,
  sitting in data nothing ever read) and a dev-facing string whose
  wording over-promised. `EthicsContract.test.ts` (round D) + the gate
  (round E) = the charter as code.
- **WO-08 DELIVERED — the garden walks by keyboard.** Roving-focus
  arrow navigation over the zone grid (RTL-aware, computed-column
  aware, locked gates stay in the walk so screen readers announce
  them), pinned by a zero-mouse e2e tour: hero -> garden -> zone ->
  shelf -> game -> Esc -> back, keyboard only.
- **WO-10 DELIVERED — the evidence shelf.** `zoneEvidence.ts` (pure
  data) maps all ten zones to the skills they practice, the Diamond
  (2013) executive-function mapping WHERE the research honestly
  maps, one near-transfer sentence per zone, and named sources —
  shown in a read-only Parent Lens card behind the gate and as one
  line on every shelf card (one source of truth). The unit test
  doubles as a permanent ETHICS §4 language gate for the module.

Round E remainder (honest): the numbers category (stage 2.4, +16
specs toward 219), a new far region with mission chains (stage 2.1),
and seasons (stage 2.2) — the master plan's next wave.

## Delivered since (stage 2 — the worlds wave, 2026-09)

- **2.2 DELIVERED — the seasons live.** `seasons.ts` (pure, the
  dayCycle pattern + an e2e override) dresses world AND garden in
  four full palettes through the existing dayBlend (no new tick);
  `seasonJourney.ts` lands one deterministic weekly festival with
  the always-returns promise said out loud (no FOMO — a missed
  week is never named). The festival owns its moment: offers wait,
  the greeting outranks the errand lane. e2e: per-season override
  in world + garden, festival determinism, greeting + promise +
  diary line.
- **2.1+2.3 DELIVERED — the sunrise isle and the thirteen chains.**
  Region 13 joins the far ring (east coast, lighthouse, seven new
  places, three glades); EVERY region now carries a three-step
  mission chain ending at a game glade (`zoneMissions.ts`, pure +
  pinned), offered never forced, driven from the day journey,
  reported by the diary and the parent lens. The e2e scout walks
  the isle's chain and returns home. The e2e also surfaced and
  fixed a real product bug: far pads sat slightly buried in rolling
  terrain, eating tap rays — pads now clear their own disc.
- **2.4 DELIVERED — the numbers square.** Category 10 opens as an
  eleventh garden zone at the end of the journey chain: a number-line
  engine (pure `numberLine.ts` + a Pixi scene, tiers 1-3: placing
  numbers on 1-10, compositions like 3+4 on 1-20, neighbor puzzles on
  a partly dark line) plus six NEW count-tap seeds — sixteen new seed
  names, +16 specs, one new mechanic variant (`compositions`, t2+;
  tier 0 stays variant-free). The ledger moved honestly:
  specs=229 registry=84 kinds=17 scenes=23 variants=103. DDA hooks
  wired like every sibling; no timers, no wrong-answer punishment.

The master plan's stage-2 wave (§12.5) is closed on this branch.

## Delivered since (round D — the meaning wave, 2026-09)

The owner's brief: "something serious, like who you are." The wave
took the audit remainder at its word — pedagogy first, warmth second,
hygiene third:

- **P1 #1 DELIVERED IN FULL.** The remaining six engines grew tier
  mechanics (find-target `dives` t2, rhythm-tap `inner-pulse` t2,
  breath-guide `breath-cycle` t1, paint-fill `wishes` t1, open-create
  `mirror` t2, sequence-echo `backward` t2). The honest count rose
  50 -> **92 of 144** specs that change the mechanic itself; every
  engine now owns exactly one variant, whitelisted in SpecValidator,
  tier 0 still variant-free (unit-pinned).
- **P1 #2 DELIVERED** — honestly. The e2e ledger pins `dda.rounds`
  per completed round, so mid-session struggle arms the frustration
  cooldown WITHOUT inventing rounds (`AdaptiveDifficulty.struggle()`,
  wired via GameScene noteMiss/noteHit into GlowFish, MemoryPairs,
  KiteMatch, AcornSort, FindLetter, EmotionFace — the templates whose
  misses previously fed only the hint ladder). Unit-pinned.
- **P1 #3 DELIVERED (the graph drives choice).** `GardenSkills.ts`
  models the real skill taxonomy (ladders over the skills the catalog
  actually emits), acquisition is outcome-driven (stars >= 2), and
  `recommendedSpecIn()` IS the zone's default pick — with an honest
  fallback to the natural slot (fresh gardens and e2e seeds play byte
  for byte). The shelf shows ONE 'מֻמְלָץ' chip. The literacy chain's
  syllable/word rungs remain owed (below).
- **P1 #8 DELIVERED (competence-gated unlocks).** `ZoneProg.quality`
  counts starred finishes; `isUnlocked` reads quality; legacy saves
  (no field) keep the old meaning; rings/flowers still count every
  finish — participation is recorded, competence opens gates.
- **P2 #6 DELIVERED (tier-gated warmth).** The sun light finally
  carries the hour's color and the hemisphere leans golden on
  standard+ (`warmLightFor`, unit-tested; weak stays byte for byte);
  the road's planks catch a warm emissive and the waystones glow a
  touch stronger on standard+. Zero per-frame cost, no new lights,
  the fps gates untouched.
- **P2 #7 DELIVERED (diegetic shelf).** The world's picker is a
  wooden-sign panel now — carved inner frame, parchment cards, gold
  hover — scoped under #world-shelf; every pinned id/role untouched.
- **P2 #8 PARTIALLY DELIVERED (organic classic map).** The zone cards
  grew hand-painted meadow underlays, a hand-drawn corner rhythm and
  a soil bed under the growth flowers (CSS only; DOM and ring math
  pinned as ever). Illustrated scene THUMBNAILS remain owed.
- **P4 #13 DELIVERED (ethics-contract tests).** `EthicsContract.test.ts`
  scans all of src (comments stripped): zero network APIs (one
  same-origin exception: versionWatch), no external URLs, no
  dark-pattern vocabulary, every glow pulse >= 400ms, sfx muted by
  default, music unrun until an explicit act, and the ceremony's
  visible hold >= the charter's ~2.5s floor. A charter violation can
  no longer merge quietly.
- **P4 #14 DELIVERED (copy proofread).** A full gender-agreement
  sweep moved every child-facing line to the house voice from
  GARDEN.md: plural imperatives, neutral achievement exclamations,
  no 2nd-person singular gendered forms ('זָכַרְתָּ'/'מָצָאתָ'/
  'שִׂימִי לֵב'/'אַתְּ מַצְלִיחָה' and ~60 more are gone). Pinned
  strings (zone names, greetings, missions, hero CTA) untouched.

## Delivered since (stage 12 — the great wide world, 2026-09)

The owner's verdict on stage 11: "still the same condensed world — the
path folds into itself, you don't need to walk to see all the stages;
I want scenery and a GIANT world; not a game of minutes — a game of
years." The round's ledger:

- **The unlock chain is now GEOGRAPHY** (`WorldLayout.ts` +
  `WorldRegions.ts`): three zone islands stay in the hub garden and
  seven travel to six far regions (150–270 units out) — the next stage
  of the journey waits behind its own road and gate. Curated world
  r=51 → r=300 (~×34 area), wander radius 330, walk speed 7.2.
- **Six real regions** (WorldRegions): forest / snow / river / flower /
  dunes / rocky, each with a painted terrain patch, a gate arch on its
  road, themed scenery (pines, snow-pines + snowman, reeds, flower
  bushes, cacti, boulders + cairns), a hero landmark and a friend.
- **The land rolls** (terrainHeight, unit-pinned): flat hub garden,
  smoothstep hills beyond r=148 (±4u, continuity-pinned — the fox never
  meets a cliff), and a river carved through the river valley with its
  own water ribbon. The walker's ground height follows the terrain.
- **The vista**: a nine-peak mountain ring on the horizon and drifting
  clouds — the world reads BIG from anywhere. Fog receded 0.0105 →
  0.0034 so regions ghost in from afar (wayfinding by silhouette).
- **24 landmarks / 7 friends** (WorldLandmarks/WorldFriends): 8 region
  heroes (giant tree, wood hut, ice tower, watermill with a turning
  wheel, mega flower, obelisk, oasis, stone arch) + hedgehog, penguin
  and lizard join the cast. All meshes cull by distance (SwiftShader
  keeps its 20fps floor — the perf spec pins it).
- **The journey of the day** (`worldDaily.ts`): three named places per
  local day, deterministic, one near + two true journeys, honest local
  ledger, ignorable for free — the "years, not minutes" answer.
- **Regions are discoverable**: crossing into a region celebrates with
  its line, counts in the HUD chip, shows its name plate (environmental
  print), and reports to ParentLens (regionsFound n/6).
- **The honest horizon in ParentLens**: the world card now states the
  vision — a world that grows with the child for years — next to the
  honest minutes data.

## Delivered since (critic round C — claims vs reality + accessibility, 2026-09)

The owner's verdict framed this round: "the description says 144 games,
in reality there are 10; it says a world, in reality a start of good
functions; it is not really accessible." The round's ledger:

- **The 144 count is now honest AND partly real.** Precise ledger
  everywhere (README, GDD, GARDEN, ARCHITECTURE): 173 playable specs
  (28 seed + 144 derived + 1 legacy) on 12 hand-built engines; within
  an engine a spec differs by knobs — EXCEPT the 50 specs of five
  flagship engines that now change the mechanic at tier 1+ (wind
  memory, first-sound letters, rotated neutral shadows, descending
  sorts, situation emotions). Tier 0 keeps its exact gameplay (pinned by
  unit tests); the validator whitelists variants per kind, enforces tier floors, and
  rejects a tier-0 variant. The stale "GAMES has no consumers"
  comment in src/data/games.ts (a lie since stage 6) was corrected.
- **EmotionFace for pre-readers** (9-d #10, the P1 remainder):
  every option tile now carries a mini vector face (pick by looking,
  not by decoding Hebrew), and the situation variant adds spoken
  vignettes with a wondering-turtle reveal.
- **Accessibility sweep** (P3 #12 + the owner's "not really
  accessible"): keyboard walking in the world (arrows/WASD through
  the SAME resolveWalkTarget clamps as a tap; disabled while the
  shelf is open; cleared on blur), the shelf takes focus on open and
  returns it on close (Esc closes), game results are announced to
  assistive tech via #game-live, HUD icon buttons grew 38px → 46px
  (inside the 44px minimum for small fingers), `user-scalable=no`
  removed (WCAG 1.4.4), and a reduced-motion preference skips the
  world flyover entirely.
- Round C remainder (honest): the other six engines still scale by
  knobs only; SkillGraph.frontier() still does not order the shelf;
  native-speaker copy proofread (P4 #14) still owed.

## Delivered since (critic rounds A + B, 2026-09) — for the record

- WorldApp god-module split (WorldInput + WorldOnboard), hot loops
  stop allocating (round A).
- The path lanterns exist (12, lit 1:1 by earned lights) — the journey
  is visible; gesture contract fixed (slow presses are taps); walking
  speed-clamped (no first-frame lurch); zone passes count as visits;
  arrival debounce; pause forgets stale errands (round B).
- **The map grew**: 8 discovery landmarks beyond the spiral (big tree,
  pond, mushroom circle, windmill, rainbow, firefly glade, beehive,
  turtle rock) with beacons, Hebrew name plates, and narration.
- **Discovery quests** (wayfinding / counting / patterns) turn roaming
  into measurable practice; own honest storage (`lenny-world-quests-v1`,
  `lenny-world-found-v1`), no lights inflation; visible in ParentLens.
- World celebrates gate openings; GARDEN.md honest (seasons/social
  marked as not-built; dead portal paths fixed).

## P1 — make the learning real

1. **Tiers must change the mechanic, not the count** (audit 9-d #2).
   DELIVERED IN FULL (round C: five engines; round D: the remaining
   six — see the round D section). 92 of the 144 carry a variant.
2. **Every template feeds the DDA both ways** (9-d #3). DELIVERED in
   round D as the struggle guard: consecutive misses arm the
   frustration cooldown everywhere, without inventing DDA rounds
   (the rounds ledger stays round-granular and e2e-pinned).
3. **Wire the SkillGraph into choice** (9-d #4). DELIVERED in round D
   (GardenSkills: the frontier orders the default pick and the shelf's
   recommendation). REMAINDER: the literacy chain (sound → syllable →
   word) still has only its FIRST reachable rung — first-sound
   hunting; syllable and word games do not exist yet.
4. **EmotionFace for pre-readers** (9-d #10): DELIVERED in round C
   (per-option mini faces + spoken situation vignettes with reveal).
5. **Competence-gated unlocks** (9-d #8): DELIVERED in round D — a
   zone opens on starred finishes (>= 2 stars), not any 1 finish.

## P2 — make the world warmer

6. **Visual warmth pass** (9-b #3): tier-gated warmth DELIVERED in
   round D (colored sun light + golden hemisphere + warm road emissive
   on standard+; weak untouched). REMAINDER: soft shadows on more than
   Lenny and hand-tinted island textures.
7. **Diegetic shelf** (9-b #6): DELIVERED in round D (wooden-sign
   panel under #world-shelf; the dark game-screen shelf keeps its
   flat row by design).
8. **Organic garden cards** (9-b #7): meadow underlays + soil beds
   DELIVERED in round D (CSS only). REMAINDER: illustrated scene
   thumbnails.

## Stage 11 — DELIVERED: the great journey (Croc-scale, still zero assets)

- **A body, not a dot** (`WorldFox.ts`): the child is a caramel cub who
  turns to face her path, swings her legs, flops her ears mid-jump,
  squashes on landing and blinks. Jump physics (space / thumb button),
  direct camera-relative walking (keyboard + touch joystick), tap-to-walk
  preserved — every mode obeys the same locked-rim and landmark clamps.
- **A world worth crossing** (`WorldLayout.ts`): the curated ring grew
  from r=15.5 to r=51 (~×10 area), islands 2.6r at golden-angle spiral
  distances 8.5→47.7, WANDER_RADIUS 168 beyond it.
- **The endless meadow** (`WorldMeadow.ts` + `worldCollect.ts`):
  deterministic seeded chunks (additive chunk hash — swapped coords can
  never seed one world), build-budgeted streaming (3 chunks/tick — a
  hitch on a child's tablet is a fall), golden sparkles with an honest
  capped localStorage ledger, rare bench/pondlet/standing-stone finds.
- **A road you can read** (`WorldRoad.ts`): plank boardwalks that FOLLOW
  the path (straight-chord bridges at 14–21u spans were highways — found
  in screenshots, fixed), five Hebrew signposts with step counts,
  pulsing waystones.
- **Games as places** (`WorldCottages.ts`): a zone-colored cottage on
  every island; taps walk to the island and the shelf opens on arrival.
- **Company** (`WorldFriends.ts`): bee, snail, frog, bunny — greetings,
  never gates. **16 landmarks** (8 beloved + 8 new, animated swing /
  balloon / campfire).
- **Wayfinding UI** (`WorldScreen.ts`): a screen-honest compass chip
  (fox→island projection), sparkle ledger chip, ≥64px touch controls
  that never cover the grown-up corner.
- **Continuous arrival**: walking into a zone with the joystick counts
  exactly like a tap arrival (with a 450ms settle and spawn-awareness —
  a fresh garden never opens with a shelf in its face).

## P3 — engineering hygiene

9. **Split WorldApp.ts** (767 lines — 9-c #7): extract WorldInput
   (gesture wiring) and WorldOnboard (flyover state machine).
10. **One lockfile** (9-c #4): CI builds from package-lock.json; keep
    bun.lock in sync or drop it deliberately.
11. **Deploy reuses CI's build artifact** instead of rebuilding (9-c #8).
12. **Accessibility sweep**: DELIVERED in round C — keyboard world
    walk, shelf focus/Esc, #game-live results announcements, 46px HUD
    targets, zoom unblocked, reduced-motion flyover skip. Remaining:
    a full screen-reader pass over the classic garden map (its zone
    cards are canvas-adjacent DOM but untested with SR).

## P4 — process

13. **Ethics-contract tests** (9-a #1): DELIVERED in round D —
    `EthicsContract.test.ts` runs in the unit gate (network ban, URL
    ban, dark-pattern vocabulary, pulse floor, silent defaults,
    ceremony visibility). It is a test, not a separate CI step —
    which the CI gate already runs with --max-warnings 0.
14. **Copy proofread** (9-d #9): the gender-agreement half DELIVERED
    in round D (house plural/neutral voice everywhere; ~60 forms
    swept). REMAINDER: a full native-speaker niqqud proofread.
