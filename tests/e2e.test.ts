import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type Page } from 'playwright';

const EXTENSION = fileURLToPath(new URL('..', import.meta.url));
// Long-lived public videos, unlikely to be taken down.
const [PLAYING, ...QUEUED] = ['jNQXAC9IVRw', 'dQw4w9WgXcQ', 'kJQP7kiw5Fk', '9bZkp7q19f0'];

const queueIds = (page: Page): Promise<(string | null)[]> => page.evaluate(() => {
  const panel = [...document.querySelectorAll('ytd-playlist-panel-renderer')]
    .find(p => p.querySelector('a#wc-endpoint[href*="list=TLPQ"]'));
  return [...(panel?.querySelectorAll<HTMLAnchorElement>('ytd-playlist-panel-video-renderer a#wc-endpoint') ?? [])]
    .map(a => new URL(a.href).searchParams.get('v'));
});

async function assertNotBlocked(page: Page): Promise<void> {
  const blocked = /consent\.youtube\.com/.test(page.url())
    || await page.getByText(/confirm you.re not a bot/i).count() > 0;
  assert.ok(!blocked, `Blocked by YouTube, not an extension failure: ${page.url()}`);
}

test('the queue survives a reload and is restored in order', { timeout: 120_000 }, async () => {
  const context = await chromium.launchPersistentContext(await mkdtemp(join(tmpdir(), 'yqs-')), {
    channel: 'chromium',
    headless: !process.env.HEADED,
    locale: 'en-US',
    args: [`--disable-extensions-except=${EXTENSION}`, `--load-extension=${EXTENSION}`],
  });
  const page = context.pages()[0] ?? await context.newPage();
  try {
    await page.goto(`https://www.youtube.com/watch?v=${PLAYING}`);
    await assertNotBlocked(page);
    await page.waitForSelector('ytd-app', { state: 'attached' });
    await page.waitForTimeout(4000);

    await page.evaluate(ids => window.postMessage({ yqs: 'restore', ids }, location.origin), QUEUED);
    await page.waitForFunction(n => document.querySelectorAll(
      'ytd-playlist-panel-video-renderer a#wc-endpoint[href*="list=TLPQ"]').length >= n, 4, { timeout: 40_000 });
    assert.deepEqual(await queueIds(page), [PLAYING, ...QUEUED]);
    await page.waitForTimeout(2000);

    await page.reload();
    await assertNotBlocked(page);
    await page.locator('yqs-toast button[data-yqs="restore"]').click({ timeout: 20_000 });
    await page.waitForFunction(n => document.querySelectorAll(
      'ytd-playlist-panel-video-renderer a#wc-endpoint[href*="list=TLPQ"]').length >= n, 4, { timeout: 40_000 });
    assert.deepEqual(await queueIds(page), [PLAYING, ...QUEUED]);
  } catch (error) {
    await page.screenshot({ path: 'test-results/e2e-failure.png' }).catch(() => {});
    throw error;
  } finally {
    await context.close();
  }
});
