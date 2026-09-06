import { Container, Graphics, Sprite, Text } from 'pixi.js';
import { GameScene, type SceneCtx } from '../engine/GameScene';
import { ease } from '../engine/AnimationSystem';
import { softGlowTexture } from '../engine/textures';
import { bursts } from '../engine/ParticleSystem';
import { COLORS } from '../engine/theme';
import { audio } from '../engine/AudioEngine';
import {
  defaultVariantFor,
  isHit,
  lineMaxFor,
  numeralWord,
  roundFor,
  type NumberLineRound,
  type NumberLineVariant,
} from '../logic/numberLine';
import { speak } from './speak';

/* ============================================================
 * NumberLine — "קַו הַמִּסְפָּרִים" (stage 2, the numbers wave).
 *
 * The numbers square's own scene: a winding line of lantern posts,
 * 1..N. The child finds where the asked number lives and taps its
 * post — the lantern lights, the number word sings itself, and the
 * round is done. Higher tiers grow the LOOK, never the pressure:
 *
 *   tier 0-1  'classic'      1..10 (tier 1 hides a small label window)
 *   tier 2    'compositions' 1..20 — the answer is the SUM's post
 *   tier 3    'neighbors'    1..20, partly dark — the answer's house
 *                            is dark and unlabeled between two neighbors
 *
 * A miss NEVER punishes: the tapped post wiggles gently and the
 * TARGET's lantern begins to breathe — information, not punishment
 * (the noteMiss/noteHit DDA hooks stay wired, like every sibling).
 * No timers, no fail state, audio default-off, hint ladder only.
 * ============================================================ */

const POLE = 0x8a5f2e;
const POST_EDGE = 0xc98a4e;
const LANTERN_OFF = 0x4a3b26;
const LANTERN_LIT = 0xffd76a;
const LABEL_CREAM = 0xfff3d9;
const CUE_TINT = 0xffd76a;

interface PostView {
  n: number;
  root: Container;
  glass: Graphics;
  label: Text;
  glow: Sprite;
  lit: boolean;
  x: number;
  y: number;
  /** the asked-for post: its lantern breathes as the gentle hint */
  isTarget: boolean;
}

export class NumberLineScene extends GameScene {
  private board = new Container();
  private posts: PostView[] = [];
  private roundData: NumberLineRound | null = null;
  private round = 1;
  private totalRounds = 3;
  private done = false;
  /* the round transition is a STATE, not a countdown (SyllableBuild rule) */
  private transitioning = true;
  private missesThisRound = 0;
  private hintLevel: 'none' | 'gentle' | 'clear' | 'show' = 'none';
  private cueText: Text | null = null;

  constructor(ctx: SceneCtx) {
    super(ctx);
    this.particleTheme = 'light';
    this.root.addChild(this.board);
    this.build();
  }

  private build(): void {
    this.totalRounds = this.ctx.spec?.params.rounds ?? 3;
    this.ctx.hud.ringCounts(0, this.totalRounds);
    this.ctx.hud.mission?.('מָצְאוּ אֶת הַמִּסְפָּר — וְהַדְלִיקוּ אֶת הַפָּנָס!');
    this.say(
      this.ctx.spec?.narrative.intro.length
        ? this.ctx.spec.narrative.intro
        : ['עַל הַכִּכָּר מַתְנַנֶּקֶת שׁוּרַת פָּנָסִים.', 'מָצְאוּ אֶת הַמִּסְפָּר — וְהַדְלִיקוּ אוֹתוֹ!'],
    );
    this.anim.after(1200, () => this.dealRound());
  }

  private variantOf(): NumberLineVariant {
    const v = this.ctx.spec?.params.extra?.variant;
    if (v === 'classic' || v === 'compositions' || v === 'neighbors') return v;
    return defaultVariantFor(this.dda.tier());
  }

