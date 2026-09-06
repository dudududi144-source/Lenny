import { expect, test, type Page } from '@playwright/test';
import * as fs from 'node:fs';

/* stage 3.1 e2e — "מצב-מחקר": the ONE documented export exception.
   Consent-gated behind the parent gate, default OFF, aggregates-only,
   and the only thing that ever leaves the device is the parent's own
   download. Additive contracts — the parentlens.spec.ts pins stay
   untouched (no .parent-title, no .parent-zone-row, no חזרה here). */

const SEEDED_ZONES: Record<string, { finished: number; unlocked: boolean; quality?: number }> = {
  'light-path': { finished: 3, unlocked: true, quality: 2 },
  'memory-hill': { finished: 1, unlocked: true },
};

async function openDashboard(page: Page): Promise<void> {
  await page.goto('/');
  await page.getByRole('button', { name: /נַתְחִיל/ }).click();
  await page.locator('#garden-parent-link').click();
  await page.locator('.parent-hold').dispatchEvent('pointerdown');
  await expect(page.locator('.parent-dashboard')).toBeVisible({ timeout: 5000 });
}

test('research card: closed by default, consent opens the export, the file is aggregates-only', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(String(err)));

  const now = Date.now();
  await page.addInitScript((seed) => {
    localStorage.setItem('lenny-garden', JSON.stringify(seed.garden));
    localStorage.setItem('lenny-signals-v1', JSON.stringify(seed.signals));
    localStorage.setItem('lenny-name', seed.name);
  }, {
    garden: {
      firstSeen: now - 6 * 86_400_000,
      lights: 5,
      zones: SEEDED_ZONES,
      finished: { 'light-path': 3, 'memory-hill': 1 },
    },
    signals: {
      events: [
        { t: now, kind: 'attempt', skill: 'memory.pairs', detail: 'correct', reactionMs: 2100 },
        { t: now - 5000, kind: 'attempt', skill: 'memory.pairs', detail: 'wrong' },
        { t: now - 6000, kind: 'error-type', skill: 'memory.pairs', detail: 'near-miss-same-suit' },
      ],
      correctSkills: { 'memory.pairs': 1 },
    },
    name: 'נִירִים',
  });

  await openDashboard(page);

  /* default OFF — the button is born disabled */
  const card = page.locator('#research-card');
  await expect(card).toBeVisible();
  const checkbox = page.locator('#research-consent');
  const button = page.locator('#research-export');
  await expect(checkbox).not.toBeChecked();
  await expect(button).toBeDisabled();
  await expect(page.locator('#research-state')).toContainText('סָגוּר');

  /* consent is the only key */
  await checkbox.check();
  await expect(button).toBeEnabled();
  await expect(page.locator('#research-state')).toContainText('הַהַסְכָּמָה רְשׁוּמָה');
  const consentDay = await page.evaluate(() => localStorage.getItem('lenny-research-consent'));
  expect(consentDay).toMatch(/^\d{4}-\d{2}-\d{2}$/);

  /* the download: ONE local blob, aggregates only */
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    button.click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^lenny-research-[0-9a-f]{12}\.json$/);
  const path = await download.path();
  const raw = fs.readFileSync(path!, 'utf8');
  const parsed = JSON.parse(raw) as Record<string, unknown>;

  expect(parsed['schema']).toBe('lenny-research-aggregates/1');
  expect(String(parsed['childId'])).toMatch(/^[0-9a-f]{12}$/);
  /* the child's name NEVER travels */
  expect('name' in parsed).toBe(false);
  expect(raw.includes('נִירִים')).toBe(false);
  /* no raw event stream — counts only */
  expect(/"t":\s*\d+/.test(raw)).toBe(false);
  const signals = parsed['signals'] as Record<string, unknown>;
  expect(signals['eventsTotal']).toBe(3);
  expect((signals['byKind'] as Record<string, number>)['attempt']).toBe(2);
  const zones = (parsed['garden'] as Record<string, unknown>)['zones'] as Record<string, Record<string, unknown>>;
  expect(zones['light-path']['finished']).toBe(3);
  expect(zones['light-path']['quality']).toBe(2);

  /* revoking kills the consent AND the pseudonym */
  await checkbox.uncheck();
  await expect(button).toBeDisabled();
  expect(await page.evaluate(() => localStorage.getItem('lenny-research-consent'))).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem('lenny-research-child-id'))).toBeNull();

  expect(errors).toEqual([]);
});

test('a fresh garden still sees the card — consent-first, honest empty aggregates', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(String(err)));

  await openDashboard(page);

  await expect(page.locator('.parent-empty')).toBeVisible(); /* the gentle empty state stays */
  await expect(page.locator('#research-card')).toBeVisible();
  await expect(page.locator('#research-export')).toBeDisabled();

  /* with consent, even an empty garden exports honestly */
  await page.locator('#research-consent').check();
  await expect(page.locator('#research-export')).toBeEnabled();
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('#research-export').click(),
  ]);
  const path = await download.path();
  const parsed = JSON.parse(fs.readFileSync(path!, 'utf8')) as { garden: { zones: Record<string, unknown>; lights: number } };
  expect(parsed.garden.zones).toEqual({});
  expect(parsed.garden.lights).toBe(0);

  expect(errors).toEqual([]);
});
