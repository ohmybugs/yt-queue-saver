// Runs in the page world: YouTube's own command handler only listens here.
import { isPageMessage, VIDEO_ID, type PageMessage } from './queue.ts';

const ITEM = 'ytd-playlist-panel-video-renderer';

const queueCommand = (id: string) => ({
  signalServiceEndpoint: {
    signal: 'CLIENT_SIGNAL',
    actions: [{
      addToPlaylistCommand: {
        openMiniplayer: false,
        videoId: id,
        videoIds: [id],
        listType: 'PLAYLIST_EDIT_LIST_TYPE_QUEUE',
        onCreateListCommand: {
          commandMetadata: { webCommandMetadata: { sendPost: true, apiUrl: '/youtubei/v1/playlist/create' } },
          createPlaylistServiceEndpoint: { videoIds: [id], params: 'CAQ%3D' },
        },
      },
    }],
  },
});

const queuedCount = (): number => Math.max(0, ...[...document.querySelectorAll('ytd-playlist-panel-renderer')]
  .filter(p => p.querySelector(`${ITEM} a[href*="list=TLPQ"]`))
  .map(p => p.querySelectorAll(ITEM).length));

const until = (check: () => boolean, ms: number): Promise<boolean> => new Promise(resolve => {
  const start = Date.now();
  const tick = (): void => {
    if (check()) resolve(true);
    else if (Date.now() - start > ms) resolve(false);
    else setTimeout(tick, 100);
  };
  tick();
});

// Adding the next video before the previous one shows up drops it.
async function addToQueue(ids: string[]): Promise<boolean> {
  const app = document.querySelector('ytd-app');
  if (!app) return false;
  for (const id of ids) {
    const before = queuedCount();
    app.dispatchEvent(new CustomEvent('yt-action', {
      bubbles: true,
      composed: true,
      detail: { actionName: 'yt-service-request', args: [app, queueCommand(id)], returnValue: [] },
    }));
    if (!await until(() => queuedCount() > before, 8000)) return false;
  }
  return true;
}

window.addEventListener('message', async (e: MessageEvent<unknown>) => {
  if (e.source !== window || !isPageMessage(e.data) || e.data.yqs !== 'restore') return;
  const ids = Array.isArray(e.data.ids) ? e.data.ids.filter(id => VIDEO_ID.test(id)) : [];
  const ok = ids.length > 0 && await addToQueue(ids);
  const reply: PageMessage = { yqs: 'restored', ok };
  window.postMessage(reply, location.origin);
});
