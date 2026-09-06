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
 * Steering: the fox walks CAMERA-RELATIVE (WorldInput contract:
 * ArrowUp ⇒ the eye's forward, ArrowRight ⇒ its side) and the
 * follow-cam swings as the fox moves — so the spec reads the
 * camera's ACTUAL ground basis through the bridge (`camBasis`, the
 * very vectors the legs obey) EVERY round. Steering on a basis
 * inferred by walking was exactly how a walk stranded itself: the
 * calibration holds moved the fox while the camera chased it, and a
 * near-parallel pair of measurement vectors pointed anywhere.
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

/* The balloon vista (stage 13): a fox who steps on the deck rides the
   sky for 30s and lands where she took off — exactly what a child
   does, so the walk sleeps while airborne (her position IS the flight
   path; steering mid-flight reads the clouds). After wheels-down the
   world holds its own 1.8s settle; the next basis read comes fresh
   from the camera. Returns true when a ride was waited out. */
async function waitOutRide(page: Page): Promise<boolean> {
  const riding = await page.evaluate(() => window.__lennyWorld?.riding() ?? false);
  if (!riding) return false;
  await releaseWalkKeys(page);
  await expect
    .poll(() => page.evaluate(() => window.__lennyWorld?.riding() ?? false), { timeout: 45_000 })
    .toBe(false);
  await page.waitForTimeout(2_000); /* the world's own post-landing settle */
  return true;
}

type Basis = { fx: number; fz: number; rx: number; rz: number };

/* The camera's ground basis, straight from the bridge — the same
   vectors the legs obey. Always orthonormal by construction, always
   fresh (the follow-cam may swing between rounds; we never care). */
async function readBasis(page: Page): Promise<Basis> {
  return page.evaluate(() => window.__lennyWorld!.camBasis());
}

/* The world's own stroll bound (WorldLayout.TAP_STROLL_MAX, unit-
   pinned there): a ground tap farther than this is honestly ignored —
   random taps must never send the fox sprinting across a continent. */
const TAP_STROLL_MAX = 40;

async function readWalkState(page: Page, wx: number, wz: number): Promise<{ dx: number; dz: number; dist: number }> {
  return page.evaluate(([x, z]) => {
    const w = window.__lennyWorld;
    const me = w?.presencePos();
    if (!me) throw new Error('the world closed mid-journey (shell UI opened over the walk)');
    return { dx: x! - me.x, dz: z! - me.z, dist: Math.hypot(x! - me.x, z! - me.z) };
  }, [wx, wz]);
}

