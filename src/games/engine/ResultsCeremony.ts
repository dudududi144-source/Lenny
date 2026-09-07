import { Container, Graphics, Sprite, Text } from 'pixi.js';
import { ease } from './AnimationSystem';
import { audio } from './AudioEngine';
import type { AnimationSystem } from './AnimationSystem';
import type { SessionStats } from './ScoreDirector';
import { softGlowTexture, sparkTexture } from './textures';
import { COLORS } from './theme';
import { finishedCount, LocalProgressStore, zoneName } from '../core/ProgressStore';
import { gamesInZone } from '../../games/builder/GameRegistry';

export interface CeremonyActions {
  onReplay(): void;
  onExit(): void;
}

export interface CeremonyExtra {
  /** the next-goal line (tier system) — null hides the row */
  nextGoal?: string | null;
}

interface CeremonyState {
  visible: boolean;
  stars: number;
  replayHit: { x: number; y: number; w: number; h: number } | null;
  exitHit: { x: number; y: number; w: number; h: number } | null;
}

function bestKey(zone: string): string {
  return `lenny-best-${zone}`;
}

function loadBest(zone: string): number {
  try {
    return Number(localStorage.getItem(bestKey(zone)) ?? '0') || 0;
  } catch {
    return 0;
  }
}

function saveBest(zone: string, score: number): void {
  try {
    localStorage.setItem(bestKey(zone), String(score));
  } catch {
    /* ignore */
  }
}

/**
 * ResultsCeremony — the commercial session closer, v2 (proportional).
 *
 * The owner's verdict on v1: "הכתב יוצא מפרופורציה" — the panel capped
 * at 380px with fixed fonts, so on a wide desktop it read as a stamp in
 * the middle of the screen and on a small phone the title overflowed.
 *
 * v2 drives EVERY metric from one proportional unit
 *
 *     u = clamp(min(W, H) / 760, 0.72, 1.45)
 *
 * so the ceremony reads identically — same margins, same type scale,
 * same breathing room — from a 300px phone to a 1900px desktop. On top
 * of the proportions it earns "commercial": a lit aura behind a glass
 * card, an inner hairline stroke, a masked glow band, a slow-rotating
 * ray behind the stars, staggered stat rows with hairline dividers,
 * pill buttons with drawn icons and an outer glow, and ambient twinkles
 * that keep the card alive while the child reads it.
 *
 * Rendered in-canvas; hit areas are exposed for the scene's onTap and
 * mirrored in debugState for e2e (unchanged contract).
 */
export class ResultsCeremony {
  readonly root = new Container();
  private anim: AnimationSystem;
  private w: number;
  private h: number;
  private actions: CeremonyActions;
  private state: CeremonyState = { visible: false, stars: 0, replayHit: null, exitHit: null };
  private newRecord = false;
  private killAmbient: (() => void) | null = null;
  /* v3: the show() payload is kept so a mid-ceremony resize can
     rebuild the panel at the new world size (v2 froze its geometry
     and landed half off-screen on rotate). */
  private lastZone = '';
  private lastStats: SessionStats | null = null;
  private lastTitle: string | null = null;
  private lastExtra: CeremonyExtra | null = null;

  constructor(anim: AnimationSystem, w: number, h: number, actions: CeremonyActions) {
    this.anim = anim;
    this.w = w;
    this.h = h;
    this.actions = actions;
    this.root.visible = false;
    this.root.eventMode = 'static';
  }

  isOpen(): boolean {
    return this.state.visible;
  }

  /** Silent close (auto-advance path) — no actions invoked. */
  dismiss(): void {
    this.stopAmbient();
    this.state.visible = false;
    this.root.visible = false;
  }

  private stopAmbient(): void {
    this.killAmbient?.();
    this.killAmbient = null;
  }

