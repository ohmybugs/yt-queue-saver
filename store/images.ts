// Renders the Chrome Web Store screenshots and promo tile into store/images.
// Needs the built extension (npm run build) and access to youtube.com.
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type BrowserContext, type Page } from 'playwright';
import type { SavedQueue } from '../src/queue.ts';

const EXTENSION = fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, '');
const OUT = join(EXTENSION, 'store', 'images');
const extensionId = createHash('sha256').update(EXTENSION).digest('hex').slice(0, 32)
  .replace(/./g, c => String.fromCharCode(97 + parseInt(c, 16)));
const [PLAYING, ...QUEUED] = ['jNQXAC9IVRw', 'dQw4w9WgXcQ', 'kJQP7kiw5Fk', '9bZkp7q19f0'];
const OTHER = 'M7lc1UVf-VE';
const DAY = 86_400_000;

async function launch(dark: boolean): Promise<BrowserContext> {
  const context = await chromium.launchPersistentContext(await mkdtemp(join(tmpdir(), 'yqs-store-')), {
    channel: 'chromium',
    headless: true,
    locale: 'en-US',
    colorScheme: dark ? 'dark' : 'light',
    deviceScaleFactor: 2,
    viewport: { width: 1280, height: 800 },
    args: ['--lang=en-US', `--disable-extensions-except=${EXTENSION}`, `--load-extension=${EXTENSION}`],
  });
  await context.addCookies([
    { name: 'SOCS', value: 'CAI', domain: '.youtube.com', path: '/' },
    { name: 'PREF', value: dark ? 'f6=400' : 'f6=0', domain: '.youtube.com', path: '/' },
  ]);
  return context;
}

const sample = (n: number, titles: string[], current: number, age: number, pinned = false): SavedQueue => ({
  id: `sample-${n}`,
  current,
  savedAt: Date.now() - age,
  items: titles.map((title, i) => ({ id: `sample${n}v${i}`.padEnd(11, 'x').slice(0, 11), title, channel: '' })),
  ...(pinned ? { pinned } : {}),
});

const SAMPLES = [
  sample(1, ['Fresh pasta from scratch', 'Ragù that cooks all afternoon', 'Tiramisù, the classic way'], 1, 0.02 * DAY),
  sample(2, ['Learn TypeScript in 20 minutes', 'Generics explained', 'Type narrowing', 'Testing with node:test'], 2, 0.3 * DAY),
  sample(3, ['Lo-fi beats to study to', 'Rainy night jazz', 'Piano for focus'], 0, 1.2 * DAY),
  sample(4, ['Climbing the Dolomites', 'Via ferrata for beginners'], 0, 3 * DAY),
  sample(5, ['Restoring a 1970s bike', 'Truing a wheel', 'Brakes that stop', 'First ride'], 3, 5 * DAY),
  sample(6, ['Sourdough, week one', 'Feeding the starter', 'The first loaf'], 1, 9 * DAY, true),
];

async function popupShot(context: BrowserContext, settings: boolean): Promise<Buffer> {
  const page = await context.newPage();
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto(`chrome-extension://${extensionId}/popup/popup.html`);
  await page.evaluate(queues => chrome.storage.local.set({ queues }), SAMPLES);
  await page.reload();
  if (settings) await page.click('[data-action="settings"]');
  await page.waitForTimeout(300);
  const height = await page.evaluate(() => document.body.getBoundingClientRect().height);
  const shot = await page.screenshot({ clip: { x: 0, y: 0, width: 360, height } });
  await page.close();
  return shot;
}

