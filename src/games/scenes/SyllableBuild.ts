import { Container, Graphics, Text } from 'pixi.js';
import { GameScene, type SceneCtx } from '../engine/GameScene';
import { ease } from '../engine/AnimationSystem';
import { bursts } from '../engine/ParticleSystem';
import { COLORS } from '../engine/theme';
import { audio } from '../engine/AudioEngine';
import {
  roundFor,
  isPrefixCorrect,
  isStepComplete,
  type SyllableRound,
  type SyllableStone,
} from '../logic/syllableBuild';
import { speak } from './speak';

/* ============================================================
 * SyllableBuild — "בּוֹנִים הֲבָרוֹת" (round E, WO-05).
 *
 * The literacy ladder's second rung, as a scene: the child
 * HEARS a syllable, taps its letter-stones IN ORDER (consonant,
 * then vowel), and the stones glide together, merge, and speak.
 *
 *   tier 0-1 'classic'    — two stones, one syllable (בָּ)
 *   tier 1+  'sound-swap' — the consonant stays, the vowel swaps
 *                           (בָּ -> בִּ): the ear hears the change
 *   tier 2   'classic'    — a decoy vowel joins the row
 *   tier 3   'word-merge' — two builds merge into the first read
 *                           word (אַבָּא) — the word-aba rung lights
 *
 * No fail screen, ever: a wrong tap bounces the stone and the
 * target syllable sings again (the TracePath standard).
 * ============================================================ */

const STONE = 0x2c2352;
const STONE_EDGE = 0x6d5fb8;
const STONE_HIT = 0x3f3272;
const TARGET_TINT = 0xffd76a;
const VOWEL_TINT = 0x9b74ff;

interface StoneView {
  stone: SyllableStone;
  root: Container;
  g: Graphics;
  homeX: number;
  homeY: number;
  /** a built stone glided to the merge shelf and STAYS there —
      the row drift never drags it back (and it never blocks a
      neighbor's tap from the shelf) */
  built: boolean;
}

export class SyllableBuildScene extends GameScene {
  private board = new Container();
  private roundData: SyllableRound | null = null;
  private round = 1;
  private totalRounds = 4;
  private stepIndex = 0;
  private taps: string[] = [];
  private views: StoneView[] = [];
  private done = false;
  private lockMs = 0;
  /* the round transition is a STATE, not a countdown: a merge locks the
     board until the next round actually deals (dt-clamping makes timers
     stretch under load — a countdown would expire mid-transition) */
  private transitioning = true;
  private lastHint: 'none' | 'gentle' | 'clear' | 'show' = 'none';
  private wrongSinceLastHit = 0;
  /* the merge moment: a floating syllable/word label */
  private merged: Text | null = null;

  constructor(ctx: SceneCtx) {
    super(ctx);
    this.particleTheme = 'garden';
    this.root.addChild(this.board);
    this.build();
  }

  private build(): void {
    this.totalRounds = this.ctx.spec?.params.rounds ?? 4;
    this.ctx.hud.ringCounts(0, this.totalRounds);
    this.ctx.hud.mission?.('הַקְשִׁיבוּ לַהֲבָרָה — וּבְנוּ אוֹתָהּ מֵאֲבָנִים');
    this.say(
      this.ctx.spec?.narrative.intro.length
        ? this.ctx.spec.narrative.intro
        : ['הָאֲבָנִים אוֹהֲבוֹת לְהִתְחַבֵּר.', 'הַקְשִׁיבוּ לַהֲבָרָה וּגְעוּ בָּאֲבָנִים לְפִי הַסֵּדֶר!'],
    );
    this.anim.after(1200, () => this.dealRound());
  }

  private variantOf(): SyllableRound['variant'] {
    const v = this.ctx.spec?.params.extra?.variant;
    if (v === 'sound-swap' || v === 'word-merge') return v;
    return 'classic';
  }