  /** Show the ceremony. Returns the (possibly new) record flag. */
  show(zone: string, stats: SessionStats, title = 'כָּל הַכָּבוֹד!', extra: CeremonyExtra = {}): void {
    if (this.state.visible) return;
    this.state.visible = true;
    this.state.stars = stats.stars;
    this.lastZone = zone;
    this.lastStats = stats;
    this.lastTitle = title;
    this.lastExtra = extra;

    const prevBest = loadBest(zone);
    this.newRecord = stats.score > prevBest && stats.score > 0;
    if (this.newRecord) saveBest(zone, stats.score);

    /* round C a11y: the canvas ceremony is invisible to assistive tech —
       say the same thing in the #game-live text region (best effort) */
    try {
      const live = document.getElementById('game-live');
      if (live) {
        const pct = Math.round(stats.accuracy * 100);
        live.textContent = `${this.newRecord ? 'שִׁיא חָדָשׁ! ' : ''}${title} ${stats.stars} מִתּוֹךְ 3 כּוֹכָבִים, ${pct} אֲחוּזֵי הַצְלָחָה.`;
      }
    } catch {
      /* an announcement never crashes the ceremony */
    }

    this.buildPanel(zone, stats, title, extra, true);
  }

  /** v3: rebuild at a new world size (mid-ceremony resize / rotate).
   *  v2 froze its geometry in show() and landed half off-screen when
   *  the viewport changed under an open ceremony. Silent rebuild. */
  relayout(w: number, h: number): void {
    if (!this.state.visible || !this.lastStats) return;
    if (Math.abs(w - this.w) < 0.5 && Math.abs(h - this.h) < 0.5) return;
    this.w = w;
    this.h = h;
    this.buildPanel(this.lastZone, this.lastStats, this.lastTitle ?? 'כָּל הַכָּבוֹד!', this.lastExtra ?? {}, false);
  }

