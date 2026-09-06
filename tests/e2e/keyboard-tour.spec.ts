import { expect, test, type Page } from '@playwright/test';

/* ============================================================
 * keyboard-tour (round E, WO-08) — the whole journey with ZERO
 * mouse and ZERO touch: hero → garden (arrows walk the zone
 * cards, roving tabindex) → game → shelf (keyboard open, pick,
 * Esc) → back to the garden. A keyboard-only child can do
 * everything a pointing hand can do; this spec is the proof.
 * ============================================================ */

/* the unlock chain the tour needs: light-path finished once
   (legacy-save fallback) opens memory-hill — the exact seed shape
   garden.spec.ts pins */
const SEED = {
  firstSeen: Date.now(),
  lights: 2,
  zones: { 'light-path': { finished: 1, unlocked: true } },
};

test.beforeEach(async ({ page }) => {
  await page.addInitScript((state) => {
    localStorage.setItem('lenny-garden', JSON.stringify(state));
  }, SEED);
});

/** Walk with Tab (keyboard-only!) until the predicate holds. */
async function tabUntil(page: Page, ok: () => Promise<boolean>, max = 15): Promise<void> {
  for (let i = 0; i < max; i++) {
    if (await ok()) return;
    await page.keyboard.press('Tab');
  }
  expect(await ok(), 'the keyboard walk never reached its target').toBe(true);
}

const focusedId = (page: Page): Promise<string | null> =>
  page.evaluate(() => document.activeElement?.id ?? null);

const focusedZone = (page: Page): Promise<string | null> =>
  page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset?.zone ?? null);

test('the whole journey without a single mouse or touch event', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(String(err)));

  /* (a) hero: Tab to the start button, Enter → garden */
  await page.goto('/');
  await tabUntil(page, async () => (await focusedId(page)) === 'start-btn');
  await page.keyboard.press('Enter');
  await expect(page.locator('#garden-screen')).toBeVisible();

  /* (b) garden: the zone cards rove — one tab into the group lands
     on the FIRST card (tabindex=0), the rest carry tabindex=-1 and
     the arrows do the walking (RTL: ArrowDown = the next path stop) */
  await tabUntil(page, async () => (await focusedId(page)) === 'garden-back');
  await page.keyboard.press('Tab');
  expect(await focusedZone(page)).toBe('light-path');
  await expect(page.locator('.zone-card[data-zone="light-path"]')).toHaveAttribute('tabindex', '0');
  await expect(page.locator('.zone-card[data-zone="memory-hill"]')).toHaveAttribute('tabindex', '-1');

  /* Home/End jump honestly (stage 2: End reaches the NEW tail —
     the locked numbers square stays focusable with its honest
     נָעוּל label; the zero-mouse property survives the growth) */
  await page.keyboard.press('End');
  expect(await focusedZone(page)).toBe('numbers-square');
  await expect(page.locator('.zone-card[data-zone="numbers-square"]')).toHaveAttribute('tabindex', '0');
  await expect(page.locator('.zone-card[data-zone="numbers-square"]')).toHaveAttribute('aria-label', /נָעוּל/);
  await page.keyboard.press('Home');
  expect(await focusedZone(page)).toBe('light-path');

  /* locked gates stay IN the arrow walk — focusable, honest נָעוּל
     label, never skipped (screen readers must find them) */
  await page.keyboard.press('ArrowDown');
  expect(await focusedZone(page)).toBe('memory-hill');
  await page.keyboard.press('ArrowDown');
  expect(await focusedZone(page)).toBe('attention-stream');
  await expect(page.locator('.zone-card[data-zone="attention-stream"]')).toHaveClass(/locked/);
  await expect(page.locator('.zone-card[data-zone="attention-stream"]')).toHaveAttribute('aria-label', /נָעוּל/);
  await page.keyboard.press('ArrowUp');
  expect(await focusedZone(page)).toBe('memory-hill');

  /* Enter → the game opens */
  await page.keyboard.press('Enter');
  await expect(page.locator('#game-screen canvas')).toBeVisible();
  await expect(page.locator('#game-shelf')).toBeHidden();

  /* (c) the shelf opens from the keyboard — its accessible name is
     honest Hebrew, not an icon mystery */
  await tabUntil(page, async () => (await focusedId(page)) === 'hud-shelf');
  await expect(page.locator('#hud-shelf')).toHaveAccessibleName('מדף המשחקים של האזור');
  await page.keyboard.press('Enter');
  await expect(page.locator('#game-shelf')).toBeVisible();

  /* Tab reaches the open cards (locked ones are disabled, Tab skips
     them naturally) — Enter picks the focused card */
  await tabUntil(page, async () =>
    page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      return el?.classList.contains('shelf-card') === true && !(el as HTMLButtonElement).disabled;
    }),
  );
  const pickedSpec = await page.evaluate(() => (document.activeElement as HTMLElement)?.dataset.spec ?? null);
  expect(pickedSpec).not.toBeNull();
  await page.keyboard.press('Enter');
  await expect(page.locator('#game-shelf')).toBeHidden();
  expect(await page.evaluate(() => window.__lenny?.spec())).toBe(pickedSpec);
  await expect(page.locator('#game-screen canvas')).toBeVisible();

  /* (d) Escape closes the shelf (the round-C a11y promise, now
     keyboard-pinned): open again from the same button, Esc, gone */
  await expect(focusedId(page)).resolves.toBe('hud-shelf');
  await page.keyboard.press('Enter');
  await expect(page.locator('#game-shelf')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#game-shelf')).toBeHidden();

  /* (e) Tab to the back button, Enter → the garden again */
  await tabUntil(page, async () => (await focusedId(page)) === 'game-back');
  await page.keyboard.press('Enter');
  await expect(page.locator('#garden-screen')).toBeVisible();

  expect(errors).toEqual([]);
});
