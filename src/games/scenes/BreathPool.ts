import { Container, Graphics, Sprite } from 'pixi.js';
import { GameScene, type SceneCtx } from '../engine/GameScene';
import { softGlowTexture } from '../engine/textures';
import { COLORS } from '../engine/theme';
import { audio } from '../engine/AudioEngine';
import { music } from '../../audio/MusicEngine';

const TAP_MIN_GAP_MS = 700;
const HIT_R = 44;

/* 'breath-cycle' variant: the hold gesture IS one breath.
   A long exhale after the inhale is the calming half of the cycle. */
const INHALE_MS = 1100;
const EXHALE_MS = 1700;

interface Lantern {
  baseX: number;
  baseY: number;
  lit: boolean;
  view: Container;
  halo: Sprite;
}

/**
 * BreathPool — calm lantern lighting (breath-pool).
 * Ported 1:1 from LennyStoryScene: taps faster than 700ms are ignored
 * (breathing pace), no DDA, no signals — a gentle regulating experience.
 */
export class BreathPoolScene extends GameScene {
  private lanterns: Lantern[] = [];
  private litCount = 0;
  private total = 3;
  private lastTap = -Infinity;
  private poolG: Graphics;
  private shimmerG: Graphics;
  /* round D 'breath-cycle' variant: press & hold through a full
     inhale-exhale cycle lights the lantern — the gesture is one breath */
  private cycleMode = false;
  private holdIdx = -1;
  private holdT = 0;
  private holdExhaling = false;

  constructor(ctx: SceneCtx) {
    super(ctx);
    this.cycleMode = ctx.spec?.params.extra?.variant === 'breath-cycle';
    this.poolG = new Graphics();
    this.shimmerG = new Graphics();
    this.root.addChild(this.poolG);
    this.root.addChild(this.shimmerG);
    this.build();
  }

  protected build(): void {
    this.total = this.ctx.spec?.params.itemCount ? Math.min(this.ctx.spec.params.itemCount, 5) : 3;
    /* one full breath per lantern — three deep breaths is the practice */
    if (this.cycleMode) this.total = Math.min(this.total, 3);

    /* calm pool */
    this.poolG.ellipse(this.w / 2, this.h * 0.62, this.w * 0.4, this.h * 0.08);
    this.poolG.fill({ color: 0x1a2a5a, alpha: 0.7 });

    for (let i = 0; i < this.total; i++) {
      const baseX = this.w * ((i + 1) / (this.total + 1));
      const baseY = this.h * 0.45;

      const halo = new Sprite(softGlowTexture());
      halo.anchor.set(0.5);
      halo.tint = COLORS.glow;
      halo.blendMode = 'add';
      halo.width = 110;
      halo.height = 110;
      halo.alpha = 0.18;

      const body = new Graphics();
      body.roundRect(-14, -22, 28, 44, 12);
      body.fill({ color: 0xffd76a });
      body.roundRect(-11, -19, 22, 38, 9);
      body.fill({ color: 0xffe9a6 });
      body.roundRect(-9, 14, 18, 6, 3).fill({ color: 0xff9e5e });
      body.roundRect(-10, -28, 20, 8, 4).fill({ color: 0xb3542e });

      const view = new Container();
      view.addChild(halo, body);
      view.x = baseX;
      view.y = baseY;
      this.root.addChild(view);

      this.lanterns.push({ baseX, baseY, lit: false, view, halo });
    }

    if (this.cycleMode) {
      this.say([
        'בְּרֵכַת הַנְּשִׁימָה שְׁקֵטָה הַלַּיְלָה...',
        'לִלְחוֹץ עַל פָּנָס וְלַהֲזִיק — נְשִׁימָה נִכְנֶסֶת... וְנְשִׁימָה אֲרֻכָּה יוֹצֵאת...',
        'כְּשֶׁהָאוֹר מֵגִיעַ לַקָּצֶה — לְשַׁחְרֵר.',
      ]);
    } else {
      this.say([
        'בְּרֵכַת הַנְּשִׁימָה שְׁקֵטָה הַלַּיְלָה...',
        'בּוֹא נַדְלִיק אֶת הַפָּנָסִים בִּנְשִׁימוֹת רַכּוֹת.',
        'נִגְעוּ לְאַט בְּכָל פָּנָס.',
      ]);
    }
    this.ctx.hud.ringCounts(0, this.total);
  }

  onTap(x: number, y: number): boolean {
    if (this.isFinished()) return false;
    /* breath-cycle: a tap is not a breath — the HOLD lights the lantern.
       Taps near a lantern get one gentle hint, never a light. */
    if (this.cycleMode) {
      if (this.holdIdx >= 0) return true;
      for (const lantern of this.lanterns) {
        if (!lantern.lit && Math.hypot(x - lantern.view.x, y - lantern.view.y) < HIT_R) {
          this.say(['לְאַט... לִלְחוֹץ וְלַהֲזִיק — כְּמוֹ נְשִׁימָה.']);
          return true;
        }
      }
      return false;
    }
    /* encourage slow, calm taps: ignore taps faster than 700ms apart */
    if (this.t - this.lastTap < TAP_MIN_GAP_MS) return true;
    this.lastTap = this.t;

    for (const lantern of this.lanterns) {
      if (!lantern.lit && Math.hypot(x - lantern.view.x, y - lantern.view.y) < HIT_R) {
        this.lightLantern(lantern);
        return true;
      }
    }
    return false;
  }

