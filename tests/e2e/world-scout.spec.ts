import { expect, test, type Page } from '@playwright/test';

/* ============================================================
 * world-scout — stage 2 (§12.5 2.1): the scout arrives AND returns.
 *
 * The master plan's acceptance journey, end to end through the REAL
 * walk path: the fox spawns a stroll from the sunrise isle (the
 * `lenny-world-scout` debug seed — e2e-only, read once at boot),
 * walks the isle's three-step chain (visit → light → glade), the
 * diary records every step, and the scout walks HOME again — the
 * journey never traps the child.
 *
 * All reads go through window.__lennyWorld — never pixels.
 * CI reality: software GL runs ~10fps, so the walk legs are short
 * (the isle's own geography) and the return is a bounded honest
 * heading, not a full continent crossing.
 * ============================================================ */

async function openWorldAsScout(page: Page): Promise<void> {
  await page.addInitScript(() => {
    localStorage.setItem('lenny-garden-mode', 'world');
    localStorage.setItem('lenny-world-onboarded', '1');
    /* the minutes-long walkers hold the world open on perf distress
       (CI's software GL is the fallback's own intended target) */
    localStorage.setItem('lenny-world-hold', '1');
    /* the scout spawn: a stroll west of the isle's first place */
    localStorage.setItem('lenny-world-scout', '1002,-14');
  });
  await page.goto('/');
  await page.getByRole('button', { name: /נַתְחִיל/ }).click();
  await expect(page.locator('.world-canvas')).toBeVisible({ timeout: 20000 });
  await page.waitForFunction(() => window.__lennyWorld?.phase() === 'exploring', null, { timeout: 25000 });
  await page.waitForTimeout(400);
}

async function releaseWalkKeys(page: Page): Promise<void> {
  for (const k of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) {
    await page.keyboard.up(k).catch(() => undefined);
  }
}

async function dragOrbit(page: Page, dir: number): Promise<void> {
  const box = await page.locator('.world-canvas').boundingBox();
  if (!box) return;
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + dir * (box.width * 0.4), cy, { steps: 9 });
  await page.mouse.up();
  await page.waitForTimeout(250); /* let the engine eat the drag at 10fps */
}

/**
 * World-basis steering: the fox walks CAMERA-RELATIVE, so the spec
 * calibrates the camera's forward/right vectors IN WORLD SPACE once,
 * then steers with plain vector math. The keyboard errand SPRINTS
 * (~100 units/s), so holds are tuned to the remaining distance and a
 * progress watchdog re-calibrates if a follow-cam swung the basis.
 */
async function pressFor(page: Page, key: string, ms: number): Promise<void> {
  await page.keyboard.down(key);
  await page.waitForTimeout(ms);
  await page.keyboard.up(key).catch(() => undefined);
}

async function basis(page: Page): Promise<{ fx: number; fz: number; rx: number; rz: number }> {
  const p0 = (await page.evaluate(() => window.__lennyWorld!.presencePos()))!;
  await pressFor(page, 'ArrowUp', 200);
  await page.waitForTimeout(350); /* the errand settles — a held key sprints */
  const p1 = (await page.evaluate(() => window.__lennyWorld!.presencePos()))!;
  await pressFor(page, 'ArrowRight', 120);
  await page.waitForTimeout(350);
  const p2 = (await page.evaluate(() => window.__lennyWorld!.presencePos()))!;
  let fx = p1.x - p0.x;
  let fz = p1.z - p0.z;
  const fl = Math.hypot(fx, fz) || 1;
  fx /= fl; fz /= fl;
  let rx = p2.x - p1.x;
  let rz = p2.z - p1.z;
  const rl = Math.hypot(rx, rz) || 1;
  rx /= rl; rz /= rl;
  return { fx, fz, rx, rz };
}