async function walkToWorld(
  page: Page,
  wx: number,
  wz: number,
  nearDist: number,
  maxRounds = 140,
): Promise<void> {
  let stale = 0;
  let best = Infinity;
  let detour = 0;
  let detourSign = 1;
  try {
    for (let round = 0; round < maxRounds; round++) {
      if (await waitOutRide(page)) {
        best = Infinity; /* the distance memory predates the sky */
        stale = 0;
      }
      let s = await readWalkState(page, wx, wz);
      if (s.dist <= nearDist) return;

      /* THE STROLL: a child who SEES the place turns to face it, taps
         it, and the world carries her the last stretch — the product's
         own tap errand, inside its own honest stroll bound. (Keyboard
         steering into a destination's last meters can grind against
         its local props; the stroll is the door the world itself
         opens.) */
      if (s.dist <= TAP_STROLL_MAX * 0.9) {
        let g = await page.evaluate(([x, z]) => window.__lennyWorld!.screenOf(x!, z!), [wx, wz]);
        /* turn to face the place: a small horizontal look-drag when the
           target hugs the frame's edge (a click on the very edge ray
           misses the world and orders nothing) */
        if (g.on) {
          let lookDir = 1;
          for (let look = 0; look < 6; look++) {
            if (g.x > 0.1 && g.x < 0.9) break;
            const before = Math.abs(g.x - 0.5);
            const box = await page.locator('.world-canvas').boundingBox();
            const cx = box!.x + box!.width / 2;
            const cy = box!.y + box!.height / 2;
            await page.mouse.move(cx, cy);
            await page.mouse.down();
            await page.mouse.move(cx + lookDir * box!.width * 0.35, cy, { steps: 8 });
            await page.mouse.up();
            await page.waitForTimeout(350);
            g = await page.evaluate(([x, z]) => window.__lennyWorld!.screenOf(x!, z!), [wx, wz]);
            if (Math.abs(g.x - 0.5) >= before) lookDir = -lookDir; /* that way turned away — try the other */
          }
        }
        /* the tap box also skips the screen's top band: the shell's own
           buttons (menu, parent lens) float OVER the canvas up there,
           and a click at y<0.12 clicks THEM — the lens closes the
           world mid-journey */
        if (g.on && g.x > 0.03 && g.x < 0.97 && g.y > 0.12 && g.y < 0.94) {
          const box = await page.locator('.world-canvas').boundingBox();
          await page.mouse.click(box!.x + g.x * box!.width, box!.y + g.y * box!.height);
          await page.waitForTimeout(400);
          const after = await page.evaluate(() => ({
            errand: window.__lennyWorld!.errand(),
            phase: window.__lennyWorld!.phase(),
          }));
          if (after.errand || after.phase === 'shelf-open') {
            let still = 0;
            let strollBest = s.dist;
            for (let wait = 0; wait < 40; wait++) {
              await page.waitForTimeout(500);
              if (await waitOutRide(page)) break;
              s = await readWalkState(page, wx, wz);
              if (s.dist <= nearDist) return;
              const phase = await page.evaluate(() => window.__lennyWorld!.phase());
              if (phase === 'shelf-open') return; /* a pad tap opened the door */
              const errand = await page.evaluate(() => window.__lennyWorld!.errand());
              if (!errand) break; /* the stroll ended (rim arrival or an ignored tap) — steer again */
              if (s.dist < strollBest - 0.5) { strollBest = s.dist; still = 0; }
              else if (++still >= 8) break; /* the errand grinds in place — steer again */
            }
            continue;
          }
          /* the tap landed on nothing pickable — steer this round */
        }
      }

      /* progress watchdog: two rounds without closing the gap means a
         TERRAIN BLOCKER between here and there — side-step around it,
         the way a child naturally skirts a rock instead of leaning
         into it. (The heading itself is never stale: it is re-read
         from the camera every round.) */
      if (s.dist < best - 1) { best = s.dist; stale = 0; }
      else if (++stale >= 2) {
        detour = detour <= 0 ? 4 : 0;
        if (detour === 4) detourSign = -detourSign;
        stale = 0;
      }

      const b = await readBasis(page);
      const fwd = s.dx * b.fx + s.dz * b.fz;
      const side = s.dx * b.rx + s.dz * b.rz;
      for (const k of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) {
        await page.keyboard.up(k).catch(() => undefined);
      }
      if (detour > 0) {
        /* the sidestep: pure lateral, no forward lean — first toward
           the goal's own side, then the other way if that cliffed too */
        detour -= 1;
        await page.keyboard.down(detourSign * side >= 0 ? 'ArrowRight' : 'ArrowLeft');
      } else {
        await page.keyboard.down(fwd >= 0 ? 'ArrowUp' : 'ArrowDown');
        await page.keyboard.down(side >= 0 ? 'ArrowRight' : 'ArrowLeft');
      }
      /* the legs take their time (MAX_WALK_SPEED is a child's jog): far
         rounds hold longer (the basis is re-read every round — a long
         hold cannot drift), near rounds take fine steps */
      await page.waitForTimeout(s.dist > 50 ? 800 : Math.round(Math.min(300, Math.max(90, s.dist * 3))));
      for (const k of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) {
        await page.keyboard.up(k).catch(() => undefined);
      }
      await page.waitForTimeout(120); /* let the glide settle before the next read */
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
  let stale = 0;
  let best = Infinity;
  let detour = 0;
  let detourSign = 1;
  try {
    for (let round = 0; round < rounds; round++) {
      if (await waitOutRide(page)) {
        best = Infinity; /* the distance memory predates the sky */
        stale = 0;
      }
      const s = await page.evaluate(([x, z]) => {
        const me = window.__lennyWorld!.presencePos()!;
        return { dx: x! - me.x, dz: z! - me.z, dist: Math.hypot(x! - me.x, z! - me.z) };
      }, [wx, wz]);
      if (s.dist < best - 1) { best = s.dist; stale = 0; }
      else if (++stale >= 2) {
        detour = detour <= 0 ? 4 : 0;
        if (detour === 4) detourSign = -detourSign;
        stale = 0;
      }
      const b = await readBasis(page);
      const fwd = s.dx * b.fx + s.dz * b.fz;
      const side = s.dx * b.rx + s.dz * b.rz;
      for (const k of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) {
        await page.keyboard.up(k).catch(() => undefined);
      }
      if (detour > 0) {
        detour -= 1;
        await page.keyboard.down(detourSign * side >= 0 ? 'ArrowRight' : 'ArrowLeft');
      } else {
        await page.keyboard.down(fwd >= 0 ? 'ArrowUp' : 'ArrowDown');
        await page.keyboard.down(side >= 0 ? 'ArrowRight' : 'ArrowLeft');
      }
      await page.waitForTimeout(s.dist > 50 ? 800 : Math.round(Math.min(300, Math.max(90, s.dist * 3))));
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
  /* the journey crosses a continent at a child's jog — 15 minutes of
     honest walking, taps and strolls (CI's 2-CPU GL is the slow end) */
  test.setTimeout(900_000);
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
    /* the same top-band guard as the stroll: the shell's buttons float
       over the canvas' upper edge — never click there */
    const inside = g.on && g.x > 0.04 && g.x < 0.96 && g.y > 0.12 && g.y < 0.96;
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
