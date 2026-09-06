/* ============================================================
 * WorldApp — engine + scene lifecycle for the 3D garden world.
 *
 * Stage 7, commit 1. Mirrors the GameApp discipline the arena uses:
 * create → ready → (pause/resume) → clean dispose. Zero leaks when
 * the world hands off to a game and back.
 *
 * Rendering infrastructure only in this commit:
 *   - engine creation: WebGPU when truly available, WebGL2
 *     otherwise, a typed error when neither exists (the shell
 *     silently falls back to the classic garden)
 *   - child-tuned ArcRotateCamera (WorldCamera)
 *   - painted sky dome (procedural DynamicTexture — zero assets)
 *   - procedural grass ground (DynamicTexture noise — zero assets)
 *   - hemispheric + directional light, gentle glow, soft fog
 *   - fps governor: auto hardware scaling below 25fps, distress
 *     signal below 15fps sustained 5s
 *
 * Zones/islands arrive in commit 2, movement in commit 3.
 * ============================================================ */

import { Engine } from '@babylonjs/core/Engines/engine';
import { WebGPUEngine } from '@babylonjs/core/Engines/webgpuEngine';
import '@babylonjs/core/Engines/Extensions/engine.dynamicTexture';
import { Scene } from '@babylonjs/core/scene';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { VertexBuffer } from '@babylonjs/core/Buffers/buffer';
import { GlowLayer } from '@babylonjs/core/Layers/glowLayer';
import '@babylonjs/core/Layers/effectLayerSceneComponent';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { music, mulberry32 } from '../audio/MusicEngine';
import { phaseNow, type DayPhase } from '../content/dayCycle';
import { lerpSeasonDressing, seasonNow, SEASON_DRESSINGS, type Season, type SeasonDressing } from '../content/seasons';
import {
  lerpPalette,
  paletteForPhaseAndSeason,
  paintSkyCanvas,
  skyStarRng,
  warmLightFor,
  type SkyQuality,
  type WorldPalette,
} from './WorldSky';
import type { QualityTier } from './FpsGovernor';
import { buildWorldFx, type WorldFxHandle } from './WorldFx';
import { buildWorldSignposts } from './WorldSignposts';
import { buildCreatures, type CreaturesHandle } from './WorldCreatures';
import { buildLennyStar, type LennyStarHandle } from './LennyStar';
import {
  buildFox,
  yawFor,
  type FoxHandle,
} from './WorldFox';
import {
  MEADOW_CHUNK,
  buildMeadow,
  chunkFind,
  chunkOf,
  isMeadowPoint,
  type MeadowFindKind,
  type MeadowHandle,
} from './WorldMeadow';
import { buildFriends, type FriendsHandle } from './WorldFriends';
import { buildRoad, type RoadHandle } from './WorldRoad';
import { buildCottages, type CottageHandle } from './WorldCottages';
import { balloonPose, createWorldBalloon, RIDE_MS, type WorldBalloonHandle } from './WorldBalloon';
import { nearestFriend, type FriendDef } from './WorldLayout';
import type { GardenData } from '../games/core/ProgressStore';
import {
  createWorldCamera,
  CHILD_CAMERA as CHILD_CAMERA_START,
  type CameraPose,
} from './WorldCamera';
import { FpsGovernor } from './FpsGovernor';
import { buildIslands, type IslandsHandle } from './WorldIslands';
import { buildLanterns, lanternsFor, type LanternHandle } from './WorldLanterns';
import { buildLandmarks, type LandmarksHandle, type LandmarkScreenSpot } from './WorldLandmarks';
import {
  buildQuestProps,
  type QuestPropsSpec,
  type QuestPropSpot,
} from './WorldQuestProps';
import {
  clampToWanderArea,
  islandCenter,
  isInsideIsland,
  isInsideLandmark,
  kidWalkSpeed,
  LANDMARKS,
  nearestLandmark,
  nearestZone,
  slideAroundLandmark,
  TAP_STROLL_MAX,
  walkStepToward,
  type LandmarkDef,
  WORLD_ISLANDS,
  WORLD_WALK_RADIUS,
} from './WorldLayout';
import { buildRegions, regionAt, terrainHeight, type RegionDef, type RegionsHandle } from './WorldRegions';
import { buildClearings, type ClearingsHandle } from './WorldClearings';
import { buildFlora, type FloraHandle } from './WorldFlora';
import { buildFestivalDressing, type FestivalDressingHandle } from './WorldFestivalDressing';
import { ALL_STATIONS, nearestStation, stationPadTopY, STATION_NEAR_RADIUS, STATION_PAD_RADIUS, stationId, type StationBand } from './WorldStations';
import { attachWorldInput } from './WorldInput';
import { createWorldOnboard } from './WorldOnboard';
import type { ZoneId } from '../data/garden';
import type { CreatureCounts } from './WorldCreatures';

/** Thrown when the device cannot render the world at all. */
export class WorldUnsupportedError extends Error {
  constructor(reason: string) {
    super(`world-unsupported: ${reason}`);
    this.name = 'WorldUnsupportedError';
  }
}

export type WorldRendererKind = 'webgpu' | 'webgl2';

/**
 * Stage 15 phone-class detection (pure, honest): a coarse pointer + a
 * short-side cap, or an explicit mobile UA. Phones/tablets are the
 * devices where mobile-WebGPU stacks are the least proven — they get
 * the battle-tested WebGL2 path straight away (see createEngine) and
 * a memory-safe quality ceiling (tier capped at 'standard').
 */
export function isPhoneClassDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  try {
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      const coarse = window.matchMedia('(pointer: coarse)').matches;
      const shortSide = Math.min(window.screen?.width ?? 1024, window.screen?.height ?? 768);
      if (coarse && shortSide <= 820) return true;
    }
  } catch {
    /* a shy probe falls through to the UA */
  }
  return /Android|iPhone|iPad|iPod|Mobile|Silk/i.test(navigator.userAgent ?? '');
}

export interface WorldAppEvents {
  /** Sustained fps below the floor — the shell should fall back. */
  onDistress?(): void;
  /** The engine painted its very first frame (the shell's boot
   *  watchdog cancels on this — a phone that never paints is
   *  rescued by the shell instead of staring at a loading veil). */
  onFirstFrame?(): void;
  /** The presence point settled (walking finished). */
  onArrive?(zone: ZoneId | null): void;
  /** A zone was passed THROUGH mid-walk — roaming counts as a visit. */
  onZonePass?(zone: ZoneId): void;
  /** The child came close to a landmark — discovery or quest arrival. */
  onLandmarkNear?(landmark: LandmarkDef): void;
  /** A tap landed on a quest prop (flower / stone / gap). */
  onPropTap?(propName: string): void;
  /** A tap tried to enter a fog island — the shell whispers gently. */
  onLockedTap?(zone: ZoneId): void;
  /** Onboarding flyover begins/ends (the shell records the flag). */
  onPhase?(phase: WorldPhaseLite): void;
  /** A meadow sparkle was gathered (stage 11): id + total this session. */
  onSparkle?(id: string, sessionTotal: number): void;
  /** The child came close to a named friend (bubble words live in the shell). */
  onFriendNear?(friend: FriendDef): void;
  /** The child walked into a far region's patch (stage 12). */
  onRegionNear?(region: RegionDef): void;
  /** A rare restful find appeared beside the walker in the meadow. */
  onMeadowFind?(kind: Exclude<MeadowFindKind, 'none'>): void;
  /** The child stepped onto (or off) a game clearing's pad (stage 14). */
  onStationNear?(station: { zone: ZoneId; band: StationBand } | null): void;
  /** A clearing pad was tapped — the games of that band are offered.
   *  stage 2: `key` carries the pad's own stable id (stationId) so
   *  mission glades (far pads sharing a theme zone's shelf) can be
   *  told apart; zone-level consumers keep reading zone+band. */
  onStationTap?(station: { zone: ZoneId; band: StationBand; key?: string }): void;
  /** A path acorn was gathered (stage 14): id + total this session. */
  onAcorn?(id: string, sessionTotal: number): void;
}

export type WorldPhaseLite = 'onboarding' | 'exploring';

/* ---------- the day palette (commit 1: fixed pleasant day; commit 4 makes it hour-aware) ---------- */

/** Some environments expose navigator.gpu but never answer (hung adapters in
 *  headless/CI browsers). Hesitation is unavailability — the child waits for
 *  no one. Found live in an automated browser: initAsync() hung forever with
 *  zero errors, canvasless, phase stuck on 'closed'. */
const WEBGPU_INIT_TIMEOUT_MS = 4000;

function withTimeout<T>(p: Promise<T>, ms: number, reason: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new WorldUnsupportedError(reason)), ms);
  });
  return Promise.race([p, timeout]).finally(() => clearTimeout(timer));
}

