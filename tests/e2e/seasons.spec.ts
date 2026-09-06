import { expect, test, type Page } from '@playwright/test';
import { phaseForHour } from '../../src/content/dayCycle';
import { SEASON_GARDEN, SEASON_NAMES, seasonLine, type Season } from '../../src/content/seasons';
import { festivalForDate, festivalGreeting, festivalPlaceForWeek } from '../../src/content/seasonJourney';
import { paletteForPhaseAndSeason } from '../../src/world/WorldSky';

/* stage 2.2 — the seasons: the garden and the world wear the year,
   and the festival of the week always returns.
 *
 *   - the season override (lenny-season-override — the exact guarded
 *     pattern of lenny-hour-override) makes BOTH worlds deterministic:
 *     the classic map shows data-season + its CSS custom properties,
 *     the 3D world reports its season and the blended sky's top color
 *     through the read-only bridge — which must equal what the pure
 *     model (WorldSky.paletteForPhaseAndSeason) computes here, in the
 *     spec, from the same hour + season.
 *   - the festival place is deterministic in the ISO week: a FIXED
 *     date (Playwright clock) must dress the same landmark the pure
 *     pick names — and walking there greets the child and says the
 *     always-returns promise (no-FOMO, verbatim in the bubble).
 *
 * All reads go through the bridge / DOM attributes / localStorage —
 * never pixels.
 */

const SEASONS: Season[] = ['spring', 'summer', 'autumn', 'winter'];

/** The classic garden, with the season + midday pinned. */
async function openGarden(page: Page, season: Season): Promise<void> {
  await page.addInitScript((s) => {
    localStorage.setItem('lenny-season-override', s);
    localStorage.setItem('lenny-hour-override', '12');
  }, season);
  await page.goto('/');
  await page.getByRole('button', { name: /נַתְחִיל/ }).click();
  await expect(page.locator('#garden-screen')).toBeVisible();
}

/** The 3D world, with the season + midday pinned (the e2e recipe). */
async function openWorld(page: Page, season: Season): Promise<void> {
  await page.addInitScript((s) => {
    localStorage.setItem('lenny-season-override', s);
    localStorage.setItem('lenny-hour-override', '12');
    localStorage.setItem('lenny-garden-mode', 'world');
    localStorage.setItem('lenny-world-onboarded', '1');
    /* CI's software-GL walks are held open, never mistaken for distress */
    localStorage.setItem('lenny-world-hold', '1');
  }, season);
  await page.goto('/');
  await page.getByRole('button', { name: /נַתְחִיל/ }).click();
  await expect(page.locator('.world-canvas')).toBeVisible({ timeout: 20000 });
  await page.waitForFunction(() => window.__lennyWorld?.phase() === 'exploring', null, { timeout: 25000 });
}

/* ---------- the classic garden wears the season ---------- */

for (const season of SEASONS) {
  test(`garden in ${season}: data-season, the season's CSS vars, and its niqqud line`, async ({ page }) => {
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(String(err)));

    await openGarden(page, season);

    await expect(page.locator('#garden-screen')).toHaveAttribute('data-season', season);
    await expect(page.locator('#garden-season')).toHaveText(seasonLine(season));

    /* the season's custom properties ride the map wrapper — read the
       exact strings the app set (the same values the unit pins) */
    const vars = await page.evaluate(() => {
      const el = document.getElementById('garden-screen')!;
      return {
        veil: el.style.getPropertyValue('--season-veil'),
        accent: el.style.getPropertyValue('--season-accent'),
        soil: el.style.getPropertyValue('--season-soil'),
      };
    });
    expect(vars.veil).toBe(SEASON_GARDEN[season].veil);
    expect(vars.accent).toBe(SEASON_GARDEN[season].accent);
    expect(vars.soil).toBe(SEASON_GARDEN[season].soil);

    /* the veil is a real, painted layer behind the cards */
    await expect(page.locator('#garden-screen .season-veil')).toHaveCount(1);
    expect(errors).toEqual([]);
  });
}

/* ---------- the 3D world dresses the season into the sky ---------- */

for (const season of SEASONS) {
  test(`world in ${season}: bridge season + the exact blended sky the model paints`, async ({ page }) => {
    test.setTimeout(120_000); /* a full engine boot on CI's software GL */
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(String(err)));

    await openWorld(page, season);

    await expect
      .poll(() => page.evaluate(() => window.__lennyWorld?.season() ?? null))
      .toBe(season);

    /* the sky's top color must be EXACTLY what the pure model says for
       this hour + season — the app applies the model, nothing else */
    const expectedTint = paletteForPhaseAndSeason(phaseForHour(12), season).skyTop;
    await expect
      .poll(() => page.evaluate(() => window.__lennyWorld?.skyTint() ?? null))
      .toBe(expectedTint);
    /* a different season would have painted a different sky —
       (the winter iteration compares winter to itself; the model
       pins its own distinctness in unit, so this only guards the
       other three) */
    if (season !== 'winter') {
      expect(expectedTint).not.toBe(paletteForPhaseAndSeason(phaseForHour(12), 'winter').skyTop);
    }
    expect(errors).toEqual([]);
  });
}

/* ---------- the festival of the week: deterministic, and it returns ---------- */

