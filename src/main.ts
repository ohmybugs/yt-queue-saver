// Runs in the page world: the player API and YouTube's command handler
// are only reachable from here.
import {
  isPageMessage,
  type LiveQueue,
  type PageMessage,
  VIDEO_ID,
} from './queue.ts';

interface Player extends HTMLElement {
  getPlaylist(): string[] | null;
  getPlaylistId(): string | null;
  getPlaylistIndex(): number;
  getVideoData(): { video_id?: string; title?: string; author?: string };
  playVideoAt(index: number): void;
}

const player = (): Player | null => {
  const el = document.querySelector<Player>('#movie_player');
  return el && typeof el.getPlaylist === 'function' ? el : null;
};

const send = (message: PageMessage): void =>
  window.postMessage(message, location.origin);

function readQueue(): LiveQueue | null {
  const p = player();
  const ids = p?.getPlaylist() ?? [];
  if (!p || !ids.length) return null;
  // A queue has no list id until its panel opens, then a TLPQ one.
  // Any other id is a playlist or a mix.
  const listId = p.getPlaylistId();
  if (listId !== null && !listId.startsWith('TLPQ')) return null;
  const video = p.getVideoData();
  return {
    ids,
    current: Math.max(0, p.getPlaylistIndex()),
    title: video.title ?? '',
    channel: video.author ?? '',
  };
}

const queueCommand = (id: string) => ({
  signalServiceEndpoint: {
    signal: 'CLIENT_SIGNAL',
    actions: [
      {
        addToPlaylistCommand: {
          openMiniplayer: false,
          videoId: id,
          videoIds: [id],
          listType: 'PLAYLIST_EDIT_LIST_TYPE_QUEUE',
          onCreateListCommand: {
            commandMetadata: {
              webCommandMetadata: {
                sendPost: true,
                apiUrl: '/youtubei/v1/playlist/create',
              },
            },
            createPlaylistServiceEndpoint: { videoIds: [id], params: 'CAQ%3D' },
          },
        },
      },
    ],
  },
});

const queuedCount = (): number => player()?.getPlaylist()?.length ?? 0;

const until = (check: () => boolean, ms: number): Promise<boolean> =>
  new Promise((resolve) => {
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
    app.dispatchEvent(
      new CustomEvent('yt-action', {
        bubbles: true,
        composed: true,
        detail: {
          actionName: 'yt-service-request',
          args: [app, queueCommand(id)],
          returnValue: [],
        },
      }),
    );
    if (!(await until(() => queuedCount() > before, 8000))) return false;
  }
  return true;
}

window.addEventListener('message', async (e: MessageEvent<unknown>) => {
  if (e.source !== window || !isPageMessage(e.data) || e.data.yqs !== 'restore')
    return;
  const ids = Array.isArray(e.data.ids)
    ? e.data.ids.filter((id) => VIDEO_ID.test(id))
    : [];
  const ok = ids.length > 0 && (await addToQueue(ids));
  const { playAt } = e.data;
  if (ok && Number.isInteger(playAt) && playAt !== undefined)
    player()?.playVideoAt(playAt);
  send({ yqs: 'restored', ok, queue: readQueue() });
});

let last = '';

setInterval(() => {
  const queue = readQueue();
  const signature = JSON.stringify(queue);
  if (signature === last) return;
  last = signature;
  send({ yqs: 'queue', queue });
}, 1000);