  /* ============================================================
   * buildPanel — v3's fuller card. The owner's roast: the v2 panel
   * held three stat rows and then a VOID — no journey context, no
   * next goal, no lights. v3 adds the journey bar (done/total of
   * the zone's seed spine — the SAME numbers the garden rings
   * show), a lights line, and the tier system's next-goal line,
   * then re-balances the vertical rhythm so every band breathes.
   * ============================================================ */
  private buildPanel(zone: string, stats: SessionStats, title = 'כָּל הַכָּבוֹד!', extra: CeremonyExtra = {}, sound = true): void {
    const W = this.w;
    const H = this.h;
    this.stopAmbient();
    this.root.removeChildren().forEach((c) => c.destroy({ children: true }));

    /* ---------- the proportional unit: everything below is × u ---------- */
    const u = Math.min(1.45, Math.max(0.72, Math.min(W, H) / 760));

    const dim = new Graphics().rect(-W, -H, W * 3, H * 3).fill({ color: COLORS.void, alpha: 0.78 });
    this.root.addChild(dim);

    const panelW = Math.min(W * 0.92, 560 * u);
    const panelH = Math.min(H * 0.8, 620 * u);
    const panel = new Container();
    panel.x = W / 2;
    panel.y = H * 0.47;
    panel.alpha = 0;
    panel.scale.set(0.7);

    /* warm aura behind the card — the premium "lit from within" depth */
    const aura = new Sprite(softGlowTexture());
    aura.anchor.set(0.5);
    aura.tint = COLORS.glow;
    aura.alpha = 0.22;
    aura.blendMode = 'add';
    aura.width = panelW * 1.7;
    aura.height = panelW * 1.7;
    panel.addChild(aura);

    /* the card: deep night fill + gold rim + inner hairline */
    const radius = 36 * u;
    const bg = new Graphics()
      .roundRect(-panelW / 2, -panelH / 2, panelW, panelH, radius)
      .fill({ color: 0x0d1330, alpha: 0.97 })
      .stroke({ width: 2 * u, color: COLORS.glow, alpha: 0.42 });
    bg.roundRect(
      -panelW / 2 + 6 * u,
      -panelH / 2 + 6 * u,
      panelW - 12 * u,
      panelH - 12 * u,
      radius - 6 * u,
    ).stroke({ width: 1, color: 0x9fb0ff, alpha: 0.14 });
    panel.addChild(bg);

    /* masked content layer — the glow band and twinkles never bleed
       past the card's rounded corners */
    const contentMask = new Graphics()
      .roundRect(-panelW / 2, -panelH / 2, panelW, panelH, radius)
      .fill({ color: 0xffffff });
    const content = new Container();
    content.mask = contentMask;
    panel.addChild(contentMask, content);

    /* top glow band — violet-gold wash that fades into the card */
    const band = new Sprite(softGlowTexture());
    band.anchor.set(0.5);
    band.tint = COLORS.spark;
    band.alpha = 0.34;
    band.blendMode = 'add';
    band.width = panelW * 1.15;
    band.height = 190 * u;
    band.y = -panelH / 2;
    content.addChild(band);

    /* ---------- title + zone line ---------- */
    const titleT = new Text({
      text: this.newRecord ? 'שִׁיא חָדָשׁ!' : title,
      style: {
        fontFamily: 'Heebo, sans-serif',
        fontSize: 44 * u,
        fontWeight: '900',
        fill: this.newRecord ? COLORS.glow : COLORS.cream,
        align: 'center',
      },
    });
    titleT.anchor.set(0.5);
    titleT.y = -panelH / 2 + 72 * u;
    titleT.resolution = 2;
    content.addChild(titleT);

    const zoneT = new Text({
      text: zoneName(zone),
      style: {
        fontFamily: 'Heebo, sans-serif',
        fontSize: 19 * u,
        fontWeight: '600',
        fill: 0xb9c2e8,
        align: 'center',
      },
    });
    zoneT.anchor.set(0.5);
    zoneT.y = -panelH / 2 + 112 * u;
    zoneT.resolution = 2;
    content.addChild(zoneT);

    /* ---------- stars with a slow rotating ray ---------- */
    const ray = new Sprite(softGlowTexture());
    ray.anchor.set(0.5);
    ray.tint = COLORS.glow;
    ray.alpha = 0.16;
    ray.blendMode = 'add';
    ray.width = 250 * u;
    ray.height = 250 * u;
    ray.y = -panelH / 2 + 176 * u;
    content.addChild(ray);

    const starRow = -panelH / 2 + 176 * u;
    const starGap = 90 * u;
    for (let i = 0; i < 3; i++) {
      const earned = i < stats.stars;
      const glow = new Sprite(softGlowTexture());
      glow.anchor.set(0.5);
      glow.tint = COLORS.glow;
      glow.alpha = 0;
      glow.blendMode = 'add';
      const star = new Sprite(sparkTexture());
      star.anchor.set(0.5);
      star.scale.set((earned ? 1.5 : 0.9) * u);
      star.tint = earned ? COLORS.glow : 0x2a3050;
      star.alpha = 0;
      const sx = (i - 1) * starGap;
      star.x = sx;
      star.y = starRow;
      glow.x = sx;
      glow.y = starRow;
      content.addChild(glow, star);
      if (earned) {
        this.anim.after(350 + i * 380, () => {
          audio.play('star', i);
          this.anim.to(glow, { alpha: 0.85, width: 150 * u, height: 150 * u }, { durationMs: 300, ease: ease.outCubic });
          this.anim.to(star, { alpha: 1, scale: 1.45 * u }, { durationMs: 340, ease: ease.outBack });
        });
      } else {
        this.anim.after(350 + i * 380, () => {
          this.anim.to(star, { alpha: 0.7 }, { durationMs: 200 });
        });
      }
    }

    /* ---------- stats: hairline-divided rows, staggered in ---------- */
    const lines: Array<[string, string, number]> = [
      ['נְקֻדּוֹת', String(stats.score), COLORS.glow],
      ['דִּיּוּק', `${Math.round(stats.accuracy * 100)}%`, COLORS.cream],
      ['קוֹמְבּוֹ שִׁיא', `x${Math.max(1, Math.floor(stats.bestCombo / 3) + 1) || 1} · ${stats.bestCombo}`, COLORS.cream],
    ];
    const rowH = 48 * u;
    const rowsY0 = -panelH / 2 + 240 * u;
    lines.forEach(([k, v, tint], i) => {
      const y = rowsY0 + i * rowH;
      if (i > 0) {
        const divider = new Graphics()
          .moveTo(-panelW / 2 + 36 * u, y - rowH / 2)
          .lineTo(panelW / 2 - 36 * u, y - rowH / 2)
          .stroke({ width: 1, color: 0xffffff, alpha: 0.08 });
        content.addChild(divider);
      }
      const key = new Text({
        text: k,
        style: { fontFamily: 'Heebo, sans-serif', fontSize: 19 * u, fontWeight: '600', fill: 0x9aa3c7, align: 'right' },
      });
      key.anchor.set(1, 0.5);
      key.x = panelW / 2 - 38 * u;
      key.y = y;
      key.resolution = 2;
      const val = new Text({
        text: v,
        style: { fontFamily: 'Heebo, sans-serif', fontSize: 24 * u, fontWeight: '800', fill: tint, align: 'left' },
      });
      val.anchor.set(0, 0.5);
      val.x = -panelW / 2 + 38 * u;
      val.y = y;
      val.resolution = 2;
      key.alpha = 0;
      val.alpha = 0;
      content.addChild(key, val);
      this.anim.after(880 + i * 110, () => {
        this.anim.to(key, { alpha: 1, x: panelW / 2 - 34 * u }, { durationMs: 260, ease: ease.outCubic });
        this.anim.to(val, { alpha: 1, x: -panelW / 2 + 42 * u }, { durationMs: 260, ease: ease.outCubic });
      });
    });

    /* ---------- the journey: the zone's seed-spine progress bar ----------
       The SAME numbers the garden's rings show (registry spine), so the
       ceremony connects THIS win to the map the child walks. */
    const spineTotal = gamesInZone(zone).length;
    let journeyDone = 0;
    try {
      const garden = new LocalProgressStore().load();
      journeyDone = Math.min(finishedCount(garden, zone), spineTotal);
    } catch {
      journeyDone = 0;
    }
    const hasJourney = spineTotal > 0;
    if (hasJourney) {
      const jY = -panelH / 2 + 388 * u;
      const jLabel = new Text({
        text: 'הַמְּסָע בְּ' + zoneName(zone),
        style: { fontFamily: 'Heebo, sans-serif', fontSize: 15 * u, fontWeight: '700', fill: 0x9aa3c7, align: 'right' },
      });
      jLabel.anchor.set(1, 0.5);
      jLabel.x = panelW / 2 - 38 * u;
      jLabel.y = jY;
      jLabel.resolution = 2;
      const jCount = new Text({
        text: `${journeyDone}/${spineTotal}`,
        style: { fontFamily: 'Heebo, sans-serif', fontSize: 16 * u, fontWeight: '800', fill: COLORS.glow, align: 'left' },
      });
      jCount.anchor.set(0, 0.5);
      jCount.x = -panelW / 2 + 38 * u;
      jCount.y = jY;
      jCount.resolution = 2;
      const barW = panelW - 76 * u;
      const barY = jY + 24 * u;
      const bar = new Graphics()
        .roundRect(-barW / 2, -4.5 * u, barW, 9 * u, 4.5 * u)
        .fill({ color: 0x1c2450 })
        .stroke({ width: 1, color: 0x46519a, alpha: 0.8 });
      bar.x = 0;
      bar.y = barY;
      const fillWrap = new Container();
      /* RTL: the fill anchors at the bar's RIGHT edge and grows
         leftward — the reading direction the child lives in */
      fillWrap.x = barW / 2 - 2 * u;
      fillWrap.y = barY;
      const fillW = barW - 4 * u;
      const fillG = new Graphics().roundRect(-fillW, -3 * u, fillW, 6 * u, 3 * u).fill({ color: COLORS.glow });
      fillWrap.addChild(fillG);
      fillWrap.scale.x = 0.001;
      content.addChild(jLabel, jCount, bar, fillWrap);
      jLabel.alpha = 0;
      jCount.alpha = 0;
      bar.alpha = 0;
      this.anim.after(1240, () => {
        this.anim.to(jLabel, { alpha: 1 }, { durationMs: 220 });
        this.anim.to(jCount, { alpha: 1 }, { durationMs: 220 });
        this.anim.to(bar, { alpha: 1 }, { durationMs: 220 });
        this.anim.to(fillWrap, { width: Math.max(1, fillW * Math.min(1, journeyDone / spineTotal)) }, { durationMs: 620, ease: ease.outCubic });
      });
    }

    /* ---------- the meta line: lights in the garden + the next goal ---------- */
    let lightsNow = 0;
    try {
      lightsNow = new LocalProgressStore().load().lights ?? 0;
    } catch {
      lightsNow = 0;
    }
    const metaY = -panelH / 2 + (hasJourney ? 440 : 400) * u;
    const meta = new Container();
    const metaStar = new Text({
      text: '✦',
      style: { fontFamily: 'Heebo, sans-serif', fontSize: 16 * u, fontWeight: '800', fill: COLORS.glow, align: 'center' },
    });
    metaStar.anchor.set(0.5);
    const metaText = new Text({
      text: `${lightsNow} אוֹרוֹת בַּגַּן${extra.nextGoal ? '  ·  ' + extra.nextGoal : ''}`,
      style: { fontFamily: 'Heebo, sans-serif', fontSize: 15 * u, fontWeight: '600', fill: 0xb9c2e8, align: 'center' },
    });
    metaText.anchor.set(0.5);
    metaStar.x = -(metaText.width / 2) - 12 * u;
    meta.addChild(metaStar, metaText);
    meta.y = metaY;
    meta.alpha = 0;
    content.addChild(meta);
    this.anim.after(1420, () => {
      this.anim.to(meta, { alpha: 1 }, { durationMs: 260 });
    });

    /* ---------- pill buttons with drawn icons ---------- */
    const mkButton = (
      label: string,
      cy: number,
      primary: boolean,
      icon: 'replay' | 'home',
    ): { box: Container; hit: CeremonyState['replayHit'] } => {
      const bw = panelW - 64 * u;
      const bh = 60 * u;
      const box = new Container();
      if (primary) {
        /* outer glow behind the gold pill */
        const btnGlow = new Sprite(softGlowTexture());
        btnGlow.anchor.set(0.5);
        btnGlow.tint = COLORS.glow;
        btnGlow.alpha = 0.4;
        btnGlow.blendMode = 'add';
        btnGlow.width = bw * 1.25;
        btnGlow.height = bh * 2.4;
        box.addChild(btnGlow);
      }
      const g = new Graphics()
        .roundRect(-bw / 2, -bh / 2, bw, bh, bh / 2)
        .fill({ color: primary ? COLORS.glow : 0x1c2450 })
        .stroke({ width: primary ? 2 * u : 1.5, color: primary ? 0xffe9a6 : 0x46519a });
      const t = new Text({
        text: label,
        style: {
          fontFamily: 'Heebo, sans-serif',
          fontSize: 23 * u,
          fontWeight: '800',
          fill: primary ? 0x1a1030 : COLORS.cream,
          align: 'center',
        },
      });
      t.anchor.set(0.5);
      t.resolution = 2;
      box.addChild(g, t);

      /* icon drawn at the inline-start edge (RTL → the right side) */
      const ink = primary ? 0x1a1030 : COLORS.cream;
      const iconG = new Graphics();
      const ix = bw / 2 - 34 * u;
      if (icon === 'replay') {
        iconG.moveTo(ix - 7 * u, -9 * u).lineTo(ix + 9 * u, 0).lineTo(ix - 7 * u, 9 * u).closePath().fill({ color: ink });
      } else {
        iconG
          .moveTo(ix - 10 * u, 0)
          .lineTo(ix, -9 * u)
          .lineTo(ix + 10 * u, 0)
          .stroke({ width: 2 * u, color: ink, cap: 'round', join: 'round' });
        iconG.roundRect(ix - 7 * u, 0, 14 * u, 9 * u, 2 * u).stroke({ width: 2 * u, color: ink });
      }
      box.addChild(iconG);

      box.x = 0;
      box.y = cy;
      panel.addChild(box);
      return { box, hit: { x: W / 2 - bw / 2, y: panel.y + cy - bh / 2, w: bw, h: bh } };
    };

    const exitBtn = mkButton('חֲזָרָה לַגַּן', panelH / 2 - 104 * u, false, 'home');
    const replayBtn = mkButton('שִׁחֲקוּ שׁוּב', panelH / 2 - 36 * u, true, 'replay');
    this.state.exitHit = exitBtn.hit;
    this.state.replayHit = replayBtn.hit;

    for (const b of [exitBtn.box, replayBtn.box]) b.alpha = 0;
    this.anim.after(sound ? 1400 : 60, () => {
      this.anim.to(exitBtn.box, { alpha: 1 }, { durationMs: 240 });
      this.anim.to(replayBtn.box, { alpha: 1 }, { durationMs: 240 });
      if (sound) audio.play('fanfare');
    });

    /* entrance: title drops in with the panel pop */
    titleT.alpha = 0;
    titleT.y -= 14 * u;
    this.anim.after(200, () => {
      this.anim.to(titleT, { alpha: 1, y: -panelH / 2 + 72 * u }, { durationMs: 320, ease: ease.outCubic });
    });
    zoneT.alpha = 0;
    this.anim.after(320, () => {
      this.anim.to(zoneT, { alpha: 1 }, { durationMs: 260 });
    });

    /* ---------- ambient twinkles — the card stays alive ---------- */
    const twinkles: Sprite[] = [];
    for (let i = 0; i < 6; i++) {
      const s = new Sprite(sparkTexture());
      s.anchor.set(0.5);
      s.tint = i % 2 === 0 ? COLORS.glow : 0xbfd0ff;
      s.alpha = 0.2;
      s.scale.set((0.4 + ((i * 37) % 5) / 10) * u);
      s.x = (i % 2 === 0 ? 1 : -1) * (panelW / 2 - 44 * u) * (0.3 + ((i * 53) % 7) / 10);
      s.y = -panelH / 2 + 60 * u + ((i * 89) % Math.max(40, panelH - 120 * u));
      content.addChild(s);
      twinkles.push(s);
    }
    this.killAmbient = this.anim.loop((_, elapsed) => {
      for (let i = 0; i < twinkles.length; i++) {
        const s = twinkles[i];
        s.alpha = 0.16 + 0.3 * (0.5 + 0.5 * Math.sin(elapsed / 480 + i * 1.7));
      }
      ray.rotation = elapsed / 9000;
    });

    this.root.addChild(panel);
    this.root.visible = true;
    if (sound) audio.play('chime', 2);
    this.anim.to(panel, { alpha: 1, scale: 1 }, { durationMs: 420, ease: ease.outBack });
  }

  /** Scene tap routing while the ceremony is open. Returns true if consumed. */
  onTap(x: number, y: number): boolean {
    if (!this.state.visible) return false;
    const inBox = (b: CeremonyState['replayHit']): boolean =>
      !!b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
    if (inBox(this.state.replayHit)) {
      audio.play('pop', 2);
      this.stopAmbient();
      this.state.visible = false;
      this.root.visible = false;
      this.actions.onReplay();
      return true;
    }
    if (inBox(this.state.exitHit)) {
      audio.play('pop', 0);
      this.stopAmbient();
      this.state.visible = false;
      this.root.visible = false;
      this.actions.onExit();
      return true;
    }
    return true; /* swallow all taps while open */
  }

  debugState(): Record<string, unknown> {
    return {
      ceremony: this.state.visible,
      stars: this.state.stars,
      newRecord: this.newRecord,
      replayHit: this.state.replayHit,
      exitHit: this.state.exitHit,
    };
  }

  destroy(): void {
    this.stopAmbient();
    this.root.destroy({ children: true });
  }
}

export { loadBest as loadZoneBest };