test('the festival place is deterministic for a fixed date', async ({ page }) => {
  test.setTimeout(120_000);
  /* a fixed Wednesday in ISO week 2026-W05 — the pure pick names ONE
     landmark; the world must dress exactly that place */
  await page.clock.setFixedTime(new Date(2026, 0, 28, 10, 0, 0));
  const expected = festivalForDate(new Date(2026, 0, 28, 10, 0, 0));
  expect(expected.week).toBe('2026-W05');
  expect(expected.place).toBe(festivalPlaceForWeek('2026-W05'));

  await openWorld(page, 'summer');

  await expect
    .poll(() => page.evaluate(() => window.__lennyWorld?.festival() ?? null))
    .toEqual({ week: expected.week, place: expected.place, visited: false });

  /* the same date dresses the same place again — a fresh boot, a
     same festival (the festival is a PLACE, not an expiring event) */
  await page.reload();
  await page.getByRole('button', { name: /נַתְחִיל/ }).click();
  await page.waitForFunction(() => window.__lennyWorld?.phase() === 'exploring', null, { timeout: 25000 });
  await expect
    .poll(() => page.evaluate(() => window.__lennyWorld?.festival() ?? null))
    .toEqual({ week: expected.week, place: expected.place, visited: false });
});

test('arriving at the festival greets the child and promises the return (no-FOMO)', async ({ page }) => {
  test.setTimeout(300_000); /* the proven short walk (big-tree) + engine boot */
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(String(err)));

  /* the same fixed week — its festival place is big-tree, near spawn
     (stage 2: the rotation shifted with the +7 sunrise places, W05) */
  await page.clock.setFixedTime(new Date(2026, 0, 28, 10, 0, 0));
  await openWorld(page, 'summer');
  const festival = await page.evaluate(() => window.__lennyWorld?.festival() ?? null);
  expect(festival).toEqual({ week: '2026-W05', place: 'big-tree', visited: false });

  /* walk to the festival's keep rim (the world-landmarks recipe) */
  const target = (await page.evaluate(() => window.__lennyWorld?.landmarks()))!.find(
    (l) => l.id === 'big-tree',
  )!;
  let orbitDir = 1;
  let orbitMiss = 0;
  let orbitBudget = 16;
  const releaseKeys = async (): Promise<void> => {
    for (const k of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) {
      await page.keyboard.up(k).catch(() => undefined);
    }
  };
  try {
    for (let round = 0; round < 260; round++) {
      const steer = await page.evaluate(([x, z]) => {
        const w = window.__lennyWorld!;
        const me = w.presencePos()!;
        const f = w.screenOf(me.x, me.z) ?? { x: 0.5, y: 0.55, on: true };
        const t = w.screenOf(x!, z!);
        if (!t) return null;
        return { on: t.on, dx: t.x - f.x, dy: t.y - f.y, dist: Math.hypot(x! - me.x, z! - me.z) };
      }, [target.x, target.z]);
      if (!steer) throw new Error('world bridge gone');
      if (steer.dist <= target.keep + 0.75) break;
      if (!steer.on && orbitBudget > 0) {
        const box = await page.locator('.world-canvas').boundingBox();
        const cx = box!.x + box!.width / 2;
        const cy = box!.y + box!.height / 2;
        await page.mouse.move(cx, cy);
        await page.mouse.down();
        await page.mouse.move(cx + orbitDir * (box!.width * 0.4), cy, { steps: 9 });
        await page.mouse.up();
        orbitBudget -= 1;
        orbitMiss += 1;
        if (orbitMiss >= 6) {
          orbitDir = -orbitDir;
          orbitMiss = 0;
        }
        continue;
      }
      orbitMiss = 0;
      await releaseKeys();
      if (steer.dx > 0.06) await page.keyboard.down('ArrowRight');
      else if (steer.dx < -0.06) await page.keyboard.down('ArrowLeft');
      await page.keyboard.down('ArrowUp');
      await page.waitForTimeout(Math.round(Math.min(360, Math.max(120, steer.dist * 80))));
      await releaseKeys();
    }
    await releaseKeys();
  } finally {
    await releaseKeys();
  }

  /* the first hello names the festival and the place */
  const greeting = festivalGreeting(false, 'הָעֵץ הַגָּדוֹל');
  await expect(page.locator('#lenny-bubble .lenny-bubble-text')).toHaveText(greeting, { timeout: 10000 });

  /* and the always-returns promise follows — the no-FOMO line,
     verbatim, visible for real (the charter's ~2.5s floor) */
  await expect
    .poll(async () => page.locator('#lenny-bubble .lenny-bubble-text').textContent(), { timeout: 10000 })
    .toContain('הַפֶּסְטִיבָל תָּמִיד חוֹזֵר');

  /* the visit note: this week, this place, greeted — and NOTHING
     else (no count, no streak: the schema is the promise) */
  await expect
    .poll(() => page.evaluate(() => window.__lennyWorld?.festival() ?? null))
    .toEqual({ week: '2026-W05', place: 'big-tree', visited: true });
  const raw = await page.evaluate(() => localStorage.getItem('lenny-world-festival-v1'));
  expect(JSON.parse(raw!)).toEqual({ week: '2026-W05', place: 'big-tree', visited: true });

  /* one diary line, on the first visit only (the parent's lens sees
     the festival too) */
  const diary = await page.evaluate(() => localStorage.getItem('lenny-world-diary-v1'));
  const today = Object.values(JSON.parse(diary!).days)[0] as { zones: Record<string, number> };
  expect(today.zones['פֶּסְטִיבָל']).toBe(1);
  expect(errors).toEqual([]);
});
