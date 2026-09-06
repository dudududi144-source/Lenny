import { expect, test } from '@playwright/test';

test('garden map: 11 zones in path order, ribbon draws, icons inline', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(String(err)));

  await page.goto('/');
  await page.getByRole('button', { name: /נַתְחִיל/ }).click();

  /* stage 2: the numbers square is the eleventh zone */
  await expect(page.locator('.zone-card')).toHaveCount(11);
  await expect(page.locator('.zone-card[data-zone="light-path"]')).not.toHaveClass(/locked/);
  await expect(page.locator('.zone-card[data-zone="breath-pool"]')).not.toHaveClass(/locked/);
  await expect(page.locator('.zone-card[data-zone="memory-hill"]')).toHaveClass(/locked/);
  await expect(page.locator('.zone-card[data-zone="numbers-square"]')).toHaveClass(/locked/);
  await expect(page.locator('.path-ribbon path')).toHaveCount(2);
  await expect(page.locator('.zone-card[data-zone="light-path"] .zone-icon svg')).toBeVisible();
  await expect(page.locator('.zone-card[data-zone="numbers-square"] .zone-icon svg')).toBeVisible();

  /* fresh garden: light-path holds no registry games yet → ring reads 0/1 */
  await expect(page.locator('.zone-card[data-zone="light-path"] .ring-value')).toHaveText('0/1');
  /* locked zones show their honest lock hint — the ring only exists
     once unlocked (pinned in the unlock-chain-tail test below) */
  await expect(page.locator('.zone-card[data-zone="numbers-square"] .zone-lockhint')).toBeVisible();
  expect(errors).toEqual([]);
});

test('unlock chain: finishing light-path once opens memory-hill', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'lenny-garden',
      JSON.stringify({
        firstSeen: Date.now(),
        lights: 1,
        zones: { 'light-path': { finished: 1, unlocked: true } },
      }),
    );
  });
  await page.goto('/');
  await page.getByRole('button', { name: /נַתְחִיל/ }).click();

  await expect(page.locator('.zone-card[data-zone="memory-hill"]')).not.toHaveClass(/locked/);
  /* memory-hill holds 11 registry games (stage 16-B grew the band):
     memory-pairs ×3, sequence-echo ×5, sort-order ×3 */
  await expect(page.locator('.zone-card[data-zone="memory-hill"] .ring-value')).toHaveText('0/11');
  await expect(page.locator('.zone-card[data-zone="attention-stream"]')).toHaveClass(/locked/);
  /* the unlock chain's honest TAIL: the numbers square waits for
     breath-pool, not for memory-hill — finishing an earlier zone
     does not jump the queue */
  await expect(page.locator('.zone-card[data-zone="numbers-square"]')).toHaveClass(/locked/);
});

test('unlock chain tail: a starred breath-pool finish opens the numbers square', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem(
      'lenny-garden',
      JSON.stringify({
        firstSeen: Date.now(),
        lights: 5,
        zones: {
          'light-path': { finished: 1, unlocked: true },
          /* round D's competence gate: quality (starred finishes),
             legacy saves fall back to finished — both open the gate */
          'breath-pool': { finished: 2, unlocked: true, quality: 2 },
        },
      }),
    );
  });
  await page.goto('/');
  await page.getByRole('button', { name: /נַתְחִיל/ }).click();

  await expect(page.locator('.zone-card[data-zone="numbers-square"]')).not.toHaveClass(/locked/);
  /* all 16 hand-written numbers games count on the zone ring */
  await expect(page.locator('.zone-card[data-zone="numbers-square"] .ring-value')).toHaveText('0/16');
});

test('locked zone tap gives gentle feedback, never a crash', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(String(err)));

  await page.goto('/');
  await page.getByRole('button', { name: /נַתְחִיל/ }).click();
  await page.locator('.zone-card[data-zone="memory-hill"]').click();
  await expect(page.locator('#toast')).toContainText('עוֹד קְצָת');
  expect(errors).toEqual([]);
});

test('garden shows the light counter from the cognitive core', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(String(err)));

  await page.addInitScript(() => {
    localStorage.setItem(
      'lenny-garden',
      JSON.stringify({
        firstSeen: Date.now(),
        lights: 7,
        zones: { 'light-path': { finished: 1, unlocked: true } },
      }),
    );
  });
  await page.goto('/');
  await page.getByRole('button', { name: /נַתְחִיל/ }).click();
  await expect(page.locator('#light-count')).toHaveText('7');
  expect(errors).toEqual([]);
});