  private dealRound(): void {
    if (this.done) return;
    this.transitioning = false; /* a fresh deal is the only thing that unlocks */
    for (const v of this.views) if (!v.root.destroyed) v.root.destroy({ children: true });
    this.views = [];
    if (this.merged && !this.merged.destroyed) this.merged.destroy();
    this.merged = null;
    this.taps = [];
    this.stepIndex = 0;

    /* deterministic in (tier, round, variant): the same game on every device */
    this.roundData = roundFor(this.dda.tier(), 700 + this.round * 41, this.variantOf());
    const data = this.roundData;
    this.wrongSinceLastHit = 0;
    this.lastHint = 'none';

    const step = data.steps[0];
    this.ctx.hud.mission?.(
      data.variant === 'word-merge'
        ? 'שְׁתֵּי הֲבָרוֹת — מִלָּה אַחַת!'
        : data.variant === 'sound-swap'
          ? 'הָאוֹת נִשְׁאֶרֶת — הַתְּנוּעָה מִתְחַלֶּפֶת'
          : `בּוֹנִים אֶת ${step.target}`,
    );

    /* the stones — one glowing row, bottom third */
    const n = data.stones.length;
    const gap = this.w / (n + 1);
    data.stones.forEach((stone, i) => {
      const view = this.buildStone(stone, gap * (i + 1), this.h * 0.66);
      this.views.push(view);
    });

    /* the target sings — twice for the swap (the ear goes first) */
    this.anim.after(400, () => speak(step.spoken));
    if (data.variant === 'sound-swap') {
      this.anim.after(1400, () => speak(step.spoken));
    }
    this.say([
      data.variant === 'word-merge'
        ? 'נִבְנֶה שְׁתֵּי הֲבָרוֹת... וְהֵן יִהְיוּ מִלָּה!'
        : `מִי תִּבְנֶה אֶת ${step.target}? בַּקֶּשֶׁב... וְעַכְשָׁו בַּיַּדַיִם!`,
    ]);
  }

  private buildStone(stone: SyllableStone, x: number, y: number): StoneView {
    const root = new Container();
    const g = new Graphics();
    const size = 108;
    g.roundRect(-size / 2, -size / 2, size, size, 22).fill({ color: STONE });
    g.roundRect(-size / 2, -size / 2, size, size, 22).stroke({ color: STONE_EDGE, width: 2.5 });
    root.addChild(g);

    const glyph = this.label(stone.id, stone.kind === 'vowel' ? 56 : 62, 0xfff3d9, '800');
    root.addChild(glyph);
    /* vowel stones carry a violet edge — and the REAL second channel is
       the voice: every stone speaks itself on tap (WO-08 rule: never
       color alone, never reading alone) */
    if (stone.kind === 'vowel') {
      const halo = new Graphics();
      halo.roundRect(-size / 2 - 6, -size / 2 - 6, size + 12, size + 12, 26).stroke({
        color: VOWEL_TINT,
        width: 2,
        alpha: 0.55,
      });
      root.addChildAt(halo, 1);
    }

    root.x = x;
    root.y = y;
    root.scale.set(0);
    this.board.addChild(root);
    this.anim.to(root, { scale: 1 }, { durationMs: 420, delayMs: 60 * this.views.length, ease: ease.outBack });

    return { stone, root, g, homeX: x, homeY: y, built: false };
  }

  override onTap(x: number, y: number): boolean {
    if (this.done || this.lockMs > 0 || this.transitioning || !this.roundData) return false;
    const step = this.roundData.steps[this.stepIndex];
    if (!step) return false;

    /* hit-test on the LIVE position: built stones glide to the merge
       point and stay tappable (and the bridge reports the same coords) */
    const view = this.views.find((v) => !v.root.destroyed && Math.hypot(x - v.root.x, y - v.root.y) < 74);
    if (!view) {
      this.ripple(x, y, 0x8a7fc0);
      return false;
    }

    /* every stone speaks itself — the game plays fully before reading */
    speak(view.stone.spoken);

    const nextTaps = [...this.taps, view.stone.id];
    if (isPrefixCorrect(step.order, nextTaps)) {
      this.taps = nextTaps;
      this.hitStone(view);
      if (isStepComplete(step.order, this.taps)) {
        this.stepComplete();
      }
      return true;
    }

    /* wrong tap: the stone bounces, the target sings again — no fail */
    this.missStone(view, step);
    return true;
  }