async function walkToWorld(
  page: Page,
  wx: number,
  wz: number,
  nearDist: number,
  maxRounds = 140,
): Promise<void> {
  let b = await basis(page);
  let stale = 0;
  let best = Infinity;
  try {
    for (let round = 0; round < maxRounds; round++) {
      const s = await page.evaluate(([x, z]) => {
        const me = window.__lennyWorld!.presencePos()!;
        return { dx: x! - me.x, dz: z! - me.z, dist: Math.hypot(x! - me.x, z! - me.z) };
      }, [wx, wz]);
      if (s.dist <= nearDist) return;
      /* progress watchdog: two rounds without closing the gap means
         the camera swung — re-measure the basis, keep walking */
      if (s.dist < best - 1) { best = s.dist; stale = 0; } else if (++stale >= 2) { b = await basis(page); stale = 0; best = Infinity; }

      const fwd = s.dx * b.fx + s.dz * b.fz;
      const side = s.dx * b.rx + s.dz * b.rz;
      for (const k of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) {
        await page.keyboard.up(k).catch(() => undefined);
      }
      await page.keyboard.down(fwd >= 0 ? 'ArrowUp' : 'ArrowDown');
      await page.keyboard.down(side >= 0 ? 'ArrowRight' : 'ArrowLeft');
      /* the errand sprints — a hold covers ~ms/10 units; fine steps
         near the ring, longer strides far away */
      await page.waitForTimeout(Math.round(Math.min(300, Math.max(70, s.dist * 3))));
      for (const k of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) {
        await page.keyboard.up(k).catch(() => undefined);
      }
      await page.waitForTimeout(120); /* let the errand settle before the next read */
    }
    const end = await page.evaluate(() => {
      const w = window.__lennyWorld;
      return w ? { me: w.presencePos(), fps: Math.round(w.fps()) } : 'bridge-gone';
    });
    throw new Error(`never arrived near (${wx}, ${wz}) — fox at ${JSON.stringify(end)} after ${maxRounds} rounds`);
  } finally {
    await releaseWalkKeys(page);
  }
}

/** A bounded homeward walk: steer toward the garden's heart for a
 *  fixed budget of rounds and simply return — the caller asserts the
 *  distance it closed (the return is a heading, not an arrival). */
async function walkToward(page: Page, wx: number, wz: number, rounds: number): Promise<void> {
  let b = await basis(page);
  let stale = 0;
  let best = Infinity;
  try {
    for (let round = 0; round < rounds; round++) {
      const s = await page.evaluate(([x, z]) => {
        const me = window.__lennyWorld!.presencePos()!;
        return { dx: x! - me.x, dz: z! - me.z, dist: Math.hypot(x! - me.x, z! - me.z) };
      }, [wx, wz]);
      if (s.dist < best - 1) { best = s.dist; stale = 0; } else if (++stale >= 2) { b = await basis(page); stale = 0; best = Infinity; }
      const fwd = s.dx * b.fx + s.dz * b.fz;
      const side = s.dx * b.rx + s.dz * b.rz;
      for (const k of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) {
        await page.keyboard.up(k).catch(() => undefined);
      }
      await page.keyboard.down(fwd >= 0 ? 'ArrowUp' : 'ArrowDown');
      await page.keyboard.down(side >= 0 ? 'ArrowRight' : 'ArrowLeft');
      await page.waitForTimeout(Math.round(Math.min(300, Math.max(70, s.dist * 3))));
      for (const k of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) {
        await page.keyboard.up(k).catch(() => undefined);
      }
      await page.waitForTimeout(120);
    }
  } finally {
    await releaseWalkKeys(page);
  }
}