async function createEngine(
  canvas: HTMLCanvasElement,
  phoneClass: boolean,
): Promise<{ engine: Engine | WebGPUEngine; kind: WorldRendererKind }> {
  /* WebGPU first — any hesitation (rejected, slow, or hung) falls through
   * to WebGL2. STAGE 15 PHONE RULE: phone-class devices skip the WebGPU
   * attempt entirely — mobile WebGPU stacks are exactly where "the garden
   * never comes up" reports come from (init that half-succeeds, a context
   * that dies before the first frame, drivers that neither reject nor
   * resolve). WebGL2 on phones is the battle-tested workhorse; desktop
   * keeps the WebGPU fast path. */
  try {
    if (!phoneClass && typeof navigator !== 'undefined' && 'gpu' in navigator) {
      const gpu = new WebGPUEngine(canvas, { antialias: true, stencil: false });
      let owned = false;
      const init = gpu.initAsync();
      /* if the abandoned init ever finishes late, release whatever it built */
      void init.then(
        () => {
          if (!owned) {
            try {
              gpu.dispose();
            } catch {
              /* half-initialized engine — nothing to salvage */
            }
          }
        },
        () => {
          /* rejected late — already clean */
        },
      );
      try {
        await withTimeout(init, WEBGPU_INIT_TIMEOUT_MS, 'webgpu-init-hesitation');
      } catch {
        try {
          gpu.dispose();
        } catch {
          /* dispose during init can be noisy — the canvas stays free for WebGL2 */
        }
        throw new WorldUnsupportedError('webgpu-init-hesitation');
      }
      owned = true;
      return { engine: gpu, kind: 'webgpu' };
    }
  } catch {
    /* fall through — WebGL2 is the workhorse */
  }
  /* stage 14 perf honesty: software GL (CI's SwiftShader, some old
     school machines) pays 4x fragment samples for MSAA it cannot
     afford — while real GPUs never notice it. One honest probe, one
     flag: software renderers drop the AA, everyone else keeps the
     crispness. The fps floor is a contract; so is the look. */
  let antialias = true;
  try {
    const probe = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
    if (probe) {
      const dbg = probe.getExtension('WEBGL_debug_renderer_info');
      const renderer = dbg ? String(probe.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
      if (/swiftshader|llvmpipe|softpipe|software/i.test(renderer)) antialias = false;
    }
  } catch {
    /* a shy probe keeps the default */
  }
  const gl = new Engine(canvas, antialias, { stencil: false, preserveDrawingBuffer: false }, false);
  if (gl.webGLVersion < 2) {
    gl.dispose();
    throw new WorldUnsupportedError('webgl2-unavailable');
  }
  return { engine: gl, kind: 'webgl2' };
}

/** Painted sky dome — the stage 15-D multi-stop gradient, sun halo,
 *  moon glow and deterministic star field, all painted by WorldSky
 *  (one source of truth; the dome itself is unchanged). Stage 16-c:
 *  the paint takes the quality tier — weak is the historical sky,
 *  standard+ earns the denser star field + moon halo. */
function buildSky(scene: Scene, palette: WorldPalette): { repaint(p: WorldPalette, quality?: SkyQuality): void; dispose(): void } {
  const size = 512;
  const tex = new DynamicTexture('sky-tex', { width: size, height: size }, scene, true);
  const ctx = tex.getContext() as CanvasRenderingContext2D;

  paintSkyCanvas(ctx, size, palette, skyStarRng(20260915));
  tex.update();

  const mat = new StandardMaterial('sky-mat', scene);
  mat.emissiveTexture = tex;
  mat.diffuseColor = Color3.Black();
  mat.specularColor = Color3.Black();
  mat.disableLighting = true;
  mat.backFaceCulling = false;

  const dome = MeshBuilder.CreateSphere('sky-dome', { diameter: 300, segments: 10 }, scene);
  dome.material = mat;
  dome.isPickable = false;
  dome.infiniteDistance = true;
  dome.applyFog = false;

  return {
    repaint(p: WorldPalette, quality: SkyQuality = 'weak'): void {
      paintSkyCanvas(ctx, size, p, skyStarRng(20260915), quality);
      tex.update();
    },
    dispose(): void {
      tex.dispose();
      mat.dispose();
      dome.dispose();
    },
  };
}

/** Procedural grass — two-tone noise, no texture files. */
function buildGround(scene: Scene, palette: WorldPalette): { retint(p: WorldPalette): void; dispose(): void } {
  const size = 256;
  const tex = new DynamicTexture('grass-tex', { width: size, height: size }, scene, true);
  const ctx = tex.getContext() as CanvasRenderingContext2D;

  const paint = (p: WorldPalette): void => {
    ctx.fillStyle = p.grassBase;
    ctx.fillRect(0, 0, size, size);
    const rng = mulberry32(20260916);
    for (let i = 0; i < 1100; i++) {
      const x = rng() * size;
      const y = rng() * size;
      const w = 1 + rng() * 3;
      const h = 2 + rng() * 5;
      ctx.fillStyle = rng() < 0.5 ? p.grassDark : p.grassLight;
      ctx.globalAlpha = 0.16 + rng() * 0.22;
      ctx.fillRect(x, y, w, h);
    }
    ctx.globalAlpha = 1;
    tex.update();
  };
  paint(palette);

  tex.wrapU = Texture.WRAP_ADDRESSMODE;
  tex.wrapV = Texture.WRAP_ADDRESSMODE;
  /* 16-a: the grass tiling rides the wider plate (same texel density:
     ~7.3 world units per tile, exactly the stage-12 look) */
  tex.uScale = 418;
  tex.vScale = 418;

  const mat = new StandardMaterial('grass-mat', scene);
  mat.diffuseTexture = tex;
  mat.specularColor = new Color3(0.02, 0.03, 0.02);

  /* stage 12: the ground IS the continent — the flat hub garden blends
     into rolling hills (terrainHeight is flat inside r<148), so the
     walker feels the land rise underfoot on the way to the regions.
     16-a: the ground follows the WIDER continent — it must carry the
     far ring (hearts ~1245) AND every tap in between: the whole
     wanderable world now stands on real, pickable ground (the old
     720u plate left the outer wilds tap-blind). Subdivision note:
     the plate is ONE always-submitted mesh, so on software GL every
     vertex is paid every frame — 72 keeps the hills reading smooth
     under fog at walking distance (42u quads) at 4x less vertex
     load than the first 16-a cut; the fps floor holds. */
  const ground = MeshBuilder.CreateGround('ground', { width: 3040, height: 3040, subdivisions: 72 }, scene);
  {
    const pos = ground.getVerticesData(VertexBuffer.PositionKind);
    if (pos) {
      for (let v = 0; v < pos.length; v += 3) {
        pos[v + 1] = terrainHeight(pos[v], pos[v + 2]);
      }
      ground.updateVerticesData(VertexBuffer.PositionKind, pos);
    }
  }
  ground.material = mat;
  ground.isPickable = true;
  ground.receiveShadows = true;

  return {
    retint(p: WorldPalette): void {
      paint(p);
    },
    dispose(): void {
      tex.dispose();
      mat.dispose();
      ground.dispose();
    },
  };
}

export interface WorldApp {
  fps(): number;
  rendererKind(): WorldRendererKind;
  /** Scene load snapshot (bridge/diagnostics): total meshes and how
   *  many the frustum actually submitted this frame. */
  perf(): { meshes: number; active: number } | null;
  /** bridge (commit 3 fills presence; islands fill zones now) */
  presencePos(): { x: number; z: number } | null;
  /** the live walk errand (null = none) — e2e/diagnostics. */
  errand(): { x: number; z: number } | null;
  /** true while the balloon vista ride is airborne. */
  riding(): boolean;
  /** The camera's ground basis — the SAME vectors the legs obey
    * (WorldInput contract: ArrowUp ⇒ +f, ArrowRight ⇒ (fz,−fx)).
    * e2e/diagnostics: the scout specs steer with this instead of
    * inferring the heading by walking (a follow-cam swing made that
    * inference lie, stranding the walk). */
  camBasis(): { fx: number; fz: number; rx: number; rz: number };
  nearZone(): string | null;
  zones(): Array<{ id: string; unlocked: boolean; bloom: number }>;
  /** The hour's phase the sky is painted with (visual only). */
  skyPhase(): DayPhase;
  /** seasons (stage 2.2): the season the world is dressed in (visual only). */
  season(): Season;
  /** The sky's current top color — the blended palette's first stop (e2e). */
  skyTint(): string;
  /** Ambient life report (bridge). */
  life(): CreatureCounts;
  /** How many path lanterns are currently lit (bridge). */
  lanterns(): number;
  /** Show/hide discovery beacons for found landmarks. */
  setFoundLandmarks(ids: ReadonlyArray<string>): void;
  /** The wayfinding quest's target beacon (or none). */
  setQuestTarget(id: string | null): void;
  /** Show/clear the quest props (flowers / pattern stones). */
  setQuestProps(spec: QuestPropsSpec | null): void;
  /** A counting flower was tapped-picked (visual fold). */
  pickQuestFlower(index: number): void;
  /** The pattern gap was filled (visual spring-in). */
  fillQuestGap(color: 'gold' | 'rose' | 'teal'): void;
  /** Canvas-fraction spots of landmarks (DOM plates + e2e). */
  landmarkScreens(): LandmarkScreenSpot[];
  /** Canvas-fraction spots of live quest props (e2e taps). */
  propScreens(): QuestPropSpot[];
  /** Project any world point to canvas fractions (bridge helper). */
  screenOf(x: number, z: number): { x: number; y: number; on: boolean };
  /** Lenny's bubble anchor on the canvas (0..1 fractions). */
  lennyScreen(): { x: number; y: number; on: boolean };
  /** 'onboarding' until the flyover finishes (or is skipped). */
  worldPhase(): WorldPhaseLite;
  /** Re-read progress (unlock fog + bloom) after a game or on open. */
  refresh(data: GardenData, grewZones?: ReadonlySet<string>): void;
  setPaused(paused: boolean): void;
  /** Keyboard walking on/off (the shell disables it while the shelf is open). */
  setKeyboardEnabled(on: boolean): void;
  /** The touch joystick speaks here (x right, z forward, -1..1). */
  setJoystickVector(x: number, z: number): void;
  /** One jump, please (the touch button; space flows through input). */
  requestJump(): void;
  /** Sparkles gathered this session (the ledger lives in the shell). */
  sparklesFound(): number;
  /** The daily journey's three targets keep their beacons (stage 12). */
  setDailyTargets(ids: ReadonlyArray<string>): void;
  /** The well's wardrobe, worn on the fox (stage 14). */
  setScarf(colorHex: string | null): void;
  dispose(): void;
}

export interface WorldAppOptions {
  /** First visit: the 6s skippable flyover (ETHICS: the child is always in control). */
  onboard?: boolean;
  /** Landmark ids already discovered (their beacons start hidden). */
  found?: ReadonlyArray<string>;
  /** Sparkle ids already collected (the meadow never respawns them). */
  sparkles?: ReadonlyArray<string>;
  /** Acorn ids already gathered (the woods never respawn them, stage 14). */
  acorns?: ReadonlyArray<string>;
  /** The scarf the fox wears from the first frame (the well's memory). */
  scarf?: string | null;
  /** seasons (stage 2.2): the festival-of-the-week place — the shell
   *  derives it (seasonJourney + its local visit note); the world only
   *  dresses the spot. */
  festival?: { place: string } | null;
}

export async function createWorldApp(
  canvas: HTMLCanvasElement,
  events: WorldAppEvents = {},
  data: GardenData = { firstSeen: 0, lights: 0, zones: {}, finished: {} },
  options: WorldAppOptions = {},
): Promise<WorldApp> {
  /* stage 15: one honest device read for the whole world — the engine
     choice (phones go WebGL2-first), the memory-safe tier ceiling, and
     the shell's boot watchdog all speak the same truth */
  const phoneClass = isPhoneClassDevice();
  const { engine, kind } = await createEngine(canvas, phoneClass);

  /* stage 15 phone hardening: a WebGL context that dies (tab hidden
     too long, GPU reset, memory squeeze) used to leave a silent black
     canvas. Now it speaks: the shell's safety net shows the classic
     garden — the same floor the fps distress uses. */
  let contextLostFired = false;
  engine.onContextLostObservable.add(() => {
    if (contextLostFired || disposed) return;
    contextLostFired = true;
    try {
      events.onDistress?.();
    } catch {
      /* the net never becomes the crash */
    }
  });

  const scene = new Scene(engine);
  scene.fogMode = Scene.FOGMODE_EXP2;
  /* stage 12: the fog receded with the world — regions ghost in from
     afar (wayfinding by silhouette), the mountains haunt the horizon */
  scene.fogDensity = 0.0034;

  /* stage 14: the pro-grade color pass — a touch more exposure and
     contrast reads as "picture", not "prototype" (StandardMaterial
     applies image processing by default; the cost is a few ALUs) */
  scene.imageProcessingConfiguration.exposure = 1.06;
  scene.imageProcessingConfiguration.contrast = 1.16;

  /* the day the child walks into (visual only — hour never touches play).
     seasons (stage 2.2): the season leans into the same palette —
     the sky/ground start in this season's air, from the first frame. */
  let phase: DayPhase = phaseNow();
  let season: Season = seasonNow();
  let palette: WorldPalette = paletteForPhaseAndSeason(phase, season);
  const sky = buildSky(scene, palette);
  const ground = buildGround(scene, palette);

  const islands: IslandsHandle = buildIslands(scene);
  islands.refresh(data);

  /* the journey made visible: earned lights light the path lanterns */
  const lanterns: LanternHandle = buildLanterns(scene);
  lanterns.setLit(lanternsFor(data.lights || 0), false);

  /* the places beyond the path + the quest props that live there */
  const landmarks: LandmarksHandle = buildLandmarks(scene);
  landmarks.setFound(new Set(options.found ?? []));
  const questProps = buildQuestProps(scene);

  const creatures: CreaturesHandle = buildCreatures(scene);
  creatures.setPhase(phase);

  const lenny: LennyStarHandle = buildLennyStar(scene);

  /* stage 11 — the great journey: a real walker, the endless
     meadow beyond the ring, the road furniture, the friends, and
     the cottages that make every game a place */
  /* stage 12 — the continent: six regions, six roads, the vista */
  const regions: RegionsHandle = buildRegions(scene);
  const fox: FoxHandle = buildFox(scene);
  fox.setScarf(options.scarf ?? null);
  const meadow: MeadowHandle = buildMeadow(scene, new Set(options.sparkles ?? []));
  const friends: FriendsHandle = buildFriends(scene);
  const road: RoadHandle = buildRoad(scene);
  const cottages: CottageHandle = buildCottages(scene);
  /* stage 14 — the games leave the island: thirty clearings + the acorn woods */
  const clearings: ClearingsHandle = buildClearings(scene);
  const unlockedZonesAtBoot = islands.zones().filter((z) => z.unlocked).map((z) => z.id);
  clearings.refresh(new Set(unlockedZonesAtBoot));
  /* the woods remember every acorn ever gathered */
  clearings.setCollectedAcorns(new Set(options.acorns ?? []));
  /* stage 14 — the continent breathes: clouds, grass, wild flowers */
  const flora: FloraHandle = buildFlora(scene);

  /* stage 15-D — the sparkle layer (pooled, thin-instanced, tier-gated).
     Built like any other module so the static-freeze pass sees its
     meshes; its masters start disabled on the boot tier (weak). */
  const fx: WorldFxHandle = buildWorldFx(scene);

  /* stage 16-c — silent wayfinding: fork/gate arrow posts + region
     totems (ALL tiers — wayfinding is not decoration; frozen static
     thin instances, 3 draw calls, distance-culled internally) */
  const signposts = buildWorldSignposts(scene);

  /* the quality tier (stage 15-D): boot 'weak' — EXACTLY today's world.
     Everything the tier unlocks is applied in applyTier (below). */
  let tier: QualityTier = 'weak';

  const hemi = new HemisphericLight('hemi', new Vector3(0.2, 1, 0.1), scene);
  const sun = new DirectionalLight('sun', new Vector3(...palette.sunDir), scene);

  /* stage 16-c — region-graded fog (standard+): while the child walks
     a region's patch the air picks up a whisper (22%) of that region's
     own hue, easing back to the hour's base fog outside. Zero per-
     frame allocations; weak returns instantly (its fog is constant). */
  const baseFog = new Color3();
  const fogTarget = new Color3();
  const fogScratch = new Color3();
  const regionFogTints = new Map<string, Color3>();
  const gradeRegionFog = (rg: RegionDef | null, dt: number): void => {
    if (tier === 'weak') return;
    let target = baseFog;
    if (rg) {
      let tint = regionFogTints.get(rg.id);
      if (!tint) {
        tint = Color3.FromHexString(rg.tint);
        regionFogTints.set(rg.id, tint);
      }
      fogTarget.r = baseFog.r + (tint.r - baseFog.r) * 0.22;
      fogTarget.g = baseFog.g + (tint.g - baseFog.g) * 0.22;
      fogTarget.b = baseFog.b + (tint.b - baseFog.b) * 0.22;
      target = fogTarget;
    }
    Color3.LerpToRef(scene.fogColor, target, Math.min(1, dt * 1.4), fogScratch);
    scene.fogColor.copyFrom(fogScratch);
  };

  /* apply the hour's light — called at boot and whenever the day turns */
  const applyPalette = (p: WorldPalette): void => {
    palette = p;
    sky.repaint(p, tier);
    ground.retint(p);
    hemi.intensity = p.hemiIntensity;
    hemi.diffuse = Color3.FromHexString(p.hemiSky);
    hemi.groundColor = Color3.FromHexString(p.hemiGround);
    sun.direction = new Vector3(...p.sunDir);
    sun.position = new Vector3(...p.sunDir).scale(-40);
    sun.intensity = p.sunIntensity;
    /* round D warmth pass: the sun light finally carries the hour's own
       color, and the hemisphere leans golden. weak keeps today's lights
       byte for byte; standard+ warms them (zero per-frame cost). */
    const warm = warmLightFor(p, tier);
    if (warm) {
      sun.diffuse = Color3.FromHexString(warm.sun);
      hemi.diffuse = Color3.FromHexString(warm.hemiSky);
      hemi.groundColor = Color3.FromHexString(warm.hemiGround);
    } else {
      sun.diffuse = Color3.FromHexString('#ffffff');
    }
    scene.fogColor = Color3.FromHexString(p.fogColor);
    scene.clearColor = Color4.FromHexString(`${p.skyHorizon}FF`);
    /* the hour's air: weak keeps the historical constant 0.0034 (the
       floor's proven look); standard+ breathes with the palette */
    scene.fogDensity = tier === 'weak' ? 0.0034 : p.fogDensity;
    /* the clouds ride the hour too (weak keeps the white sky) */
    flora.setCloudTint(tier === 'weak' ? null : p.cloudTint);
    baseFog.copyFrom(scene.fogColor);
  };
  applyPalette(palette);

  /* ---------- seasons (stage 2.2) ----------
     The living dressing (tufts, shrubs, wild flowers, meadow crowns,
     creature accents) wears the season too. WorldApp owns the easing:
     every value the handles receive is already lerped, on the SAME
     slow monotonic 9-second clock the sky turns with — nothing in the
     garden ever snaps. Boot applies the season instantly (before the
     first frame); mid-session season turns ride the dayBlend. */
  let dressingNow: SeasonDressing = SEASON_DRESSINGS[season];
  let dressingFrom: SeasonDressing = dressingNow;
  let dressingTo: SeasonDressing = dressingNow;
  flora.setSeasonTint(dressingNow);
  meadow.setSeasonTint(dressingNow);
  creatures.setSeasonTint(dressingNow);
  /* the festival of the week — one dressed place, built for this boot */
  const festivalDressing: FestivalDressingHandle = buildFestivalDressing(scene, options.festival?.place ?? null);

  /* glow is DECORATION: created only when the device proves fast, disposed
     when it stops being true (the same stewardship as the shadows — a
     slow device gets its framerate, not its halos) */
  let glow: GlowLayer | null = null;
  const makeGlow = (): void => {
    try {
      glow = new GlowLayer('world-glow', scene, { mainTextureSamples: 1, blurKernelSize: 16 });
      glow.intensity = 0.55;
      for (const m of landmarks.glowExclusions()) glow.addExcludedMesh(m);
    } catch {
      glow = null; /* decoration, never load-bearing */
    }
  };

  /* shadows: ONLY the fox + the island under her feet, low blur, and
     only when the device is genuinely fast (governor-gated — a slow
     device gets its framerate, not its decoration) */
  let shadows: ShadowGenerator | null = null;
  let shadowedIsland: string | null = null;
  const shadowProbe = window.setInterval(() => {
    if (disposed || paused) return;
    const fps = governor.fps(performance.now());
    /* glow follows the same budget as the shadows: >40 earns it,
       <30 takes it back — with hysteresis so it never flaps */
    if (glow === null && fps > 40) {
      makeGlow();
    } else if (glow !== null && fps < 30) {
      glow.dispose();
      glow = null;
    }
    if (shadows === null && fps > 40) {
      try {
        /* rich earns the bigger map (sharper fox shadow); the gate
           itself (>40 to create, <30 to dispose) is tier-independent */
        shadowMapSize = tier === 'rich' ? 1024 : 512;
        shadows = new ShadowGenerator(shadowMapSize, sun);
        shadows.useBlurExponentialShadowMap = true;
        shadows.blurKernel = 8;
        shadows.addShadowCaster(fox.bodyMesh());
        if (near) {
          const plat = islands.platformMesh(near);
          if (plat) {
            shadows.addShadowCaster(plat);
            shadowedIsland = near;
          }
        }
      } catch {
        shadows = null; /* shadows are decoration, never load-bearing */
        shadowMapSize = 0;
      }
    } else if (shadows !== null && fps < 30) {
      shadows.dispose();
      shadows = null;
      shadowedIsland = null;
      shadowMapSize = 0;
    } else if (shadows !== null && near && near !== shadowedIsland) {
      const prev = shadowedIsland ? islands.platformMesh(shadowedIsland as ZoneId) : null;
      const nextIsland = islands.platformMesh(near);
      if (nextIsland) {
        if (prev) shadows.removeShadowCaster(prev);
        shadows.addShadowCaster(nextIsland);
        shadowedIsland = near;
      }
    }
  }, 2000);

  /* ---------- first-visit flyover (WorldOnboard owns the tour) ---------- */

  /* stage 2 — the e2e scout seed (the lenny-world-hold pattern):
     `lenny-world-scout` = "x,z" moves the WALK SPAWN for the scout
     specs, whose journeys cross a continent the stroll bound must
     keep a child's random tap from crossing. A child never sets
     this; nothing after boot reads or writes it, and the world
     behaves byte-for-byte as usual from the seeded spot on. */
  const scoutSeed = (() => {
    try {
      const m = /^(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)$/.exec(
        (localStorage.getItem('lenny-world-scout') ?? '').trim(),
      );
      if (!m) return null;
      const x = Number(m[1]);
      const z = Number(m[2]);
      if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
      if (Math.hypot(x, z) > WORLD_WALK_RADIUS) return null;
      return { x, z };
    } catch {
      return null;
    }
  })();
  /* the journey starts at the first island — that is where the eye rests */
  const home = scoutSeed ?? islandCenter('light-path');
  const playPose: CameraPose = {
    alpha: CHILD_CAMERA_START.startAlpha,
    beta: CHILD_CAMERA_START.startBeta,
    radius: CHILD_CAMERA_START.startRadius,
    tx: home.x,
    tz: home.z,
  };
  /* stage 16: any touch device gets the steady-palm camera — vertical
     orbit needs a deliberate mouse; a kid's thumb never flees the sky */
  const steadyTouch = (() => {
    try {
      return typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
    } catch {
      return false;
    }
  })();
  const camera = createWorldCamera(scene, new Vector3(home.x, 0.6, home.z), { steadyTouch });
  scene.activeCamera = camera;

  /* ---------- stage 13 — the balloon vista (נוף) ----------
     A deck at the edge of the home meadow, a small balloon on it.
     A child who walks onto the deck rises over the whole continent,
     circles past the far regions, and lands where she took off.
     The ride is a VIEW: no visits, no arrivals, no ledger writes —
     and every place stays walkable as before. */
  const balloonPadSpot = (() => {
    /* the deck is a home-meadow feature: it anchors beside the CANONICAL
       home island — the same spot every child's world paints it — never
       beside a boot-seeded stroll spawn. (The e2e scout seed moves the
       WALK SPAWN only; without this anchor it dragged the balloon into
       a far isle's walk path, where a first step could lift the fox
       into the 30s vista mid-journey.) */
    const anchor = scoutSeed ? islandCenter('light-path') : home;
    const len = Math.hypot(anchor.x, anchor.z);
    if (len < 0.5) return { x: -9, z: 0 };
    /* a side-step, not a radial step: the deck sits BESIDE the home
       island, off the first camera's sight line — the child spawns
       looking at the garden, never at a wall of balloon canopy */
    const px = -anchor.z / len;
    const pz = anchor.x / len;
    return { x: anchor.x + px * 9, z: anchor.z + pz * 9 };
  })();
  const balloon: WorldBalloonHandle = createWorldBalloon(scene, balloonPadSpot.x, balloonPadSpot.z);
  let rideStart: number | null = null;
  /* the flight never chains into itself: landing disarms the deck
     until the fox steps off it and chooses the sky again */
  let rideArmed = true;
  /* the world holds its breath this long after wheels-down: no visit,
     no shelf, no ghost hello from a place the flight only flew over */
  let rideSettleUntil = 0;

  /* ---------- stage 15-D — applying a quality tier ----------
     Called only from the decision cadence (applyInterval), never per
     frame. Thresholds + hysteresis live in FpsGovernor (weak boots,
     26fps×2.5s earns standard, 52fps×4s earns rich, drops are instant
     below 40 / held below 17). What each tier means HERE:
       weak     — today's world, byte for byte: no sparkles, no birds,
                  no flicker, static fog, white clouds, 512 shadows.
       standard — the decorations breathe: fx sparkles + bursts, sky
                  birds, evening fireflies, lantern flicker, balloon
                  sway, palette fog + cloud tint. Shadows/glow stay on
                  their OWN fps gates (>40/<30), untouched.
       rich     — standard plus a 1024 shadow map and the tighter
                  resolution cap (the governor owns that lever).
     The distress fallback and the QA hold key are NEVER touched by
     any of this — they are the floor's hard safety net. */
  let shadowMapSize = 0; /* 0 = not built yet */
  const applyTier = (next: QualityTier): void => {
    if (next === tier) return;
    tier = next;
    fx.setTier(next);
    creatures.setAtmosphere(next !== 'weak');
    lanterns.setAtmosphere(next !== 'weak');
    road.setAtmosphere(next !== 'weak'); /* round D: the road glows warm */
    balloon.setSway(next !== 'weak');
    flora.setAtmosphere(next !== 'weak'); /* 16-c: the high parallax deck */
    /* the hour's air + cloud tint follow the palette on standard+ */
    applyPalette(palette);
    /* a richer shadow map is a rebuild — done lazily: drop the old
       generator and the (unchanged) fps gate recreates it within 2s */
    const wantShadowMap = next === 'rich' ? 1024 : 512;
    if (shadows !== null && shadowMapSize !== wantShadowMap) {
      shadows.dispose();
      shadows = null;
      shadowedIsland = null;
      shadowMapSize = 0;
    }
    /* a slightly prouder halo on rich (glow itself stays fps-gated) */
    if (glow !== null) glow.intensity = next === 'rich' ? 0.7 : 0.55;
  };

  const bootAt = performance.now();
  const onboard = createWorldOnboard(options.onboard === true, playPose, bootAt, {
    onDone: () => {
      try {
        events.onPhase?.('exploring');
      } catch {
        /* phase listeners never crash the garden */
      }
    },
  });
  if (onboard.active()) {
    /* flyover start: high, far, and sweeping (the camera input sleeps) */
    onboard.tick(bootAt, camera);
    camera.detachControl();
    try {
      events.onPhase?.('onboarding');
    } catch {
      /* phase listeners never crash the garden */
    }
  }

  /* ---------- the walker (stage 11: the child has a BODY) ----------
     The old hover-dot became a soft glow ring under the fox's
     feet; the fox IS the presence now, and Lenny the star hovers
     above her like a lantern that chose you. */

  const ringMat = new StandardMaterial('presence-ring-mat', scene);
  ringMat.emissiveColor = Color3.FromHexString('#ffd76a');
  ringMat.diffuseColor = Color3.Black();
  ringMat.specularColor = Color3.Black();
  ringMat.disableLighting = true;
  ringMat.alpha = 0.5;

  const presenceRing = MeshBuilder.CreateTorus('presence-ring', { diameter: 0.85, thickness: 0.05, tessellation: 22 }, scene);
  presenceRing.scaling.y = 0.32;
  presenceRing.material = ringMat;
  presenceRing.isPickable = false;

  /* destination ripple — appears while walking, fades on arrival */
  const destMat = new StandardMaterial('dest-mat', scene);
  destMat.emissiveColor = Color3.FromHexString('#fff3b0');
  destMat.diffuseColor = Color3.Black();
  destMat.specularColor = Color3.Black();
  destMat.disableLighting = true;
  destMat.alpha = 0;
  const destRing = MeshBuilder.CreateTorus('dest-ring', { diameter: 0.8, thickness: 0.05, tessellation: 22 }, scene);
  destRing.scaling.y = 0.3;
  destRing.material = destMat;
  destRing.isPickable = false;

  /* movement state */
  const presencePos = { x: home.x, z: home.z };
  let walkTarget: { x: number; z: number } | null = null;
  /* stage 20 — the legs' momentum: the eased speed (units/s) and the
     heading it glides along when the stick lets go */
  let walkVel = 0;
  const glideDir = { x: 0, z: 1 };
  let near: ZoneId | null = null;

  const NEAR_DIST = 1.35;
  /* rim standing counts as "at the place" — stage 11's places are
     bigger, and a child at the doorstep HAS arrived: 0.8 past the rim */
  const NEAR_LANDMARK_DIST = 0.8;
  let nearLandmark: string | null = null;
  let lastMusicIntensity = -1;
  const prevPresence = { x: presencePos.x, z: presencePos.z };
  const vel = { x: 0, z: 0 };
  /* stage 16 camera stability: the eye glides, never snaps — the
     look-ahead reads a SMOOTHED velocity (the raw per-frame velocity
     snaps to zero the frame a walk ends, yanking the target back),
     and the target's height chases the ground under an honest speed
     cap (a pad rim or a hill crest can lift the view, never fling
     it). The balloon ride bypasses the cap: its ascent IS the view. */
  const velS = { x: 0, z: 0 };
  const CAM_Y_MAX_SPEED = 2.4; /* world units per second, walking */

  /* the jump: a small, honest arc — up, gravity, landing squash */
  const JUMP_V = 4.3;
  const GRAVITY = 11.5;
  let jumpY = 0;
  let jumpVy = 0;
  let grounded = true;
  let landedThisFrame = false;
  let facing = 0;
  let sparklesSession = 0;
  let jumpQueued = false; /* requestJump() — the touch button's queue */
  let nearRegionId: string | null = null;
  /* stage 14: the clearing the child stands on right now (edge-triggered);
     the unlocked set is hoisted — the hot loop allocates NOTHING */
  let nearStationId: string | null = null;
  let acornsSession = 0;
  /* the unlocked set is hoisted here — the hot loop allocates NOTHING;
     refresh() (and boot, below) are the only writers */
  let unlockedZoneSet: ReadonlySet<string> = new Set<string>(unlockedZonesAtBoot);

  /** ground height under the feet: platform tops, then the land itself */
  function groundY(): number {
    for (const p of WORLD_ISLANDS) {
      if (Math.hypot(presencePos.x - p.x, presencePos.z - p.z) < p.radius - 0.12) {
        return terrainHeight(p.x, p.z) + islands.islandTopY();
      }
    }
    return terrainHeight(presencePos.x, presencePos.z);
  }

  /* ---------- fps governor (spec: soften below 25, distress below 15×5s) ---------- */
  const baseScale = 1 / Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);
  /* stage 20 (the owner): on a phone the pixels may soften only a
     LITTLE — the old phone ladder (standard 2.4, weak up to 3.6)
     painted a quarter-resolution mush ("מטושטש לגמרי"). 1.5 keeps a
     DPR-3 screen at ~2× physical pixels — clearly readable — while
     desktops keep the full ladder for their giant viewports. */
  const governor = new FpsGovernor({ baseScale, maxScale: phoneClass ? 1.5 : 3.6 });
  let currentScale = baseScale;
  engine.setHardwareScalingLevel(currentScale);

  let paused = false;
  let disposed = false;
  let distressFired = false;
  /* one gentle "you are near a friend" per approach (per friend) */
  const friendGreetedAt = new Map<string, number>();
  let lastMeadowFindAt = 0;
  /* continuous-arrival: standing in a zone's ring counts, joystick or
     not — but the child SPAWNS arrived at the home island: a fresh
     garden opens in 'exploring', never with a shelf in its face */
  let nearSince: number | null = null;
  let lastArrivedZone: ZoneId | null = (() => {
    const h = nearestZone(home.x, home.z, 0.2);
    return h ? h.zone : null;
  })();

  /* stage 14 perf honesty: the continent is mostly STATIC — frozen
     world matrices skip the per-frame matrix math for every place
     that never moves (the animated few keep theirs). On software GL
     the scene graph, not the pixels, was the floor's real enemy:
     the fps was flat while the resolution scaled 1.0 → 3.6. */
  const ANIMATED_PREFIXES = [
    'fox', 'lenny', 'presence-', 'dest-', 'balloon-', 'acorn-', 'station-',
    'quest-', 'friend', 'creature', 'sparkle', 'bird', 'butterfly',
    'fx-',
    'landmark-beacon-', 'landmark-windmill', 'landmark-swing',
    'landmark-campfire', 'landmark-balloon', 'landmark-fireflies',
    'landmark-watermill', 'rg-clouds', 'flora-cloud',
  ];
  for (const m of scene.meshes) {
    if (ANIMATED_PREFIXES.some((p) => m.name.startsWith(p))) continue;
    m.freezeWorldMatrix();
  }

  /* stage 15 phone hardening: the very first painted frame tells the
     shell's boot watchdog "this device is alive" — a world that never
     paints is rescued by the shell instead of an eternal veil */
  let firstFrameSent = false;

  engine.runRenderLoop(() => {
    if (paused || disposed) return;
    const now = performance.now();
    const dt = Math.min(0.1, engine.getDeltaTime() / 1000);
    if (!firstFrameSent) {
      firstFrameSent = true;
      try {
        events.onFirstFrame?.();
      } catch {
        /* the watchdog's business, never the garden's crash */
      }
    }

    /* ---------- movement, stage 11: direct control ----------
       Joystick or keyboard = the fox's legs (camera-relative, the
       platformer contract). A tap may order only a stroll — but
       a held direction always wins the very next frame.
       stage 20 (the owner): the legs EASE in and glide out — the old
       snap-to-full-speed read as "fast and weird, not fun". */
    const mv = onboard.active() || rideStart !== null ? null : worldInput.moveVector();
    const isLocked = (zone: ZoneId): boolean => islands.zones().some((z) => z.id === zone && !z.unlocked);

    if (mv) {
      /* camera-relative: forward = where the eye looks, right = its side */
      const cam = camera;
      let fx = cam.target.x - cam.globalPosition.x;
      let fz = cam.target.z - cam.globalPosition.z;
      const fl = Math.hypot(fx, fz) || 1;
      fx /= fl;
      fz /= fl;
      const wx = fx * mv.z + fz * mv.x;
      const wz = fz * mv.z - fx * mv.x;
      const wl = Math.hypot(wx, wz) || 1;

      walkVel = kidWalkSpeed(walkVel, true, dt);
      glideDir.x = wx / wl;
      glideDir.z = wz / wl;
      presencePos.x += glideDir.x * walkVel * dt;
      presencePos.z += glideDir.z * walkVel * dt;
      facing = yawFor(wx, wz);

      /* a direct step cancels any standing tap errand */
      walkTarget = null;
      destMat.alpha = 0;

      /* the soft walls of the world (same rules a tap obeys) */
      const clamped = clampToWanderArea(presencePos.x, presencePos.z);
      presencePos.x = clamped.x;
      presencePos.z = clamped.z;
      for (const p of WORLD_ISLANDS) {
        const d = Math.hypot(presencePos.x - p.x, presencePos.z - p.z);
        if (d < p.radius - 0.12 && isLocked(p.zone)) {
          const ang = d < 0.01 ? Math.atan2(-p.z, -p.x) : Math.atan2(presencePos.z - p.z, presencePos.x - p.x);
          presencePos.x = p.x + Math.cos(ang) * (p.radius - 0.1);
          presencePos.z = p.z + Math.sin(ang) * (p.radius - 0.1);
        }
      }
    } else if (walkVel > 0) {
      /* the glide: the stick let go but the legs are still spinning —
         a short momentum step in the last heading (never through a
         locked island: the same soft walls apply) */
      walkVel = kidWalkSpeed(walkVel, false, dt);
      if (walkVel <= 0.01) {
        walkVel = 0;
      } else {
        presencePos.x += glideDir.x * walkVel * dt;
        presencePos.z += glideDir.z * walkVel * dt;
        const clampedGlide = clampToWanderArea(presencePos.x, presencePos.z);
        presencePos.x = clampedGlide.x;
        presencePos.z = clampedGlide.z;
        for (const p of WORLD_ISLANDS) {
          const d = Math.hypot(presencePos.x - p.x, presencePos.z - p.z);
          if (d < p.radius - 0.12 && isLocked(p.zone)) {
            const ang = d < 0.01 ? Math.atan2(-p.z, -p.x) : Math.atan2(presencePos.z - p.z, presencePos.x - p.x);
            presencePos.x = p.x + Math.cos(ang) * (p.radius - 0.1);
            presencePos.z = p.z + Math.sin(ang) * (p.radius - 0.1);
            walkVel = 0; /* a wall stops the glide honestly */
          }
        }
      }
    }

    /* the tap errand (walkStepToward keeps its soft landing) */
    if (walkTarget) {
      const step = walkStepToward(presencePos, walkTarget, dt);
      presencePos.x = step.x;
      presencePos.z = step.z;
      if (Math.hypot(step.x - presencePos.x, step.z - presencePos.z) > 1e-6) {
        facing = yawFor(step.x - prevPresence.x, step.z - prevPresence.z);
      }

      destMat.alpha = Math.max(0.25, destMat.alpha - dt * 0.1);
      if (step.arrived) {
        walkTarget = null;
        destMat.alpha = 0;
        /* W9: the arrival zone is the SNAPPED spot's zone, never the
           stale pre-snap one (a rim tap could report the old zone) */
        const snapped = nearestZone(presencePos.x, presencePos.z, NEAR_DIST);
        if ((snapped ? snapped.zone : null) !== near) {
          near = snapped ? snapped.zone : null;
          islands.setNear(near);
        }
        lastArrivedZone = near;
        try {
          events.onArrive?.(near);
        } catch {
          /* arrival handlers never crash the garden */
        }
      }
    }

    /* the jump: consume a request, fly, fall, land */
    landedThisFrame = false;
    if (worldInput.consumeJump() || jumpQueued) {
      jumpQueued = false;
      if (grounded && !onboard.active() && rideStart === null) {
        grounded = false;
        jumpVy = JUMP_V;
      }
    }
    if (!grounded) {
      jumpY += jumpVy * dt;
      jumpVy -= GRAVITY * dt;
      if (jumpY <= 0) {
        jumpY = 0;
        jumpVy = 0;
        grounded = true;
        landedThisFrame = true;
      }
    }

    /* ---------- stage 13: the balloon ride ----------
       While airborne the fox rides the basket: her position IS the
       flight path, the world's walk/shelf/visit machinery sleeps,
       and the camera climbs with her. Landing returns everything. */
    let rideK: number | null = null;
    if (rideStart !== null) {
      const k = (now - rideStart) / RIDE_MS;
      if (k >= 1) {
        rideStart = null; /* wheels down — the pad receives her back */
        /* the ledger forgets the sky: nothing the flight passed over
           counts as visited; the ground greets her fresh and honest */
        near = null;
        islands.setNear(null);
        nearSince = null;
        lastArrivedZone = null;
        rideSettleUntil = now + 1800;
        /* the sky's slow frames are not the ground's record: the land
           regime starts with a fresh fps window (the same mercy a
           paused-and-resumed world gets) — the flight must never
           spend the ground's distress budget */
        governor.reset();
      } else {
        rideK = k;
      }
    }
    let rideAlt = 0;
    if (rideK !== null) {
      const bp = balloon.pad();
      const p = balloonPose(rideK, bp.x, bp.z);
      presencePos.x = p.x;
      presencePos.z = p.z;
      facing = p.facing;
      rideAlt = p.alt;
      walkVel = 0; /* the ride carries the legs — no momentum */
      walkTarget = null;
      destMat.alpha = 0;
    } else {
      /* re-armed by stepping off */
      if (!rideArmed && balloon.padDistSq(presencePos.x, presencePos.z) > 9) {
        rideArmed = true;
      }
      /* stepping onto the deck asks for the sky (re-armed by stepping off).
         During the first-visit tour the child's feet still vote: walking
         onto the deck ENDS the tour — the balloon is the destination now. */
      if (rideArmed && balloon.padDistSq(presencePos.x, presencePos.z) < 2.89) {
        if (onboard.active()) onboard.requestSkip(now, camera);
        rideStart = now;
        rideArmed = false;
        walkTarget = null;
        destMat.alpha = 0;
      }
    }
    /* the flight is a promise, not a malfunction: while airborne the
       governor softens pixels but never calls the world too heavy */
    governor.setSpectacle(rideK !== null);
    balloon.update(now, dt, rideK);

    /* the fox's legs animate at the REAL eased speed — a glide reads
       as a trot winding down, never as a frozen full sprint */
    const speed = walkVel;
    const gy = groundY();
    fox.update(now / 1000, dt, {
      pos: presencePos,
      speed,
      facing,
      groundY: gy,
      jumpY: jumpY + rideAlt,
      landed: landedThisFrame,
    });
    presenceRing.position.set(presencePos.x, gy + 0.03, presencePos.z);
    const ringPulse = 1 + Math.sin(now / 1000 * 3.1) * 0.1;
    presenceRing.scaling.x = ringPulse;
    presenceRing.scaling.z = ringPulse;
    const t = now / 1000;
    /* camera: the flyover owns it; afterwards the target follows the fox
       with a touch of look-ahead — the run reads like a journey */
    if (onboard.active()) {
      onboard.tick(now, camera);
    } else {
      const camT = camera.target;
      const vf = Math.min(1, dt * 3.2);
      velS.x += (vel.x - velS.x) * vf;
      velS.z += (vel.z - velS.z) * vf;
      const lookX = presencePos.x + velS.x * 0.22;
      const lookZ = presencePos.z + velS.z * 0.22;
      camT.x += (lookX - camT.x) * Math.min(1, dt * 2.2);
      camT.z += (lookZ - camT.z) * Math.min(1, dt * 2.2);
      const camYGoal = gy + 0.5 + rideAlt;
      const camYDelta = (camYGoal - camT.y) * Math.min(1, dt * 1.6);
      if (rideK !== null) {
        camT.y += camYDelta;
      } else {
        const maxStep = CAM_Y_MAX_SPEED * dt;
        camT.y += camYDelta > maxStep ? maxStep : camYDelta < -maxStep ? -maxStep : camYDelta;
      }
      /* airborne: the eye steps back — the continent deserves the view */
      if (rideK !== null) {
        camera.radius += (30 - camera.radius) * Math.min(1, dt * 0.9);
      }
    }

    /* near-zone: the zone the child is visiting right now */
    const nz = nearestZone(presencePos.x, presencePos.z, NEAR_DIST);
    const zoneId = nz ? nz.zone : null;
    if (zoneId !== near) {
      near = zoneId;
      islands.setNear(zoneId);
      /* W4: a zone passed THROUGH mid-walk is a visit — roaming counts */
      if (zoneId && walkTarget) {
        try {
          events.onZonePass?.(zoneId);
        } catch {
          /* pass handlers never crash the garden */
        }
      }
    }

    /* continuous arrival (stage 11): walking into a zone with the
       joystick counts exactly like a tap arrival — after a short
       settle so pass-throughs don't slide the shelf open. Flying
       over a zone is NOT a visit (stage 13: the ledger stays honest). */
    if (near && !walkTarget && !onboard.active() && rideStart === null && now > rideSettleUntil) {
      if (nearSince === null) nearSince = now;
      if (now - nearSince > 450 && near !== lastArrivedZone) {
        lastArrivedZone = near;
        try {
          events.onArrive?.(near);
        } catch {
          /* arrival handlers never crash the garden */
        }
      }
    } else {
      nearSince = null;
    }

    /* musical space: the arpeggio swells as a zone comes near */
    const wantedIntensity = nz ? 0.3 + (1 - Math.min(1, nz.dist / NEAR_DIST)) * 0.45 : 0.28;
    if (Math.abs(wantedIntensity - lastMusicIntensity) > 0.02) {
      lastMusicIntensity = wantedIntensity;
      music.setIntensity(wantedIntensity);
    }

    creatures.update(t, dt, presencePos.x, presencePos.z);
    landmarks.update(t, dt, presencePos.x, presencePos.z);
    regions.update(t, dt, presencePos.x, presencePos.z);
    questProps.update(t, now);
    friends.update(t, dt);
    road.update(t, dt, presencePos.x, presencePos.z);
    meadow.update(t, dt, presencePos.x, presencePos.z);
    clearings.update(t, dt, presencePos.x, presencePos.z);
    flora.update(t, dt);
    /* the sparkle layer: road motes + bursts + the quest halo
       (thin-instance writes only; weak tier short-circuits inside) */
    fx.update(t, dt, presencePos.x, presencePos.z);

    /* stage 14: the clearings — step onto a pad and its games lean in */
    const ns = nearestStation(
      presencePos.x,
      presencePos.z,
      STATION_NEAR_RADIUS,
      (zone) => unlockedZoneSet.has(zone),
    );
    const stationKey = ns ? `${ns.station.zone}:${ns.station.band}` : null;
    if (stationKey !== nearStationId) {
      nearStationId = stationKey;
      if (ns) {
        try {
          events.onStationNear?.({ zone: ns.station.zone, band: ns.station.band });
        } catch {
          /* a clearing hello never crashes the garden */
        }
      } else {
        try {
          events.onStationNear?.(null);
        } catch {
          /* a clearing goodbye never crashes the garden */
        }
      }
    }

    /* stage 14: the acorn woods pay the walker, like the meadow does */
    const gotAcorn = clearings.acornWithinReach(presencePos.x, presencePos.z, 0.66);
    if (gotAcorn) {
      acornsSession++;
      clearings.setCollectedAcorns(new Set([gotAcorn.id]));
      /* a little nut-colored pop where it stood (standard+ only; weak
         short-circuits inside the fx pool) */
      fx.burstAt(presencePos.x, gy + 0.55, presencePos.z, 'acorn');
      try {
        events.onAcorn?.(gotAcorn.id, acornsSession);
      } catch {
        /* an acorn never crashes the garden */
      }
    }

    /* landmark proximity — the wandering child discovers the garden */
    const nl = nearestLandmark(presencePos.x, presencePos.z, NEAR_LANDMARK_DIST);
    const landmarkId = nl ? nl.landmark.id : null;
    if (landmarkId !== nearLandmark) {
      nearLandmark = landmarkId;
      if (nl) {
        /* the discovery star-burst (standard+ only) */
        fx.burstAt(presencePos.x, gy + 0.9, presencePos.z, 'discovery');
        try {
          events.onLandmarkNear?.(nl.landmark);
        } catch {
          /* discovery handlers never crash the garden */
        }
      }
    }

    /* landmark keep-out: the child slides ALONG the rim and the errand
       survives (critic V1) — only a walk INTO the place ends there */
    const inside = isInsideLandmark(presencePos.x, presencePos.z);
    if (inside) {
      const slide = slideAroundLandmark(inside, presencePos.x, presencePos.z, walkTarget);
      presencePos.x = slide.x;
      presencePos.z = slide.z;
      if (slide.arrived && walkTarget) {
        walkTarget = null;
        destMat.alpha = 0;
      }
    }

    /* stage 12: region discovery — crossing into a far region's patch */
    const rg = regionAt(presencePos.x, presencePos.z);
    const rgId = rg ? rg.id : null;
    /* 16-c: the air carries a whisper of the region's hue (standard+) */
    gradeRegionFog(rg, dt);
    if (rgId !== nearRegionId) {
      nearRegionId = rgId;
      if (rg) {
        /* the region deserves its own welcome (standard+ only) */
        fx.burstAt(presencePos.x, gy + 1.1, presencePos.z, 'discovery');
        try {
          events.onRegionNear?.(rg);
        } catch {
          /* a discovery never crashes the garden */
        }
      }
    }

    /* friends: a gentle hello, once per approach (10s cooldown) */
    const nf = nearestFriend(presencePos.x, presencePos.z, 1.35);
    if (nf) {
      const last = friendGreetedAt.get(nf.friend.id) ?? -99999;
      if (now - last > 10_000) {
        friendGreetedAt.set(nf.friend.id, now);
        try {
          events.onFriendNear?.(nf.friend);
        } catch {
          /* a hello never crashes the garden */
        }
      }
    }

    /* the meadow pays the walker: sparkles within arm's reach */
    const got = meadow.sparkleWithinReach(presencePos.x, presencePos.z, 0.62);
    if (got) {
      sparklesSession++;
      try {
        events.onSparkle?.(got.id, sparklesSession);
      } catch {
        /* a sparkle never crashes the garden */
      }
    }
    /* rare meadow finds whisper when they are new (once per 30s) */
    if (isMeadowPoint(presencePos.x, presencePos.z) && now - lastMeadowFindAt > 30_000) {
      const c = chunkOf(presencePos.x, presencePos.z);
      const kind = chunkFind(c.cx, c.cz);
      if (kind !== 'none' && Math.hypot(presencePos.x - (c.cx + 0.5) * MEADOW_CHUNK, presencePos.z - (c.cz + 0.5) * MEADOW_CHUNK) < 2.2) {
        lastMeadowFindAt = now;
        try {
          events.onMeadowFind?.(kind);
        } catch {
          /* a whisper never crashes the garden */
        }
      }
    }

    /* Lenny rides the fox: velocity for the lean */
    vel.x = dt > 0 ? (presencePos.x - prevPresence.x) / dt : 0;
    vel.z = dt > 0 ? (presencePos.z - prevPresence.z) / dt : 0;
    prevPresence.x = presencePos.x;
    prevPresence.z = presencePos.z;
    lenny.update(t, dt, presencePos, vel, near);

    scene.render();
    governor.push(now, engine.getDeltaTime());
  });

  /* ---------- the day TURNS (stage 15-D): phase changes ease in over
     ~9s through lerpPalette — the sun cross-fades into the moon, the
     sky blends, the fog follows. A 4-year-old never sees the world
     snap dark. The blend ticks at 160ms (NOT per frame) and only
     while a transition is live, so steady-state cost is zero. */
  const DAY_BLEND_MS = 9000;
  let blendFrom: WorldPalette | null = null;
  let blendTarget: WorldPalette | null = null;
  let blendStart = 0;
  const dayInterval = window.setInterval(() => {
    if (paused || disposed) return;
    const now = phaseNow();
    const nowSeason = seasonNow();
    /* seasons (stage 2.2): a season turn starts the same gentle blend
       as a day turn — one mechanism, one slow monotonic clock */
    if ((now !== phase || nowSeason !== season) && blendFrom === null) {
      blendFrom = palette;
      blendTarget = paletteForPhaseAndSeason(now, nowSeason);
      blendStart = performance.now();
      dressingFrom = dressingNow;
      dressingTo = SEASON_DRESSINGS[nowSeason];
      phase = now;
      season = nowSeason;
      creatures.setPhase(phase); /* creature gates flip with the target */
    }
  }, 30_000);
  const dayBlend = window.setInterval(() => {
    if (paused || disposed || blendFrom === null || blendTarget === null) return;
    const k = Math.min(1, (performance.now() - blendStart) / DAY_BLEND_MS);
    applyPalette(lerpPalette(blendFrom, blendTarget, k));
    /* seasons (stage 2.2): the dressing eases on the same clock —
       k is monotonic 0→1, so no color ever flickers */
    dressingNow = lerpSeasonDressing(dressingFrom, dressingTo, k);
    flora.setSeasonTint(dressingNow);
    meadow.setSeasonTint(dressingNow);
    creatures.setSeasonTint(dressingNow);
    if (k >= 1) {
      applyPalette(blendTarget); /* land exactly on the phase palette */
      dressingNow = dressingTo;
      blendFrom = null;
      blendTarget = null;
    }
  }, 160);

  const applyInterval = window.setInterval(() => {
    if (paused || disposed) return;
    const now = performance.now();
    /* stage 15-D: the quality tier is decided on the same cadence —
       earned upward with hold times, shed downward instantly-ish
       (hysteresis in FpsGovernor keeps it from flapping).
       STAGE 15 PHONE CEILING: phone-class devices cap at 'standard' —
       the 1024px shadow rebuild of 'rich' doubles VRAM exactly where
       memory squeezes kill contexts; everything beautiful about
       standard (sky, birds, fireflies, sparkles) stays. */
    const earned = governor.evaluateTier(now);
    const t: QualityTier = phoneClass && earned === 'rich' ? 'standard' : earned;
    if (t !== tier) applyTier(t);
    const decision = governor.evaluate(now, currentScale, t);
    if (Math.abs(decision.newScale - currentScale) > 0.001) {
      currentScale = decision.newScale;
      engine.setHardwareScalingLevel(currentScale);
    }
    if (decision.distress && !distressFired) {
      distressFired = true;
      try {
        events.onDistress?.();
      } catch {
        /* the shell decides — the world never crashes over it */
      }
    }
  }, 400);

  const onResize = (): void => {
    if (!disposed) engine.resize();
  };
  window.addEventListener('resize', onResize);

  /* ---------- tap-to-move: the physical gesture contract lives in
     WorldInput; the world only reacts to its verdicts ---------- */

  const worldInput = attachWorldInput(
    canvas,
    scene,
    camera,
    (zone) => islands.zones().some((z) => z.id === zone && !z.unlocked),
    {
      onWalkTarget: (resolved) => {
        if (onboard.active() || rideStart !== null) return;
        /* stage 20 (the owner): a tap orders at most a STROLL — a
           child's random tap on the horizon must never send Lenny
           flying across the continent ("קפיצה ממקום למקום"). */
        if (Math.hypot(resolved.x - presencePos.x, resolved.z - presencePos.z) > TAP_STROLL_MAX) return;
        walkTarget = { x: resolved.x, z: resolved.z };
        /* the destination ring rides the land (platforms lift it higher) */
        const onIsland = isInsideIsland(resolved.x, resolved.z);
        const ringY = terrainHeight(resolved.x, resolved.z) + (onIsland ? islands.islandTopY() + 0.04 : 0.14);
        destRing.position.set(resolved.x, ringY, resolved.z);
        destMat.alpha = 0.75;
      },
      onPropTap: (propName) => {
        try {
          events.onPropTap?.(propName);
        } catch {
          /* a prop tap never crashes the garden */
        }
      },
      onBalloonTap: () => {
        /* one tap on any part of the balloon = one errand: the deck.
           From there the pad itself lifts the child into the ride.
           (stage 20: only from a honest distance — never a cross-world
           send from an accidental tap.) */
        if (onboard.active() || rideStart !== null) return;
        if (Math.hypot(balloonPadSpot.x - presencePos.x, balloonPadSpot.z - presencePos.z) > TAP_STROLL_MAX) return;
        walkTarget = { x: balloonPadSpot.x, z: balloonPadSpot.z };
        destRing.position.set(balloonPadSpot.x, terrainHeight(balloonPadSpot.x, balloonPadSpot.z) + 0.14, balloonPadSpot.z);
        destMat.alpha = 0.75;
      },
      onStationTap: (zone, band) => {
        /* a pad is a door, not a teleport: far away the tap SENDS the
           child there; up close it opens that band's games (stage 14).
           16-a: far pads key on their REGION (no zone collision) — the
           zone match runs first, then the region match. */
        if (onboard.active() || rideStart !== null) return;
        const zonePads = ALL_STATIONS.filter((s) => s.zone === zone && s.band === band);
        const regionPads = ALL_STATIONS.filter((s) => s.region === zone && s.band === band);
        const matches = zonePads.length > 0 ? zonePads : regionPads;
        const spot =
          matches.length <= 1
            ? matches[0]
            : matches.reduce((a, b) =>
                Math.hypot(presencePos.x - a.x, presencePos.z - a.z) <= Math.hypot(presencePos.x - b.x, presencePos.z - b.z)
                  ? a
                  : b,
              );
        if (!spot) return;
        const d = Math.hypot(presencePos.x - spot.x, presencePos.z - spot.z);
        if (d > STATION_NEAR_RADIUS * 0.95) {
          /* stage 20 (the owner): a far pad is no longer a sprint
             order — a tap walks there only when it is a stroll away;
             farther than that the child WALKS (joystick) with the
             compass and the signposts pointing the way. Random taps
             can no longer teleport-sprint the fox across the map. */
          if (d <= TAP_STROLL_MAX) {
            walkTarget = { x: spot.x, z: spot.z };
            destRing.position.set(spot.x, terrainHeight(spot.x, spot.z) + 0.14, spot.z);
            destMat.alpha = 0.75;
          }
          return;
        }
        try {
          /* far pads forward their THEME zone (the shelf borrows that
             zone's catalog; 'cloud'/'star' never reach the shell) */
          events.onStationTap?.({
            zone: spot.zone as ZoneId,
            band: band as StationBand,
            key: stationId(spot),
          });
        } catch {
          /* a clearing tap never crashes the garden */
        }
      },
      onLockedTap: (zone) => {
        try {
          events.onLockedTap?.(zone);
        } catch {
          /* a toast never crashes the garden */
        }
      },
      onSkipTap: () => onboard.requestSkip(performance.now(), camera),
      isOnboarding: () => onboard.active(),
    },
  );

  function projectToCanvas(p: Vector3): { x: number; y: number; on: boolean } {
    const w = engine.getRenderWidth();
    const hgt = engine.getRenderHeight();
    const vf = camera.viewport.toGlobal(w, hgt);
    const q = Vector3.Project(p, Matrix.Identity(), scene.getTransformMatrix(), vf);
    const on =
      q.z >= 0 && q.z <= 1 && q.x >= -80 && q.y >= -80 && q.x <= w + 80 && q.y <= hgt + 80;
    return {
      x: Math.max(0, Math.min(1, q.x / w)),
      y: Math.max(0, Math.min(1, q.y / hgt)),
      on,
    };
  }

  return {
    fps: () => governor.fps(performance.now()),
    rendererKind: () => kind,
    perf: () => {
      try {
        const active = scene.getActiveMeshes();
        const camY = camera.target.y;
        return {
          meshes: scene.meshes.length,
          active: active.length,
          camY: Math.round(camY * 100) / 100,
          camBeta: Math.round(camera.beta * 1000) / 1000,
          camRadius: Math.round(camera.radius * 100) / 100,
        };
      } catch {
        return null;
      }
    },
    presencePos: () => ({ x: presencePos.x, z: presencePos.z }),
    errand: () => (walkTarget ? { ...walkTarget } : null),
    riding: () => rideStart !== null,
    camBasis: () => {
      let fx = camera.target.x - camera.globalPosition.x;
      let fz = camera.target.z - camera.globalPosition.z;
      const fl = Math.hypot(fx, fz) || 1;
      fx /= fl;
      fz /= fl;
      return { fx, fz, rx: fz, rz: -fx };
    },
    nearZone: () => near,
    /* zones carry their layout coords now (stage 11): the compass,
       the parent lens and the e2e bridge all read one honest map */
    zones: () =>
      islands.zones().map((z) => {
        const p = WORLD_ISLANDS.find((i) => i.zone === z.id);
        return { ...z, x: p?.x ?? 0, z: p?.z ?? 0 };
      }),
    skyPhase: () => phase,
    season: () => season,
    skyTint: () => palette.skyTop,
    life: () => creatures.counts(),
    lanterns: () => lanterns.lit(),
    setFoundLandmarks: (ids) => landmarks.setFound(new Set(ids)),
    setQuestTarget: (id) => {
      landmarks.setQuestTarget(id);
      /* the fx halo rides the quest beacon on standard+ (weak keeps
         the beacon alone — exactly today's wayfinding) */
      const l = id ? LANDMARKS.find((L) => L.id === id) : null;
      if (l) {
        const onIsland = isInsideIsland(l.x, l.z);
        const y = terrainHeight(l.x, l.z) + (onIsland ? islands.islandTopY() + 0.04 : 0.14);
        fx.setQuestTarget(l.x, l.z, y);
      } else {
        fx.setQuestTarget(null);
      }
    },
    setQuestProps: (spec) => {
      if (spec) {
        /* props sit on the surface under the child — a platform top,
           never sunk into it; and flowers bloom toward the camera */
        const sy = groundY();
        if (spec.kind === 'counting') {
          const cp = camera.globalPosition;
          const fx = cp.x - presencePos.x;
          const fz = cp.z - presencePos.z;
          const fl = Math.hypot(fx, fz) || 1;
          questProps.show({ ...spec, facing: { x: fx / fl, z: fz / fl }, surfaceY: sy });
        } else {
          questProps.show({ ...spec, surfaceY: sy });
        }
      } else {
        questProps.show(null);
      }
    },
    pickQuestFlower: (index) => questProps.pickFlower(index),
    fillQuestGap: (color) => questProps.fillGap(color),
    landmarkScreens: () => landmarks.spots(projectToCanvas),
    propScreens: () => questProps.spots(projectToCanvas),
    screenOf: (x, z) => {
      /* project from the ground's TRUE top — the meadow base on the
         flat heart, the rolling terrain beyond it, and a raised pad's
         own surface where one sits. A pixel projected from UNDER the
         ground reads a different world than the eye sees (the scout's
         pad taps hit grass while aiming at the disc). */
      let y = 0.15;
      if (Math.hypot(x, z) >= 148) y = terrainHeight(x, z) + 0.15;
      for (const s of ALL_STATIONS) {
        if (Math.hypot(x - s.x, z - s.z) <= STATION_PAD_RADIUS + 0.1) {
          y = Math.max(y, stationPadTopY(s) + 0.02);
        }
      }
      return projectToCanvas(new Vector3(x, y, z));
    },
    worldPhase: () => (onboard.active() ? 'onboarding' : 'exploring'),
    lennyScreen: () => projectToCanvas(lenny.worldPos()),
    refresh: (fresh: GardenData, grewZones?: ReadonlySet<string>) => {
      islands.refresh(fresh, grewZones);
      lanterns.setLit(lanternsFor(fresh.lights || 0), true);
      unlockedZoneSet = new Set(islands.zones().filter((z) => z.unlocked).map((z) => z.id));
      clearings.refresh(unlockedZoneSet);
    },
    setPaused(value: boolean): void {
      if (disposed) return;
      if (value && !paused) {
        paused = true;
        /* W9: a paused world forgets its errand — resuming never walks
           the child somewhere they pointed at before the game */
        walkTarget = null;
        destMat.alpha = 0;
      } else if (!value && paused) {
        paused = false;
        governor.reset();
        engine.resize();
      }
    },
    setKeyboardEnabled(on: boolean): void {
      worldInput.setKeyboardEnabled(on);
    },
    setJoystickVector(x: number, z: number): void {
      worldInput.setJoystickVector(x, z);
    },
    requestJump(): void {
      if (!disposed && !paused) jumpQueued = true;
    },
    sparklesFound: () => sparklesSession,
    setDailyTargets: (ids) => landmarks.setDailyTargets(ids),
    /** The well's wardrobe, worn on the fox (stage 14). */
    setScarf: (colorHex: string | null) => fox.setScarf(colorHex),
    dispose(): void {
      if (disposed) return;
      disposed = true;
      window.clearInterval(applyInterval);
      window.clearInterval(dayInterval);
      window.clearInterval(dayBlend);
      window.clearInterval(shadowProbe);
      festivalDressing.dispose();
      shadows?.dispose();
      glow?.dispose();
      fx.dispose();
      signposts.dispose();
      window.removeEventListener('resize', onResize);
      worldInput.detach();
      balloon.dispose();
      clearings.dispose();
      flora.dispose();
      engine.stopRenderLoop();
      lenny.dispose();
      fox.dispose();
      meadow.dispose();
      regions.dispose();
      friends.dispose();
      road.dispose();
      cottages.dispose();
      creatures.dispose();
      lanterns.dispose();
      landmarks.dispose();
      questProps.dispose();
      islands.dispose();
      ground.dispose();
      sky.dispose();
      scene.dispose();
      engine.dispose();
    },
  };
}