async function youtubeShots(context: BrowserContext): Promise<{ menu: Buffer; toast: Buffer }> {
  const page = context.pages()[0] ?? await context.newPage();
  const open = async (url: string): Promise<void> => {
    await page.goto(url);
    await page.waitForSelector('ytd-app', { state: 'attached' });
    await page.waitForTimeout(5000);
  };
  // Recommendations change every day and aren't ours to show: hide the page,
  // keep the masthead and the extension's UI.
  const hidePage = (): Promise<unknown> =>
    page.addStyleTag({ content: 'ytd-page-manager, ytd-miniplayer { visibility: hidden !important; }' });
  await open(`https://www.youtube.com/watch?v=${PLAYING}`);
  await page.evaluate(ids => window.postMessage({ yqs: 'restore', ids }, location.origin), QUEUED);
  await page.waitForFunction(() => {
    const player = document.querySelector('#movie_player') as (Element & { getPlaylist?: () => string[] | null }) | null;
    return (player?.getPlaylist?.()?.length ?? 0) >= 4;
  }, undefined, { timeout: 40_000 });
  await page.waitForTimeout(2000);

  await open(`https://www.youtube.com/watch?v=${OTHER}`);
  await hidePage();
  const button = page.locator('yqs-restore');
  await button.locator('button[data-yqs="menu"]').click();
  await page.waitForTimeout(400);
  const box = await button.boundingBox();
  const menu = await button.locator('[role="menu"]').boundingBox();
  if (!box || !menu) throw new Error('Restore button not found');
  const left = Math.min(box.x, menu.x) - 72;
  const menuShot = await page.screenshot({
    clip: { x: left, y: 0, width: 1280 - left, height: menu.y + menu.height + 24 },
  });

  await open(`https://www.youtube.com/watch?v=${PLAYING}`);
  const toast = page.locator('yqs-toast .toast');
  await toast.waitFor({ timeout: 20_000 });
  await hidePage();
  const toastBox = await toast.boundingBox();
  if (!toastBox) throw new Error('Toast not found');
  const toastShot = await page.screenshot({
    clip: { x: 0, y: toastBox.y - 40, width: toastBox.x + toastBox.width + 40, height: toastBox.height + 80 },
  });
  return { menu: menuShot, toast: toastShot };
}

const dataUrl = (png: Buffer): string => `data:image/png;base64,${png.toString('base64')}`;

// 70s print backdrop, desaturated: grainy cream paper, a striped rainbow
// rising from the horizon and a ribbon of stripes. Sizes are in percent.
const GRAIN = `url("data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><filter id="n"><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 .2 0 0 0 0 .16 0 0 0 0 .12 0 0 0 .5 0"/></filter><rect width="200" height="200" filter="url(#n)"/></svg>')}")`;

const SCENE_CSS = `
  body { margin: 0; overflow: hidden; position: relative; color: #2f2a26;
    font-family: Futura, 'Trebuchet MS', Arial, sans-serif;
    background: linear-gradient(#f3ebdc 0 74%, #b8714f 74% 75.4%, #f3ebdc 75.4% 76.4%,
      #c9a25a 76.4% 77.8%, #f3ebdc 77.8% 78.8%, #6b8f8a 78.8% 80.2%, #eadfca 80.2%); }
  body::after { content: ''; position: absolute; inset: 0; z-index: 0; pointer-events: none;
    background: ${GRAIN}; opacity: 0.35; mix-blend-mode: multiply; }
  .sky { position: absolute; z-index: 0; inset: 0 0 26% 0; overflow: hidden; }
  .sun { position: absolute; aspect-ratio: 1; border-radius: 50%;
    transform: translate(-50%, -50%);
    background: radial-gradient(closest-side, #e9c98f 0 34%, transparent 34% 40%,
      #c9a25a 40% 54%, #f3ebdc 54% 58%, #b8714f 58% 72%, #f3ebdc 72% 76%,
      #6b8f8a 76% 90%, transparent 90%); }
  .front { position: relative; z-index: 1; }
  h1 { font-weight: 700; letter-spacing: -0.01em; }
  p { color: #6b5f52; }
  .shot { border-radius: 10px;
    box-shadow: 0 0 0 1px rgb(47 42 38 / 0.12), 8px 8px 0 rgb(184 113 79 / 0.35); }
`;

// The rainbow sits in the sky, clipped at the horizon; sunY is relative to it.
const scene = (sunX: number, sunY: number, sunSize: number): string =>
  `<div class="sky"><div class="sun" style="left:${sunX}%;top:${sunY}%;width:${sunSize}%"></div></div>`;

