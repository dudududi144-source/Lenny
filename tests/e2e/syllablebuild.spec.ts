import { expect, test, type Page } from '@playwright/test';

/* SyllableBuild e2e — round E (WO-05): the literacy ladder's second
   rung plays end to end. Real taps aimed through the live Arena world
   space; the bridge carries the answer key (bridge-only, as always). */

interface SyllableState {
  kind: string;
  variant: 'classic' | 'sound-swap' | 'word-merge';
  round: number;
  totalRounds: number;
  step: number;
  done: boolean;
  locked: boolean;
  word: string | null;
  steps: Array<{ target: string; order: string[] }>;
  stones: Array<{ id: string; x: number; y: number }>;
  hint: string;
}

const ENTER_VALLEY = {
  firstSeen: Date.now(),
  lights: 6,
  /* the whole walk must be open: the competence gate reads each
     prerequisite's starred finishes — a hole in the chain stays locked */
  zones: Object.fromEntries(
    ['light-path', 'memory-hill', 'attention-stream', 'thinking-forest', 'space-sky', 'words-valley'].map(
      (z) => [z, { finished: 1, unlocked: true }],
    ),
  ),
};

async function openShelfCard(page: Page, spec: string, finishes: Record<string, number> = {}): Promise<void> {
  await page.addInitScript(({ state, fin }) => {
    localStorage.setItem('lenny-garden', JSON.stringify(state));
    if (Object.keys(fin).length > 0) {
      localStorage.setItem('lenny-game-finishes-v1', JSON.stringify(fin));
    }
  }, { state: ENTER_VALLEY, fin: finishes });
  await page.goto('/');
  await page.getByRole('button', { name: /נַתְחִיל/ }).click();
  await page.locator('.zone-card[data-zone="words-valley"]').click();
  await expect(page.locator('#game-screen canvas')).toBeVisible();
  await page.locator('#hud-shelf').click();
  await expect(page.locator('#game-shelf')).toBeVisible();
  await page.locator(`.shelf-card[data-spec="${spec}"]`).click();
  await expect(page.locator('#game-shelf')).toBeHidden();
  await expect.poll(async () => (await state(page))?.kind ?? '', { timeout: 10_000 }).toBe('syllable-build');
  /* the first round deals ~1.2s after boot — wait for the answer key */
  await expect
    .poll(async () => (await state(page))?.steps?.length ?? 0, { timeout: 10_000 })
    .toBeGreaterThan(0);
  await page.waitForTimeout(300);
}

async function state(page: Page): Promise<SyllableState | null> {
  return page.evaluate(() => (window.__lenny?.sceneState() ?? null) as SyllableState | null);
}

async function tapStone(page: Page, id: string, s: SyllableState): Promise<void> {
  const stone = s.stones.find((st) => st.id === id);
  expect(stone, id).toBeTruthy();
  const { rect, design } = await page.evaluate(() => ({
    rect: window.__lenny?.canvasRect(),
    design: window.__lenny?.design,
  }));
  expect(rect).not.toBeNull();
  await page.touchscreen.tap(
    rect!.x + (stone!.x / design!.w) * rect!.width,
    rect!.y + (stone!.y / design!.h) * rect!.height,
  );
}

async function playRound(page: Page): Promise<void> {
  /* wait for a settled, buildable state: the round dealt (its answer
     key exists), its stones on screen, and no merge lock. The bridge's
     step order is the answer key. */
  await expect
    .poll(
      async () => {
        const s = await state(page);
        if (!s || s.done) return 'done';
        if (!s.steps[s.step]) return 'dealing';
        const ready = s.steps[s.step].order.every((id) => s.stones.some((st) => st.id === id));
        return ready && !s.locked ? 'ready' : 'busy';
      },
      { timeout: 20_000 },
    )
    .toBe('ready');
  const before = (await state(page))!;
  if (before.done) return;
  for (const id of before.steps[before.step].order) {
    await page.waitForTimeout(240);
    await tapStone(page, id, (await state(page))!);
  }
}

test('tier 0: a full syllable game completes and records the finish', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(String(err)));

  await openShelfCard(page, 'syllable-build-1');
  const s = (await state(page))!;
  expect(s.variant).toBe('classic');
  expect(s.steps[0].order).toHaveLength(2); /* consonant then vowel — the whole idea */
  expect(s.totalRounds).toBe(3);

  for (let i = 0; i < 3; i++) await playRound(page);

  await expect.poll(async () => (await state(page))?.done ?? false, { timeout: 20_000 }).toBe(true);
  /* the garden takes the child back after the ceremony */
  await expect(page.locator('#garden-screen')).toBeVisible({ timeout: 25_000 });
  const finishes = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('lenny-game-finishes-v1') ?? '{}'),
  );
  expect(finishes['syllable-build-1']).toBeGreaterThanOrEqual(1);
  expect(errors).toEqual([]);
});

test('sound-swap: the variant boots and a swapped build plays through', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(String(err)));

  /* tier 1 opens when a tier-0 LANGUAGE game finished ×3 (derived spine) */
  await openShelfCard(page, 'syllable-build-4', { 'language-letter-find-00': 3 });
  const s = (await state(page))!;
  expect(s.variant).toBe('sound-swap');

  await playRound(page);
  /* the build landed — the next swap round deals after the merge settles */
  await expect.poll(async () => (await state(page))?.round ?? 0, { timeout: 15_000 }).toBe(2);
  expect(errors).toEqual([]);
});

test('word-merge: two builds merge into the first read word', async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(String(err)));

  /* tiers 1..3 open (each tier's derived game finished ×3) */
  await openShelfCard(page, 'syllable-build-8', {
    'language-letter-find-00': 3,
    'language-letter-find-04': 3,
    'language-letter-find-08': 3,
  });
  const s = (await state(page))!;
  expect(s.variant).toBe('word-merge');
  expect(s.steps).toHaveLength(2);
  expect(s.word).toMatch(/\p{Script=Hebrew}/u);

  /* step 1: the bare vowel; step 2: consonant + vowel -> the word */
  await playRound(page);
  await expect.poll(async () => (await state(page))?.step ?? -1, { timeout: 15_000 }).toBe(1);
  await playRound(page);
  /* the merge moment: the round completes — the next round deals (or done) */
  await expect
    .poll(async () => (await state(page))?.round ?? 0, { timeout: 15_000 })
    .toBe(2);
  expect(errors).toEqual([]);
});
