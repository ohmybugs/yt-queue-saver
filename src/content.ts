import { t, videoCount } from './i18n.ts';
import {
  idsToRestore,
  isNewQueue,
  isPageMessage,
  isRestoreMode,
  type LiveQueue,
  loadQueues,
  loadSettings,
  lostQueueFor,
  type ManageRequest,
  type PageMessage,
  type PlayingRequest,
  type QueueItem,
  type RestoreMode,
  type RestoreRequest,
  restoreLink,
  restoreMode,
  type SavedQueue,
  STORAGE_KEY,
  toSavedQueue,
  upsertQueue,
  VIDEO_ID,
} from './queue.ts';
import { restoreButton } from './restore-button.ts';

const ITEM = 'ytd-playlist-panel-video-renderer';

interface ToastAction {
  id: 'dismiss' | 'restore';
  label: string;
  run: () => void;
}

interface Toast {
  text: string;
  actions?: ToastAction[];
  timeout?: number;
}

let chain: Promise<void> = Promise.resolve();
let restoring = false;
let live: LiveQueue | null = null;
let liveKey = crypto.randomUUID();
// Kept when the queue empties, to tell a new queue from the same one.
let lastIds: string[] = [];

// Serialized so the saver and a restore never overwrite each other's writes.
const update = (fn: (queues: SavedQueue[]) => SavedQueue[]): Promise<void> =>
  (chain = chain.then(async () => {
    await chrome.storage.local.set({ [STORAGE_KEY]: fn(await loadQueues()) });
  }));

const playingId = (): string | null =>
  new URL(location.href).searchParams.get('v');

function fromPage(id: string): QueueItem | null {
  const link = `a[href*="v=${id}"]`;
  const row = document.querySelector(`${ITEM} ${link}`)?.closest(ITEM);
  if (row) {
    return {
      id,
      title: row.querySelector('#video-title')?.textContent.trim() ?? '',
      channel: row.querySelector('#byline')?.textContent.trim() ?? '',
    };
  }
  // Only video titles: other links to a video are chapters or description links.
  const title = document.querySelector<HTMLAnchorElement>(
    `h3 ${link}, a#video-title-link${link.slice(1)}`,
  );
  const text = (title?.title || title?.textContent || '').trim();
  return text ? { id, title: text, channel: '' } : null;
}

// While restoring, the player reports the queue as it grows from its first
// video: it is saved once restored, or that partial queue would be kept.
function onLiveQueue(queue: LiveQueue | null): void {
  if (restoring) return;
  const ids = queue?.ids.filter((id) => VIDEO_ID.test(id)) ?? [];
  if (!queue || !ids.length) {
    live = null;
    return;
  }
  if (isNewQueue(lastIds, ids)) liveKey = crypto.randomUUID();
  lastIds = ids;
  live = { ...queue, ids };
  // A single video is no queue: there would be nothing to restore.
  if (ids.length < 2) return;
  const current = live;
  const key = liveKey;
  void update((queues) =>
    upsertQueue(
      queues,
      toSavedQueue(current, key, queues, fromPage, Date.now()),
    ),
  );
}

function askPageToRestore(
  ids: string[],
  playAt: number | undefined,
): Promise<{ ok: boolean; queue: LiveQueue | null }> {
  return new Promise((resolve) => {
    const onReply = (e: MessageEvent<unknown>): void => {
      if (
        e.source !== window ||
        !isPageMessage(e.data) ||
        e.data.yqs !== 'restored'
      )
        return;
      window.removeEventListener('message', onReply);
      resolve(e.data);
    };
    window.addEventListener('message', onReply);
    const request: PageMessage =
      playAt === undefined
        ? { yqs: 'restore', ids }
        : { yqs: 'restore', ids, playAt };
    window.postMessage(request, location.origin);
  });
}

async function restore(queue: SavedQueue, mode: RestoreMode): Promise<boolean> {
  if (restoring) return false;
  const link = restoreLink(queue, mode);
  if (mode !== 'remaining' && link && playingId() !== queue.items[0]?.id) {
    location.assign(link);
    return true;
  }
  restoring = true;
  showToast(null);
  void refreshButton();
  const playAt =
    mode === 'full' && queue.current > 0 ? queue.current : undefined;
  const { ok, queue: restored } = await askPageToRestore(
    idsToRestore(queue, playingId()),
    playAt,
  );
  restoring = false;
  // Saved before the old copy goes, so a closed tab can't lose both.
  onLiveQueue(restored);
  if (ok) await update((queues) => queues.filter((q) => q.id !== queue.id));
  showToast({ text: t(ok ? 'restored' : 'restoreFailed'), timeout: 4000 });
  void refreshButton();
  return ok;
}

let button: HTMLElement | null = null;
let buttonKey = '';

// Off a watch page there is no player to queue into: open the queue's
// video and let offerRestore pick up the hash.
async function restoreFromButton(queue: SavedQueue): Promise<void> {
  const mode = restoreMode(false, await loadSettings());
  if (playingId()) return void restore(queue, mode);
  const link = restoreLink(queue, mode);
  if (link) location.assign(link);
}

// Left of the masthead's create button. While a queue plays, the menu
// offers the other saved queues, added after it.
async function refreshButton(): Promise<void> {
  const [queues, { showButton }] = await Promise.all([
    loadQueues(),
    loadSettings(),
  ]);
  const others = queues.filter((q) => !live || q.id !== liveKey);
  const key = JSON.stringify([showButton, restoring, others]);
  if (key === buttonKey && (!button || button.isConnected)) return;
  buttonKey = key;
  button?.remove();
  button = null;
  const end = document.querySelector('ytd-masthead #end');
  if (!showButton || !end) return;
  button = restoreButton(others, !restoring, {
    restore: (q) => void restoreFromButton(q),
    manage: () =>
      void chrome.runtime.sendMessage<ManageRequest>({ manage: true }),
  });
  end.prepend(button);
}