  private dealRound(): void {
    if (this.done || this.tornDown) return;
    this.transitioning = false;
    for (const p of this.posts) if (!p.root.destroyed) p.root.destroy({ children: true });
    this.posts = [];
    if (this.cueText && !this.cueText.destroyed) this.cueText.destroy();
    this.cueText = null;
    this.missesThisRound = 0;
    this.hintLevel = 'none';

    /* deterministic in (tier, round, variant): the same line everywhere */
    this.roundData = roundFor(this.dda.tier(), 700 + this.round * 41, this.variantOf());
    const data = this.roundData;

    /* the line itself — every post 1..max at its pure-layout spot */
    for (const spot of data.posts) {
      this.buildPost(spot.n, spot.x, spot.y, data);
    }

    /* the cue: the question the lanterns answer */
    this.cueText = this.label(data.cue, data.max === 20 ? 44 : 52, LABEL_CREAM, '800');
    this.cueText.x = this.w / 2;
    this.cueText.y = this.h * 0.16;
    this.cueText.alpha = 0;
    this.cueText.scale.set(0.7);
    this.board.addChild(this.cueText);
    this.anim.to(this.cueText, { alpha: 1, scale: 1 }, { durationMs: 420, ease: ease.outBack });
    this.ctx.hud.mission?.(
      data.variant === 'compositions'
        ? 'הַכַּמּוּת מִתְחַבֶּרֶת — מָצְאוּ אֶת מָקוֹמָהּ!'
        : data.variant === 'neighbors'
          ? 'הַבַּיִת הַחָשׁוּךְ מְחַכֶּה לְמִסְפָּרוֹ'
          : 'מָצְאוּ אֶת הַמִּסְפָּר — וְהַדְלִיקוּ אֶת הַפָּנָס!',
    );

    /* the question sings itself (guarded, best-effort) */
    this.anim.after(400, () => speak(data.spoken));
    this.say([data.cue]);
  }

  private buildPost(n: number, fx: number, fy: number, data: NumberLineRound): void {
    const x = fx * this.w;
    const y = fy * this.h;
    const isTarget = n === data.answer;
    const dark = data.dark.includes(n);
    const hidden = data.hidden.includes(n);

    const root = new Container();
    root.x = x;
    root.y = y;

    /* the pole */
    const pole = new Graphics();
    pole.roundRect(-2.6, 6, 5.2, 34, 2.6).fill({ color: POLE });
    pole.roundRect(-2.6, 6, 5.2, 34, 2.6).stroke({ color: POST_EDGE, width: 1 });
    root.addChild(pole);

    /* the lantern glass — plump and grabable (≈56px hit through the pole) */
    const glass = new Graphics();
    const r = isTarget ? 21 : 18;
    glass.circle(0, -8, r).fill({ color: dark ? 0x2e2517 : LANTERN_OFF });
    glass.circle(0, -8, r).stroke({ color: POST_EDGE, width: 2 });
    root.addChild(glass);

    /* the numeral the post keeps (hidden windows + the dark house hide it) */
    const label = this.label(String(n), 24, LABEL_CREAM, '800');
    label.y = -8;
    label.alpha = hidden ? 0 : 0.92;
    root.addChild(label);

    /* the unlit posts wait with a faint warm shimmer; the lit one glows */
    const glow = new Sprite(softGlowTexture());
    glow.anchor.set(0.5);
    glow.tint = CUE_TINT;
    glow.blendMode = 'add';
    glow.width = 96;
    glow.height = 96;
    glow.alpha = 0.14;
    root.addChildAt(glow, 0);

    root.scale.set(0);
    this.board.addChild(root);
    this.anim.to(root, { scale: 1 }, { durationMs: 420, delayMs: (n - 1) * 26, ease: ease.outBack });

    this.posts.push({ n, root, glass, label, glow, lit: false, x, y, isTarget });
  }

