import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { type BrowserContext, chromium, type Page } from 'playwright';
import type { SavedQueue, Settings } from '../src/queue.ts';

const EXTENSION = fileURLToPath(new URL('..', import.meta.url)).replace(
  /\/$/,
  '',
);

// Long-lived public videos, unlikely to be taken down.
const [PLAYING, ...QUEUED] = [
  'jNQXAC9IVRw',
  'dQw4w9WgXcQ',
  'kJQP7kiw5Fk',
  '9bZkp7q19f0',
];

const OTHER = 'M7lc1UVf-VE';

// Chrome derives an unpacked extension's id from its path.
const extensionId = createHash('sha256')
  .update(EXTENSION)
  .digest('hex')
  .slice(0, 32)
  .replace(/./g, (c) => String.fromCharCode(97 + parseInt(c, 16)));

async function withBrowser(
  run: (page: Page, context: BrowserContext) => Promise<void>,
): Promise<void> {
  const context = await chromium.launchPersistentContext(
    await mkdtemp(join(tmpdir(), 'yqs-')),
    {
      channel: 'chromium',
      headless: !process.env.HEADED,
      locale: 'en-US',
      args: [
        `--disable-extensions-except=${EXTENSION}`,
        `--load-extension=${EXTENSION}`,
      ],
    },
  );
  // Skips the EU cookie consent screen, as if "Reject all" had been clicked.
  await context.addCookies([
    { name: 'SOCS', value: 'CAI', domain: '.youtube.com', path: '/' },
  ]);
  const page = context.pages()[0] ?? (await context.newPage());
  try {
    await run(page, context);
  } catch (error) {
    await page
      .screenshot({ path: 'test-results/e2e-failure.png' })
      .catch(() => {});
    throw error;
  } finally {
    await context.close();
  }
}

async function open(page: Page, url: string): Promise<void> {
  await page.goto(url);
  const blocked =
    /consent\.youtube\.com/.test(page.url()) ||
    (await page.getByText(/confirm you.re not a bot/i).count()) > 0;
  assert.ok(
    !blocked,
    `Blocked by YouTube, not an extension failure: ${page.url()}`,
  );
  await page.waitForSelector('ytd-app', { state: 'attached' });
  await page.waitForTimeout(4000);
}

const playerQueue = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const player = document.querySelector('#movie_player') as
      | (Element & { getPlaylist?: () => string[] | null })
      | null;
    return player?.getPlaylist?.() ?? [];
  });

const waitForQueueLength = (page: Page, length: number): Promise<unknown> =>
  page.waitForFunction(
    (n) => {
      const player = document.querySelector('#movie_player') as
        | (Element & { getPlaylist?: () => string[] | null })
        | null;
      return (player?.getPlaylist?.()?.length ?? 0) >= n;
    },
    length,
    { timeout: 40_000 },
  );

// Sends the same command as the "Add to queue" item of a thumbnail's menu.
const addFromMenu = (page: Page, id: string): Promise<void> =>
  page.evaluate((videoId) => {
    const app = document.querySelector('ytd-app');
    app?.dispatchEvent(
      new CustomEvent('yt-action', {
        bubbles: true,
        composed: true,
        detail: {
          actionName: 'yt-service-request',
          args: [
            app,
            {
              signalServiceEndpoint: {
                signal: 'CLIENT_SIGNAL',
                actions: [
                  {
                    addToPlaylistCommand: {
                      openMiniplayer: true,
                      videoId,
                      videoIds: [videoId],
                      listType: 'PLAYLIST_EDIT_LIST_TYPE_QUEUE',
                      onCreateListCommand: {
                        commandMetadata: {
                          webCommandMetadata: {
                            sendPost: true,
                            apiUrl: '/youtubei/v1/playlist/create',
                          },
                        },
                        createPlaylistServiceEndpoint: {
                          videoIds: [videoId],
                          params: 'CAQ%3D',
                        },
                      },
                    },
                  },
                ],
              },
            },
          ],
          returnValue: [],
        },
      }),
    );
  }, id);

async function savedQueues(context: BrowserContext): Promise<SavedQueue[]> {
  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${extensionId}/popup/popup.html`);
  const stored = await popup.evaluate(() => chrome.storage.local.get('queues'));
  await popup.close();
  return (stored.queues ?? []) as SavedQueue[];
}

test(
  'the queue survives a reload and is restored in order',
  { timeout: 120_000 },
  () =>
    withBrowser(async (page) => {
      await open(page, `https://www.youtube.com/watch?v=${PLAYING}`);
      await page.evaluate(
        (ids) => window.postMessage({ yqs: 'restore', ids }, location.origin),
        QUEUED,
      );
      await waitForQueueLength(page, 4);
      assert.deepEqual(await playerQueue(page), [PLAYING, ...QUEUED]);
      await page.waitForTimeout(2000);

      await page.reload();
      await page
        .locator('yqs-toast button[data-yqs="restore"]')
        .click({ timeout: 20_000 });
      await waitForQueueLength(page, 4);
      assert.deepEqual(await playerQueue(page), [PLAYING, ...QUEUED]);
    }),
);