  /* ---------- breath-cycle hold (round D variant) ---------- */

  override onDragStart(x: number, y: number): void {
    if (this.isFinished() || !this.cycleMode || this.holdIdx >= 0) return;
    for (let i = 0; i < this.lanterns.length; i++) {
      const lantern = this.lanterns[i];
      if (!lantern.lit && Math.hypot(x - lantern.view.x, y - lantern.view.y) < HIT_R) {
        this.holdIdx = i;
        this.holdT = 0;
        this.holdExhaling = false;
        this.say(['נְשִׁימָה נִכְנֶסֶת...']);
        return;
      }
    }
  }

  override onDragEnd(_x: number, _y: number): void {
    if (!this.cycleMode || this.holdIdx < 0) return;
    const litOk = this.holdT >= INHALE_MS + EXHALE_MS;
    const idx = this.holdIdx;
    this.holdIdx = -1;
    this.holdT = 0;
    if (litOk) {
      this.lightLantern(this.lanterns[idx]);
    } else {
      /* releasing early is information, not failure — the lantern waits */
      this.say(['כְּמַעַט! נְשִׁימָה אֲרֻכָּה בַּפַּעַם הַבָּאָה.']);
    }
  }

  /** The shared "a lantern comes alive" beat (tap path + hold path). */
  private lightLantern(lantern: Lantern): void {
    lantern.lit = true;
    this.litCount++;
    this.noteHit();
    this.ctx.hud.ringCounts(this.litCount, this.total);
    lantern.halo.alpha = 0.55;
    /* Stage 5: a lit lantern earns its real glow */
    this.glowOn(lantern.view, COLORS.glow, 2.1);
    this.sparkle(lantern.view.x, lantern.view.y);
    this.score.hit(15, { x: lantern.view.x, y: lantern.view.y });
    audio.play('chime', this.litCount % 4);
    /* Stage 6: each slow tap IS one breath — the melody layer enters
       only here, at the breath peak (night mood is pad-only otherwise) */
    music.breathPeak();
    this.ctx.hud.mission?.(`הֻדְלְקוּ ${this.litCount} מִתּוֹךְ ${this.total} פְּנָסִים`);
    this.ripple(lantern.view.x, this.h * 0.62, COLORS.sparkLight);
    if (this.litCount >= this.total) this.finale();
  }

  private finale(): void {
    this.say(['וָאו, כָּל הַכָּבוֹד!', 'הַפָּנָסִים מְאִירִים אֶת הַבְּרֵכָה.']);
    this.score.hit(30, { x: this.w / 2, y: this.h * 0.5 }, 'הַבְּרֵכָה זוֹהֶרֶת');
    audio.play('unlock');
    this.fx.sparkleRain(this.particles, this.w);
    this.finishWithCeremony({ title: 'הַבְּרֵכָה זוֹהֶרֶת', quiet: true });
  }

  update(dtMs: number): void {
    super.update(dtMs);
    if (this.tornDown) return;
    const t = this.t / 1000;

    for (const lantern of this.lanterns) {
      const bob = Math.sin(t * 1.4 + lantern.baseX) * 5;
      lantern.view.y = lantern.baseY + bob;
      if (lantern.lit) {
        lantern.halo.alpha = 0.5 + 0.12 * Math.sin(t * 2 + lantern.baseX);
      }
    }

    /* breath-cycle hold: the halo breathes with the child — grows on the
       inhale, glows steady through the LONG exhale, releases at the end */
    if (this.cycleMode && this.holdIdx >= 0) {
      const lantern = this.lanterns[this.holdIdx];
      if (lantern && !lantern.lit) {
        this.holdT += dtMs * this.fx.timeScale;
        if (!this.holdExhaling && this.holdT >= INHALE_MS) {
          this.holdExhaling = true;
          this.say(['נְשִׁימָה אֲרֻכָּה יוֹצֵאת...']);
        }
        const grow = Math.min(1, this.holdT / INHALE_MS);
        const ease1 = this.holdT < INHALE_MS
          ? grow
          : Math.max(0, 1 - (this.holdT - INHALE_MS) / (EXHALE_MS * 3));
        lantern.halo.alpha = 0.25 + 0.55 * ease1;
        lantern.halo.width = 110 + 70 * ease1;
        lantern.halo.height = 110 + 70 * ease1;
      }
    }

    /* water shimmer */
    this.shimmerG.clear();
    for (let i = 0; i < 5; i++) {
      const sx = this.w * (0.2 + i * 0.15) + Math.sin(t + i) * 6;
      this.shimmerG.moveTo(sx, this.h * 0.6);
      this.shimmerG.lineTo(sx + 20, this.h * 0.6);
      this.shimmerG.stroke({ color: 0x4dc9ff, width: 1.5, alpha: 0.25 });
    }
  }

  debugState(): Record<string, unknown> {
    return {
      kind: 'lenny-story',
      variant: this.cycleMode ? 'breath-cycle' : 'classic',
      lanterns: this.lanterns.map((l) => ({ x: Math.round(l.view.x), y: Math.round(l.view.y), lit: l.lit })),
      lit: this.litCount,
      total: this.total,
      holding: this.holdIdx,
      holdExhaling: this.holdExhaling,
      done: this.isFinished(),
    };
  }
}
