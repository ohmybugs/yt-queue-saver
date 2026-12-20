import {
  idsToRestore, isPageMessage, loadQueues, lostQueueFor, STORAGE_KEY, upsertQueue,
  type PageMessage, type QueueItem, type RestoreRequest, type SavedQueue,
} from './queue.ts';
import { t, videoCount } from './i18n.ts';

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
let lastSaved = '';
let restoring = false;

// Serialized so the saver and a restore never overwrite each other's writes.
const update = (fn: (queues: SavedQueue[]) => SavedQueue[]): Promise<void> =>
  (chain = chain.then(async () => {
    await chrome.storage.local.set({ [STORAGE_KEY]: fn(await loadQueues()) });
  }));

const playingId = (): string | null => new URL(location.href).searchParams.get('v');

function readLiveQueue(): Omit<SavedQueue, 'savedAt'> | null {
  for (const panel of document.querySelectorAll('ytd-playlist-panel-renderer')) {
    const rows = [...panel.querySelectorAll(ITEM)];
    const parsed = rows.map(row => {
      const href = row.querySelector<HTMLAnchorElement>('a#wc-endpoint')?.href ?? '/';
      const url = new URL(href, location.origin);
      return {
        list: url.searchParams.get('list'),
        id: url.searchParams.get('v'),
        title: row.querySelector('#video-title')?.textContent.trim() ?? '',
        channel: row.querySelector('#byline')?.textContent.trim() ?? '',
      };
    });
    const id = parsed[0]?.list;
    if (!id?.startsWith('TLPQ')) continue;
    return {
      id,
      current: Math.max(0, rows.findIndex(r => r.hasAttribute('selected'))),
      items: parsed.flatMap(({ id, title, channel }): QueueItem[] => (id ? [{ id, title, channel }] : [])),
    };
  }
  return null;
}

function saveLiveQueue(): void {
  const queue = readLiveQueue();
  if (!queue?.items.length) return;
  const signature = JSON.stringify(queue);
  if (signature === lastSaved) return;
  lastSaved = signature;
  void update(queues => upsertQueue(queues, { ...queue, savedAt: Date.now() }));
}

function askPageToRestore(ids: string[]): Promise<boolean> {
  return new Promise(resolve => {
    const onReply = (e: MessageEvent<unknown>): void => {
      if (e.source !== window || !isPageMessage(e.data) || e.data.yqs !== 'restored') return;
      window.removeEventListener('message', onReply);
      resolve(e.data.ok);
    };
    window.addEventListener('message', onReply);
    const request: PageMessage = { yqs: 'restore', ids };
    window.postMessage(request, location.origin);
  });
}

async function restore(queue: SavedQueue): Promise<boolean> {
  if (restoring) return false;
  restoring = true;
  showToast(null);
  const ok = await askPageToRestore(idsToRestore(queue, playingId()));
  restoring = false;
  // The restored queue is saved under its new id, so drop the old copy.
  if (ok) await update(queues => queues.filter(q => q.id !== queue.id));
  showToast({ text: t(ok ? 'restored' : 'restoreFailed'), timeout: 4000 });
  return ok;
}

// Inline, not a web-accessible file, so sites can't detect the extension.
// Colors come from YouTube's own theme variables, fallbacks are its light theme.
const TOAST_CSS = `
  .toast {
    position: fixed; left: 24px; bottom: 24px; z-index: 2300;
    display: flex; align-items: center; gap: 8px;
    min-height: 48px; max-width: 480px; box-sizing: border-box;
    padding: 6px 8px 6px 16px; border-radius: 8px;
    background: var(--yt-spec-inverted-background, #0f0f0f);
    color: var(--yt-spec-text-primary-inverse, #fff);
    font: 400 14px/20px "Roboto", "Arial", sans-serif;
    box-shadow: 0 4px 32px rgb(0 0 0 / 0.1);
    animation: rise 0.2s cubic-bezier(0.05, 0, 0, 1);
  }
  .text { flex: 1; padding: 8px 0; }
  .actions { display: flex; gap: 4px; }
  button {
    height: 36px; padding: 0 16px; border: 0; border-radius: 18px;
    background: transparent; cursor: pointer;
    color: var(--yt-spec-call-to-action-inverse, #3ea6ff);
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
    button.dataset['yqs'] = action.id;
    button.addEventListener('click', action.run);
    actions.append(button);
  }
  box.append(text, actions);
  root.append(style, box);
  document.documentElement.append(host);
  toastHost = host;
  if (toast.timeout) setTimeout(() => host === toastHost && showToast(null), toast.timeout);
}

async function offerRestore(): Promise<void> {
  const playing = playingId();
  if (restoring || readLiveQueue() || !playing) return;
  const queues = await loadQueues();
  const restoreId = new URLSearchParams(location.hash.slice(1)).get('yqs');
  if (restoreId) {
    history.replaceState(null, '', location.pathname + location.search);
    const queue = queues.find(q => q.id === restoreId);
    if (queue) {
      await restore(queue);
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
          void update(qs => qs.map(q => (q.id === queue.id ? { ...q, dismissed: true } : q)));
        },
      },
      { id: 'restore', label: t('restore'), run: () => void restore(queue) },
    ],
  });
}

const isRestoreRequest = (msg: unknown): msg is RestoreRequest =>
  typeof msg === 'object' && msg !== null && typeof (msg as RestoreRequest).restore === 'string';

// The queue panel renders a moment after navigation: give it time first.
const checkSoon = (): void => void setTimeout(() => void offerRestore(), 3000);
document.addEventListener('yt-navigate-finish', checkSoon);
checkSoon();
setInterval(saveLiveQueue, 1000);

chrome.runtime.onMessage.addListener((msg: unknown, _sender, reply: (ok: boolean) => void) => {
  if (!isRestoreRequest(msg)) return false;
  void loadQueues()
    .then(queues => {
      const queue = queues.find(q => q.id === msg.restore);
      return queue ? restore(queue) : false;
    })
    .then(reply);
  return true;
});