test('the scout walks the sunrise chain and comes home: visit, light, glade — diary records all', async ({ page }) => {
  test.setTimeout(480_000);
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(String(err)));

  await openWorldAsScout(page);
  const landmarks = (await page.evaluate(() => window.__lennyWorld?.landmarks()))!;
  const rose = landmarks.find((l) => l.id === 'rose-shore')!;
  const pool = landmarks.find((l) => l.id === 'morning-pool')!;
  const meadow = landmarks.find((l) => l.id === 'gold-meadow')!;
  expect(rose && pool && meadow).toBeTruthy();

  /* step 1 — the visit: walking to the rose shore completes it
     (discovery fires at keep+0.8 ≈ 4.4 — 5 is an honest stop) */
  await walkToWorld(page, rose.x, rose.z, 4.6); /* keep 3.6 repels at ~4 — discovery ring is 4.4 */
  await expect
    .poll(() => page.evaluate(() => window.__lennyWorld?.missions().done ?? []), { timeout: 20_000 })
    .toContain('sunrise-1');

  /* step 2 — the light: the morning pool, the same honest walk */
  await walkToWorld(page, pool.x, pool.z, 4.0); /* keep 3.0 — ring 3.8 */
  await expect
    .poll(() => page.evaluate(() => window.__lennyWorld?.missions().done ?? []), { timeout: 20_000 })
    .toContain('sunrise-2');

  /* step 3 — the glade: the chain's clearing is the station nearest
     the last anchor place (the gladeForStep law, pinned in unit) —
     stroll there, tap the pad: the pad is the door, the step
     completes through the very shelf the pad opens */
  const stations = (await page.evaluate(() => window.__lennyWorld?.stations()))!;
  const glade = stations
    .map((s) => ({ s, d: Math.hypot(s.x - meadow.x, s.z - meadow.z) }))
    .sort((a, b) => a.d - b.d)[0].s;
  expect(glade, 'the isle hosts its chain glade').toBeTruthy();
  await walkToWorld(page, glade.x, glade.z, 1.3);
  /* tap the pad the way a child does: find it on screen (a small look
     around if it hides past the frame edge), then tap it — the pad is
     the door, the shelf the offer, the step completes through it */
  let dir = 1;
  const ring = [[0, 0], [2.5, 0], [-2.5, 0], [0, 2.5], [0, -2.5]];
  for (let i = 0, ri = 0; i < 24 && ri < ring.length; i++) {
    const [ox, oz] = ring[ri];
    const g = await page.evaluate(([x, z]) => window.__lennyWorld!.screenOf(x!, z!), [glade.x + ox, glade.z + oz]);
    const inside = g.on && g.x > 0.04 && g.x < 0.96 && g.y > 0.04 && g.y < 0.96;
    if (inside) {
      const box = await page.locator('.world-canvas').boundingBox();
      await page.mouse.click(box!.x + g.x * box!.width, box!.y + g.y * box!.height);
      await page.waitForTimeout(900);
      const st = await page.evaluate(() => ({
        phase: window.__lennyWorld!.phase(),
        done: window.__lennyWorld!.missions().done,
      }));
      if (st.phase === 'shelf-open' || st.done.includes('sunrise-3')) break;
      ri += 1;
    } else {
      const box = await page.locator('.world-canvas').boundingBox();
      const cx = box!.x + box!.width / 2;
      const cy = box!.y + box!.height / 2;
      await page.mouse.move(cx, cy);
      await page.mouse.down();
      await page.mouse.move(cx + dir * box!.width * 0.4, cy, { steps: 9 });
      await page.mouse.up();
      await page.waitForTimeout(400);
      if (i === 8) dir = -dir;
    }
  }
  await expect
    .poll(() => page.evaluate(() => window.__lennyWorld?.missions().done ?? []), { timeout: 20_000 })
    .toContain('sunrise-3');

  /* the whole chain is done — the world says so, the diary too */
  await expect
    .poll(() => page.evaluate(() => window.__lennyWorld?.missions().done ?? []), { timeout: 10_000 })
    .toHaveLength(3);
  const diary = await page.evaluate(() => JSON.parse(localStorage.getItem('lenny-world-diary-v1') ?? '{}'));
  const days = Object.values((diary as { days: Record<string, Record<string, number | Record<string, number>>> }).days);
  const today = days[days.length - 1] as Record<string, number | Record<string, number>>;
  expect(today.missions as number).toBeGreaterThanOrEqual(3);

  /* the pad opened the clearing's shelf — close it the way a child
     does (Escape) before the walk home; the keyboard rests while a
     shelf is open */
  await expect
    .poll(() => page.evaluate(() => window.__lennyWorld?.phase()), { timeout: 10_000 })
    .toBe('shelf-open');
  await page.keyboard.press('Escape');
  await expect
    .poll(() => page.evaluate(() => window.__lennyWorld?.phase()), { timeout: 10_000 })
    .toBe('exploring');

  /* AND BACK — the journey never traps the child: a bounded walk
     toward the garden's heart must CLOSE the distance home */
  const start = (await page.evaluate(() => window.__lennyWorld?.presencePos()))!;
  const homeDist0 = Math.hypot(start.x, start.z);
  await walkToward(page, 30, 0, 56);
  const end = (await page.evaluate(() => window.__lennyWorld?.presencePos()))!;
  expect(Math.hypot(end.x, end.z)).toBeLessThan(homeDist0 - 50); /* truly homeward */

  expect(errors).toEqual([]);
});