  private hitStone(view: StoneView): void {
    view.built = true;
    view.g.clear();
    const size = 108;
    view.g.roundRect(-size / 2, -size / 2, size, size, 22).fill({ color: STONE_HIT });
    view.g.roundRect(-size / 2, -size / 2, size, size, 22).stroke({ color: TARGET_TINT, width: 3 });
    this.score.hit(14, { x: view.homeX, y: view.homeY });
    this.sparkle(view.homeX, view.homeY, [TARGET_TINT, COLORS.glowSoft]);
    audio.play('tick', this.taps.length % 3);
    this.wrongSinceLastHit = 0;
    this.lastHint = 'none';
  }

  private missStone(view: StoneView, step: { spoken: string }): void {
    this.score.miss({ x: view.homeX, y: view.homeY });
    audio.play('softError');
    this.dda.outcome(false);
    this.signals.attempt('language.syllables', false);
    this.wrongSinceLastHit++;
    const hint = this.suggestHint(this.wrongSinceLastHit);
    this.lastHint = hint;
    if (hint !== 'none') this.signals.hintUsed('language.syllables');
    /* a gentle bounce IN PLACE (a built stone never leaves the merge
       point), then the syllable sings again — no fail */
    const bx = view.root.x;
    this.anim.to(view.root, { x: bx - 10 }, { durationMs: 110, ease: ease.outQuad, onDone: () => {
      if (!view.root.destroyed) {
        this.anim.to(view.root, { x: bx }, { durationMs: 220, ease: ease.outQuad });
      }
    } });
    this.anim.after(500, () => speak(step.spoken));
    this.say([
      hint === 'show'
        ? 'קֹדֶם הָאוֹת, אַחַר כָּךְ הַתְּנוּעָה — הַקְשִׁיבוּ שׁוּב'
        : hint === 'clear'
          ? 'הַקְשִׁיבוּ לַהֲבָרָה... אֵיזֶה אוֹת מִתְחִיל אוֹתָהּ?'
          : 'כִּמְעַט! שִׁמְעוּ שׁוּב — הָאֲבָנִים סַבְלָנִיּוֹת',
    ]);
  }

  private stepComplete(): void {
    const data = this.roundData!;
    const step = data.steps[this.stepIndex];
    this.dda.outcome(true, 1);
    this.signals.attempt('language.syllables', true);
    /* the merge moment begins — the board locks until the next deal */
    this.transitioning = true;

    /* the built stones glide to the merge shelf and STAY there */
    const movers = this.views.filter((v) => step.order.includes(v.stone.id));
    const cx = this.w / 2;
    const cy = this.h * 0.38;
    /* word-merge: the already-built vowel waits at the shelf — the new
       stone joins it (RTL: the first syllable sits to the right) */
    const waiting = data.word ? this.views.find((v) => v.built && !step.order.includes(v.stone.id)) : undefined;
    const baseX = waiting ? cx + 74 : cx;
    movers.forEach((v, i) => {
      const slot = baseX - (i - (movers.length - 1) / 2) * 84;
      this.anim.to(v.root, { x: slot, y: cy, scale: 0.8 }, { durationMs: 620, ease: ease.inOutCubic });
    });
    if (waiting) {
      this.anim.to(waiting.root, { x: cx + 74, y: cy, scale: 0.8 }, { durationMs: 620, ease: ease.inOutCubic });
    }
    /* the newly built stone is now a shelf citizen — freeze its row drift */
    movers.forEach((v) => {
      v.homeX = v.root.x;
      v.homeY = cy;
    });
    this.anim.after(650, () => speak(step.spoken));
    this.showMerged(step.target, data);

    this.fx.announce(step.target, { y: this.h * 0.2, w: this.w, durMs: 1400 });
    bursts.confetti(this.particles, cx, cy);

    this.anim.after(1900, () => {
      if (this.tornDown) return;
      this.taps = [];
      this.stepIndex++;
      if (this.stepIndex >= data.steps.length) {
        /* the transition lock STAYS on through the round change — it
           releases only when the next round deals (dealRound) */
        this.roundComplete();
      } else {
        this.transitioning = false;
        const next = data.steps[this.stepIndex];
        this.ctx.hud.mission?.(`עַכְשָׁו: ${next.target}`);
        this.anim.after(200, () => speak(next.spoken));
      }
    });
  }