const FRAME_CSS = `
  body { width: 1280px; height: 800px; display: flex; align-items: center;
    gap: 64px; padding: 0 80px; box-sizing: border-box; }
  .text { flex: 0 0 420px; }
  h1 { margin: 0 0 20px; font-size: 44px; line-height: 52px; }
  p { margin: 0; font-size: 22px; line-height: 32px; }
  .shots { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 32px; }
`;

async function frame(page: Page, title: string, text: string, shots: { png: Buffer; width: number }[]): Promise<Buffer> {
  const images = shots.map(s => `<img class="shot" src="${dataUrl(s.png)}" width="${s.width}">`).join('');
  await page.setContent(`<style>${SCENE_CSS}${FRAME_CSS}</style>${scene(97, 100, 30)}
    <div class="text front"><h1>${title}</h1><p>${text}</p></div><div class="shots front">${images}</div>`);
  await page.waitForTimeout(200);
  return page.screenshot();
}

async function promo(page: Page): Promise<Buffer> {
  const icon = await readFile(join(EXTENSION, 'icons', 'icon.svg'));
  await page.setViewportSize({ width: 440, height: 280 });
  await page.setContent(`<style>${SCENE_CSS}
    body { width: 440px; height: 280px; }
    .text { position: absolute; left: 32px; top: 34px; }
    h1 { margin: 12px 0 6px; font-size: 28px; }
    p { margin: 0; font-size: 15px; }
  </style>${scene(80, 100, 36)}
  <div class="text front"><img src="data:image/svg+xml;base64,${icon.toString('base64')}" width="72">
  <h1>YT Queue Saver</h1><p>Your YouTube queue, saved.</p></div>`);
  await page.waitForTimeout(200);
  return page.screenshot();
}

// README and GitHub social preview: the popup bleeds off the bottom edge.
async function banner(page: Page, list: Buffer): Promise<Buffer> {
  const icon = await readFile(join(EXTENSION, 'icons', 'icon.svg'));
  await page.setViewportSize({ width: 1280, height: 640 });
  await page.setContent(`<style>${SCENE_CSS}
    body { width: 1280px; height: 640px; }
    .text { position: absolute; left: 96px; top: 50%; transform: translateY(-50%); width: 560px; }
    h1 { margin: 24px 0 16px; font-size: 64px; line-height: 72px; }
    p { margin: 0; font-size: 26px; line-height: 38px; }
    .shot { position: absolute; right: 96px; top: 72px; width: 420px; }
  </style>${scene(99, 100, 28)}
  <div class="text front"><img src="data:image/svg+xml;base64,${icon.toString('base64')}" width="112">
  <h1>YT Queue Saver</h1>
  <p>Your YouTube queue survives reloads and closed tabs, and comes back as a real queue.</p></div>
  <img class="shot front" src="${dataUrl(list)}">`);
  await page.waitForTimeout(200);
  return page.screenshot();
}

await mkdir(OUT, { recursive: true });
const light = await launch(false);
const list = await popupShot(light, false);
await light.close();
const dark = await launch(true);
const settings = await popupShot(dark, true);
const { menu, toast } = await youtubeShots(dark);
await dark.close();

const browser = await chromium.launch({ channel: 'chromium' });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const save = async (name: string, png: Promise<Buffer>): Promise<void> => writeFile(join(OUT, name), await png);
await save('1-saved-queues.png', frame(page, 'Your YouTube queue, saved',
  'A reload or a closed tab no longer wipes it. Queues stay on this device, nothing is sent anywhere.',
  [{ png: list, width: 400 }]));
await save('2-restore-button.png', frame(page, 'Restore it from YouTube',
  'One click on the button next to Create brings back the latest queue. Its menu has the others.',
  [{ png: menu, width: 640 }]));
await save('3-lost-queue.png', frame(page, 'Pick up where you left off',
  'After a reload YouTube’s own queue comes back, in order. No playlists are created.',
  [{ png: toast, width: 480 }, { png: settings, width: 400 }]));
await save('promo-440x280.png', promo(page));
await save('banner.png', banner(page, list));
await browser.close();