  override onTap(x: number, y: number): boolean {
    if (this.done || this.transitioning || !this.roundData) return false;

    /* nearest-post-wins in WORLD units — a small hand never fights pixels */
    let best: PostView | null = null;
    let bestD = Infinity;
    for (const p of this.posts) {
      if (p.root.destroyed) continue;
      const d = Math.hypot(x - p.x, y - p.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    if (!best || bestD > 44) {
      /* a tap on the grass is a heartbeat, not a mistake */
      this.ripple(x, y, 0x9a8a6a);
      return false;
    }

    if (isHit(this.roundData, best.n)) {
      this.lightPost(best);
      return true;
    }

    /* a miss never punishes: the tapped post wiggles, the target's
       lantern begins to breathe — the game helps, never scolds */
    this.noteMiss();
    this.missPost(best);
    return true;
  }

  private lightPost(post: PostView): void {
    const data = this.roundData!;
    post.lit = true;
    post.glass.clear();
    const r = post.isTarget ? 21 : 18;
    post.glass.circle(0, -8, r).fill({ color: LANTERN_LIT });
    post.glass.circle(0, -8, r).stroke({ color: LABEL_CREAM, width: 2.4 });
    post.glow.alpha = 0.5;
    this.glowOn(post.root, CUE_TINT, 1.2, true);

    this.noteHit();
    this.score.hit(12, { x: post.x, y: post.y });
    this.sparkle(post.x, post.y - 8, [CUE_TINT, COLORS.glowSoft]);
    audio.play('pop', Math.min(7, data.answer - 1));
    speak(numeralWord(data.answer));
    this.dda.outcome(true, 1);
    this.signals.attempt('numbers.sequence', true);

    /* the lit lantern does a slow, happy hop */
    this.anim.to(post.root, { y: post.y - 14 }, {
      durationMs: 240,
      ease: ease.outQuad,
      onDone: () => {
        if (!post.root.destroyed) this.anim.to(post.root, { y: post.y }, { durationMs: 320, ease: ease.outQuad });
      },
    });
    this.transitioning = true;
    this.anim.after(900, () => this.roundComplete());
  }

  private missPost(post: PostView): void {
    this.score.miss({ x: post.x, y: post.y });
    audio.play('softError');
    this.dda.outcome(false);
    this.signals.attempt('numbers.sequence', false);
    this.missesThisRound++;
    const hint = this.suggestHint(this.missesThisRound);
    this.hintLevel = hint;
    if (hint !== 'none') this.signals.hintUsed('numbers.sequence');

    /* gentle wiggle in place — information, not punishment */
    this.anim.to(post.root, { rotation: 0.16 }, {
      durationMs: 110,
      ease: ease.outQuad,
      onDone: () => {
        if (!post.root.destroyed) this.anim.to(post.root, { rotation: 0 }, { durationMs: 220, ease: ease.outQuad });
      },
    });

    /* the hint ladder: the target's lantern breathes; at 'show' its
       numeral reveals even inside a hidden window */
    if (hint === 'show') {
      const target = this.posts.find((p) => p.isTarget);
      if (target && !target.root.destroyed) {
        target.label.alpha = 0.95;
      }
      this.say(['הַפָּנָס שֶׁנּוֹשֵׁם חָזָק — שָׁם הַמִּסְפָּר גָּר']);
    } else if (hint === 'clear') {
      this.say(['סִפְרוּ מֵהַפָּנָס הַדְלוּק — לְאַט, אַחַד אַחֲרֵי הַשֵּׁנִי']);
    } else {
      this.say(['כִּמְעַט! הַפָּנָס הַנָּכוֹן מְחַכֶּה — גְּעוּ בּוֹ']);
    }
  }

  private roundComplete(): void {
    if (this.tornDown) return;
    const data = this.roundData!;
    this.ctx.hud.ringCounts(this.round, this.totalRounds);
    bursts.confetti(this.particles, this.w / 2, this.h * 0.3);
    this.fx.announce(`הַפָּנָס שֶׁל ${numeralWord(data.answer)} דּוֹלֵק!`, { y: this.h * 0.14, w: this.w, durMs: 1600 });
    this.lennyCelebrate();
    if (this.round >= this.totalRounds) {
      this.done = true;
      this.anim.after(1400, () => {
        if (!this.tornDown) this.finishWithCeremony({ title: 'הַכִּכָּר זוֹהֵר!' });
      });
    } else {
      this.round++;
      this.anim.after(1700, () => this.dealRound());
    }
  }

  override update(dtMs: number): void {
    super.update(dtMs);
    if (this.tornDown) return;
    for (const p of this.posts) {
      if (p.root.destroyed) continue;
      if (p.lit) {
        p.glow.alpha = 0.5;
        continue;
      }
      /* unlit lanterns shimmer; the TARGET's breathes harder as the
         hint ladder climbs — a slow sine, never a flicker */
      const breathe = p.isTarget
        ? 0.2 + 0.2 * Math.sin(this.t / 480) + (this.hintLevel === 'none' ? 0 : 0.08)
        : 0.08 + 0.06 * Math.sin(this.t / 560 + p.n);
      p.glow.alpha = breathe;
    }
  }

  debugState(): Record<string, unknown> {
    return {
      kind: 'number-line',
      variant: this.roundData?.variant ?? this.variantOf(),
      round: this.round,
      totalRounds: this.totalRounds,
      max: this.roundData?.max ?? lineMaxFor(this.dda.tier()),
      cue: this.roundData?.cue ?? '',
      answer: this.roundData?.answer ?? null,
      hidden: this.roundData?.hidden ?? [],
      dark: this.roundData?.dark ?? [],
      misses: this.missesThisRound,
      /* the celebration window: taps are honestly swallowed while the
         round's lantern ceremony plays (the syllable bridge's `locked`), */
      locked: this.transitioning,
      done: this.done || this.isFinished(),
      posts: this.posts
        .filter((p) => !p.root.destroyed)
        .map((p) => ({ n: p.n, x: Math.round(p.x), y: Math.round(p.y), lit: p.lit })),
    };
  }

  override destroy(): void {
    super.destroy();
  }
}