  /** The merge moment: the built syllable — or the finished word — glows. */
  private showMerged(built: string, data: SyllableRound): void {
    if (this.merged && !this.merged.destroyed) this.merged.destroy();
    const isWord = data.word !== null && this.stepIndex >= data.steps.length - 1;
    const text = isWord ? data.word! : built;
    this.merged = this.label(text, isWord ? 64 : 72, 0xfff3d9, '900');
    this.merged.anchor.set(0.5);
    this.merged.x = this.w / 2;
    this.merged.y = this.h * 0.16;
    this.merged.alpha = 0;
    this.merged.scale.set(0.6);
    this.board.addChild(this.merged);
    this.anim.to(this.merged, { alpha: 1, scale: 1 }, { durationMs: 380, ease: ease.outBack });
    if (isWord) {
      /* the ladder's word-aba rung lights: the WORD sings itself */
      this.anim.after(900, () => speak(text));
    }
  }

  private roundComplete(): void {
    const data = this.roundData!;
    this.ctx.hud.ringCounts(this.round, this.totalRounds);
    if (data.word) {
      this.fx.announce(`${data.word}!`, { y: this.h * 0.2, w: this.w, durMs: 1600 });
    }
    this.lennyCelebrate();
    if (this.round >= this.totalRounds) {
      this.done = true;
      this.anim.after(1500, () => {
        if (!this.tornDown) {
          this.finishWithCeremony({
            title: data.word ? 'הַמִּלָּה הָרִאשׁוֹנָה שֶׁלָּכֶם!' : 'הַהֲבָרוֹת מִתְחַבְּרוֹת!',
          });
        }
      });
    } else {
      this.round++;
      /* the merged stones already had their moment — the board clears
         NOW (no dead-tap window while the next round assembles) */
      for (const v of this.views) if (!v.root.destroyed) v.root.destroy({ children: true });
      this.views = [];
      this.anim.after(400, () => this.dealRound());
    }
  }

  override update(dtMs: number): void {
    super.update(dtMs);
    if (this.tornDown) return;
    if (this.lockMs > 0) this.lockMs = Math.max(0, this.lockMs - dtMs / 1000);
    if (this.done) return;
    /* the shelf stones breathe; the row stones drift gently */
    for (const [i, v] of this.views.entries()) {
      if (v.root.destroyed) continue;
      if (v.built) continue; /* built stones hold their shelf slot */
      v.root.y = v.homeY + Math.sin(this.t / 700 + i * 1.3) * 4;
    }
  }

  debugState(): Record<string, unknown> {
    return {
      kind: 'syllable-build',
      variant: this.roundData?.variant ?? 'classic',
      round: this.round,
      totalRounds: this.totalRounds,
      /* never points past the current round's steps — the bridge tells
         the truth mid-transition too (between a build and its deal) */
      step: Math.min(this.stepIndex, (this.roundData?.steps.length ?? 1) - 1),
      done: this.done || this.isFinished(),
      word: this.roundData?.word ?? null,
      /* the answer key, observable through the bridge only */
      steps: this.roundData?.steps.map((s) => ({ target: s.target, order: s.order })) ?? [],
      /* LIVE stone positions — a built stone sits at the merge point,
         not at its home slot (FindLetter/MemoryPairs discipline) */
      stones: this.views.map((v) => ({
        id: v.stone.id,
        x: Math.round(v.root.x),
        y: Math.round(v.root.y),
      })),
      hint: this.lastHint,
      taps: [...this.taps],
      locked: this.lockMs > 0 || this.transitioning,
    };
  }
}
