import { expect, test, type Page } from '@playwright/test';

/* ============================================================
 * numbers.spec — stage 2 (§12.5 2.4): the numbers square plays.
 *
 * The lantern number line, end to end, through the REAL tap path:
 * the read-only window.__lenny bridge carries the answer key
 * (bridge-only, as everywhere), the taps go through the live
 * Arena world space. Three journeys:
 *   1. tier 0 plays to completion and records the finish
 *   2. tier 2 'compositions' joins two small quantities
 *   3. tier 3 'neighbors' finds the dark house between two lit ones
 * No timers, no hurry — the game's own pacing is the test's pacing.
 * ============================================================ */

interface NumberLineState {
  kind: string;
  variant: 'classic' | 'compositions' | 'neighbors';
  round: number;
  totalRounds: number;
  max: number;
  cue: string;
  answer: number | null;
  hidden: number[];
  dark: number[];
  misses: number;
  locked: boolean;
  done: boolean;
  posts: Array<{ n: number; x: number; y: number; lit: boolean }>;
}

const OPEN_SQUARE = {
  firstSeen: Date.now(),
  lights: 5,
  /* the competence gate: a starred breath-pool finish opens the
     numbers square (garden.spec pins the chain's tail) */
  zones: {
    'light-path': { finished: 1, unlocked: true },
    'breath-pool': { finished: 2, unlocked: true, quality: 2 },
  },
};

function seedDda(skill: number): string {
  return JSON.stringify({ 'numbers-square': { skill, streak: 0, rounds: 0, frustration: 0 } });
}

async function state(page: Page): Promise<NumberLineState | null> {
  return page.evaluate(() => (window.__lenny?.sceneState() ?? null) as NumberLineState | null);
}

async function openNumberLine(
  page: Page,
  opts: { skill?: number; finishes?: Record<string, number> } = {},
): Promise<void> {
  await page.addInitScript(({ garden, dda, fin }) => {
    localStorage.setItem('lenny-garden', JSON.stringify(garden));
    localStorage.setItem('lenny-dda-v1', dda);
    if (Object.keys(fin).length > 0) {
      localStorage.setItem('lenny-game-finishes-v1', JSON.stringify(fin));
    }
  }, { garden: OPEN_SQUARE, dda: seedDda(opts.skill ?? 0), fin: opts.finishes ?? {} });
  await page.goto('/');
  await page.getByRole('button', { name: /נַתְחִיל/ }).click();
  await page.locator('.zone-card[data-zone="numbers-square"]').click();
  await expect(page.locator('#game-screen canvas')).toBeVisible();
  /* the scene bridge must be live before the first tap */
  await expect.poll(async () => (await state(page))?.kind ?? '', { timeout: 10_000 }).toBe('number-line');
  /* the first round deals ~1.2s after boot — wait for the line itself */
  await expect
    .poll(async () => (await state(page))?.posts?.length ?? 0, { timeout: 10_000 })
    .toBeGreaterThan(0);
  await page.waitForTimeout(300);
}

async function tapPost(page: Page, n: number, s: NumberLineState): Promise<void> {
  const post = s.posts.find((p) => p.n === n);
  expect(post, `post ${n} on screen`).toBeTruthy();
  const { rect, design } = await page.evaluate(() => ({
    rect: window.__lenny?.canvasRect(),
    design: window.__lenny?.design,
  }));
  expect(rect).not.toBeNull();
  await page.touchscreen.tap(
    rect!.x + (post!.x / design!.w) * rect!.width,
    rect!.y + (post!.y / design!.h) * rect!.height,
  );
}

/** Play one round: wait for THAT round's fresh deal, tap the right post.
 *  The round guard matters — right after a hit the scene keeps the old
 *  answer key visible through its celebration window, and a tap there
 *  is honestly swallowed (transitioning). Waiting for the round number
 *  is the same patience a child naturally has. */
async function playRound(page: Page, round: number): Promise<void> {
  await expect
    .poll(
      async () => {
        const s = await state(page);
        if (!s || s.done) return 'done';
        if (s.round !== round || s.locked) return 'celebrating';
        return s.answer !== null && s.posts.length === s.max ? 'ready' : 'dealing';
      },
      { timeout: 20_000 },
    )
    .toBe('ready');
  const s = (await state(page))!;
  if (s.done) return;
  await tapPost(page, s.answer as number, s);
}

