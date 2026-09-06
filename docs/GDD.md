# Lenny - Gan shel Orot - Product Design Document

Bound by docs/ETHICS.md. Read it first.

## Vision

A calm, beautiful play-space for children aged 4-7. It invites a gentle, focused mood through soft visuals, slow pacing, and guided breathing - then offers small cognitive games to enjoy.

## What this product claims (and what it does NOT)

- It IS a relaxing, enjoyable play experience.
- It is NOT a medical device, therapy, or a scientifically-proven learning tool.
- It makes NO claims about brainwave entrainment, IQ, or developmental outcomes.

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

The honest count (claims-vs-reality, round C): the 144 names derive
into 144 specs that play on **12 hand-built game engines** (11 builder
kinds + the legacy path scene). Within an engine, a spec differs by
difficulty knobs (counts, paces, rounds), narrative and skill tags —
and, since round C, **50 of the 144 change the MECHANIC itself at
higher tiers**:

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
EVERY engine changes the mechanic at higher tiers (92 of the 144
derived specs carry a variant):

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

All 144 specs are playable today: every spec resolves to one of 11 real
game kinds (12 hand-built scenes + a coming-soon guard), seeded per zone
with tier unlocks (×3 per tier). The 3D world (stage 7) is the garden's default for real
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

## Safety & Privacy

- No audio by default (silent visual experience).
- Visual pulses are low-amplitude and photosensitivity-safe.
- No tracking, no ads, no purchases, no external links. COPPA-clean.
- Encouragement messages are fully visible to the child - never hidden.
- All progress is stored locally on the device only.

## First Playable

Game #0 is Lenny Star Jump (scene 'play').