test(
  'a queue started from search, in the closed miniplayer, is saved',
  { timeout: 120_000 },
  () =>
    withBrowser(async (page, context) => {
      await open(
        page,
        'https://www.youtube.com/results?search_query=me+at+the+zoo',
      );
      for (const [n, id] of QUEUED.slice(0, 2).entries()) {
        await addFromMenu(page, id);
        await waitForQueueLength(page, n + 1);
      }
      await page.waitForTimeout(2000);

      const [saved] = await savedQueues(context);
      assert.deepEqual(
        saved?.items.map((i) => i.id),
        await playerQueue(page),
      );
    }),
);

const nextVideo = (page: Page): Promise<void> =>
  page.evaluate(() =>
    (
      document.querySelector('#movie_player') as Element & { nextVideo(): void }
    ).nextVideo(),
  );

async function setSettings(
  context: BrowserContext,
  settings: Settings,
): Promise<void> {
  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${extensionId}/popup/popup.html`);
  await popup.evaluate(
    (s) => chrome.storage.local.set({ settings: s }),
    settings,
  );
  await popup.close();
}

test(
  'the in-page button restores the whole queue where it was left',
  { timeout: 150_000 },
  () =>
    withBrowser(async (page) => {
      await open(page, `https://www.youtube.com/watch?v=${PLAYING}`);
      await page.evaluate(
        (ids) => window.postMessage({ yqs: 'restore', ids }, location.origin),
        QUEUED,
      );
      await waitForQueueLength(page, 4);
      await nextVideo(page);
      await page.waitForURL(new RegExp(`v=${QUEUED[0]}`));
      await page.waitForTimeout(3000);

      await open(page, `https://www.youtube.com/watch?v=${OTHER}`);
      await page
        .locator('yqs-restore button[data-yqs="restore-latest"]')
        .click({ timeout: 20_000 });
      await page.waitForURL(new RegExp(`v=${PLAYING}`));
      await waitForQueueLength(page, 4);
      await page.waitForURL(new RegExp(`v=${QUEUED[0]}`));
      assert.deepEqual(await playerQueue(page), [PLAYING, ...QUEUED]);
    }),
);

test('only what is left is restored when set so', { timeout: 120_000 }, () =>
  withBrowser(async (page, context) => {
    await setSettings(context, { showButton: true, restore: 'remaining' });
    await open(page, `https://www.youtube.com/watch?v=${PLAYING}`);
    await page.evaluate(
      (ids) => window.postMessage({ yqs: 'restore', ids }, location.origin),
      QUEUED,
    );
    await waitForQueueLength(page, 4);
    await page.waitForTimeout(2000);

    await open(page, `https://www.youtube.com/watch?v=${OTHER}`);
    await page
      .locator('yqs-restore button[data-yqs="restore-latest"]')
      .click({ timeout: 20_000 });
    await waitForQueueLength(page, 5);
    assert.deepEqual(await playerQueue(page), [OTHER, PLAYING, ...QUEUED]);
  }),
);

test(
  'a queue is restored from its first video, watched ones included',
  { timeout: 150_000 },
  () =>
    withBrowser(async (page, context) => {
      await open(page, `https://www.youtube.com/watch?v=${PLAYING}`);
      await page.evaluate(
        (ids) => window.postMessage({ yqs: 'restore', ids }, location.origin),
        QUEUED,
      );
      await waitForQueueLength(page, 4);
      await nextVideo(page);
      await page.waitForURL(new RegExp(`v=${QUEUED[0]}`));
      await page.waitForTimeout(3000);
      const [saved] = await savedQueues(context);
      assert.equal(saved?.current, 1);

      // Same link the popup opens for "From the start".
      await open(
        page,
        `https://www.youtube.com/watch?v=${QUEUED[1]}#yqs=${saved.id}&mode=fromStart`,
      );
      await page.waitForURL(new RegExp(`v=${PLAYING}`));
      await waitForQueueLength(page, 4);
      assert.deepEqual(await playerQueue(page), [PLAYING, ...QUEUED]);
    }),
);