// Inline, not a web-accessible file, so sites can't detect the extension.
// Colors come from YouTube's own theme variables, fallbacks are its light theme.
const TOAST_CSS = `
  .toast {
    position: fixed; left: 24px; bottom: 24px; z-index: 2300;
    display: flex; align-items: center; gap: 8px;
    min-height: 48px; max-width: 480px; box-sizing: border-box;
    padding: 6px 8px 6px 16px; border-radius: 8px;
    background: var(--yt-sys-color-baseline--inverted-background, #0f0f0f);
    color: var(--yt-sys-color-baseline--text-primary-inverse, #fff);
    font: 400 14px/20px "Roboto", "Arial", sans-serif;
    box-shadow: 0 4px 32px rgb(0 0 0 / 0.1);
    animation: rise 0.2s cubic-bezier(0.05, 0, 0, 1);
  }
  .text { flex: 1; padding: 8px 0; }
  .actions { display: flex; gap: 4px; }
  button {
    height: 36px; padding: 0 16px; border: 0; border-radius: 18px;
    background: transparent; cursor: pointer;
    color: var(--yt-sys-color-baseline--call-to-action-inverse, #3ea6ff);
    font: 500 14px/36px "Roboto", "Arial", sans-serif;
  }
  button:hover { background: rgb(255 255 255 / 0.1); }
  :host-context(html[dark]) button:hover { background: rgb(0 0 0 / 0.1); }
  button:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
  @keyframes rise { from { transform: translateY(16px); opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .toast { animation: none; } }
`;

let toastHost: HTMLElement | null = null;

function showToast(toast: Toast | null): void {
  toastHost?.remove();
  toastHost = null;
  if (!toast) return;
  const host = document.createElement('yqs-toast');
  const root = host.attachShadow({ mode: 'open' });
  const style = document.createElement('style');
  style.textContent = TOAST_CSS;
  const box = document.createElement('div');
  box.className = 'toast';
  box.setAttribute('role', 'status');
  box.setAttribute('aria-live', 'polite');
  const text = document.createElement('span');
  text.className = 'text';
  text.textContent = toast.text;
  const actions = document.createElement('span');
  actions.className = 'actions';
  for (const action of toast.actions ?? []) {
    const button = document.createElement('button');
    button.textContent = action.label;
    button.dataset.yqs = action.id;
    button.addEventListener('click', action.run);
    actions.append(button);
  }
  box.append(text, actions);
  root.append(style, box);
  document.documentElement.append(host);
  toastHost = host;
  if (toast.timeout)
    setTimeout(() => host === toastHost && showToast(null), toast.timeout);
}

async function offerRestore(): Promise<void> {
  const playing = playingId();
  if (restoring || live || !playing) return;
  const queues = await loadQueues();
  const hash = new URLSearchParams(location.hash.slice(1));
  const restoreId = hash.get('yqs');
  if (restoreId) {
    history.replaceState(null, '', location.pathname + location.search);
    const queue = queues.find((q) => q.id === restoreId);
    const mode = hash.get('mode');
    if (queue && isRestoreMode(mode)) {
      await restore(queue, mode);
      return;
    }
  }
  const queue = lostQueueFor(queues, playing, Date.now());
  if (!queue) return showToast(null);
  showToast({
    text: t('lostQueue', videoCount(idsToRestore(queue, playing).length)),
    actions: [
      {
        id: 'dismiss',
        label: t('dismiss'),
        run: () => {
          showToast(null);
          void update((qs) =>
            qs.map((q) => (q.id === queue.id ? { ...q, dismissed: true } : q)),
          );
        },
      },
      {
        id: 'restore',
        label: t('restore'),
        run: () => void restoreFromButton(queue),
      },
    ],
  });
}

const isRestoreRequest = (msg: unknown): msg is RestoreRequest =>
  typeof msg === 'object' &&
  msg !== null &&
  typeof (msg as RestoreRequest).restore === 'string';

// The queue panel renders a moment after navigation: give it time first.
const checkSoon = (): void => void setTimeout(() => void offerRestore(), 3000);
// YouTube re-renders the sidebar on navigation and may drop the button.
setInterval(() => void refreshButton(), 1000);
chrome.storage.onChanged.addListener(() => void refreshButton());
document.addEventListener('yt-navigate-finish', checkSoon);
checkSoon();

window.addEventListener('message', (e: MessageEvent<unknown>) => {
  if (e.source === window && isPageMessage(e.data) && e.data.yqs === 'queue')
    onLiveQueue(e.data.queue);
});

const isPlayingRequest = (msg: unknown): msg is PlayingRequest =>
  typeof msg === 'object' &&
  msg !== null &&
  (msg as PlayingRequest).playing === true;

chrome.runtime.onMessage.addListener(
  (msg: unknown, _sender, reply: (answer: boolean | string | null) => void) => {
    if (isPlayingRequest(msg)) {
      reply(live ? liveKey : null);
      return false;
    }
    if (!isRestoreRequest(msg)) return false;
    void loadQueues()
      .then((queues) => {
        const queue = queues.find((q) => q.id === msg.restore);
        return queue
          ? loadSettings().then((s) =>
              restore(queue, restoreMode(msg.fromStart === true, s)),
            )
          : false;
      })
      .then(reply);
    return true;
  },
);