test('tier 0: a full classic game completes and records the finish', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(String(err)));

  await openNumberLine(page);
  const first = (await state(page))!;
  expect(first.variant).toBe('classic');
  expect(first.max).toBe(10);
  expect(first.totalRounds).toBe(3);
  expect(first.hidden).toEqual([]); /* tier 0 shows every label */
  expect(first.cue).toMatch(/אֵיפֹה גָּר \d+\?/);

  for (let round = 1; round <= 3; round++) await playRound(page, round);

  await expect.poll(async () => (await state(page))?.done ?? false, { timeout: 20_000 }).toBe(true);
  /* every tap found its house — no miss ever needed the hint ladder */
  expect((await state(page))?.misses).toBe(0);

  /* the garden takes the child back after the ceremony, progress recorded */
  await expect(page.locator('#garden-screen')).toBeVisible({ timeout: 25_000 });
  const finishes = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('lenny-game-finishes-v1') ?? '{}'),
  );
  expect(finishes['number-line-1']).toBeGreaterThanOrEqual(1);
  const garden = await page.evaluate(() => window.__lenny!.garden());
  expect(garden.zones['numbers-square']?.finished ?? garden.finished?.['numbers-square'] ?? 0).toBeGreaterThan(0);

  /* the taps were reported as honest attempts on the numbers ladder */
  const signals = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('lenny-signals-v1') ?? '{"events":[]}'),
  );
  const attempts = (signals.events as Array<{ kind: string; skill: string }>).filter(
    (e) => e.kind === 'attempt' && e.skill === 'numbers.sequence',
  );
  expect(attempts.length).toBeGreaterThanOrEqual(3);
  expect(errors).toEqual([]);
});

test('tier 2 compositions: the answer is the SUM of the two cue parts', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(String(err)));

  /* tiers 1-2 open: the tier-0 and tier-1 seeds finished ×3 */
  await openNumberLine(page, {
    skill: 0.55,
    finishes: { 'number-line-1': 3, 'number-line-3': 3 },
  });
  const s = (await state(page))!;
  expect(s.variant).toBe('compositions');
  expect(s.max).toBe(20); /* the long line at tier 2 */

  /* the cue asks "אֵיפֹה גָּר a+b?" — the answer post IS the sum */
  const m = s.cue.match(/(\d+)\s*\+\s*(\d+)/);
  expect(m, `cue carries a sum: ${s.cue}`).not.toBeNull();
  expect(s.answer).toBe(Number(m![1]) + Number(m![2]));
  expect(s.answer).toBeLessThanOrEqual(20);

  await playRound(page, 1);
  /* the join landed — the next composition round deals */
  await expect.poll(async () => (await state(page))?.round ?? 0, { timeout: 15_000 }).toBe(2);
  expect(errors).toEqual([]);
});

test('tier 3 neighbors: the dark unlabeled house between the two cue numbers', async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(String(err)));

  /* tiers 1-3 open: one seed per tier finished ×3 */
  await openNumberLine(page, {
    skill: 0.8,
    finishes: { 'number-line-1': 3, 'number-line-3': 3, 'number-line-5': 3 },
  });
  const s = (await state(page))!;
  expect(s.variant).toBe('neighbors');
  expect(s.max).toBe(20);

  /* the cue names the two lit neighbors; the answer lives between them,
     dark AND unlabeled (hidden = [answer]) */
  const nums = [...s.cue.matchAll(/(\d+)/g)].map((x) => Number(x[1]));
  expect(nums).toHaveLength(2);
  expect(nums[1] - nums[0]).toBe(2);
  expect(s.answer).toBe(nums[0] + 1);
  expect(s.hidden).toEqual([s.answer]);
  expect(s.dark).toContain(s.answer);
  /* the neighbors themselves stay lit — they are the honest anchors */
  expect(s.dark).not.toContain(nums[0]);
  expect(s.dark).not.toContain(nums[1]);

  await tapPost(page, s.answer as number, s);
  await expect.poll(async () => (await state(page))?.round ?? 0, { timeout: 15_000 }).toBe(2);
  expect(errors).toEqual([]);
});
