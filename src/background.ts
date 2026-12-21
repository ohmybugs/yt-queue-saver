import type { ManageRequest } from './queue.ts';

const isManageRequest = (msg: unknown): msg is ManageRequest =>
  typeof msg === 'object' &&
  msg !== null &&
  (msg as ManageRequest).manage === true;

chrome.runtime.onMessage.addListener((msg: unknown) => {
  if (!isManageRequest(msg)) return;
  // openPopup needs Chrome 127 and a focused window: fall back to a tab.
  void Promise.resolve()
    .then(() => chrome.action.openPopup())
    .catch(() =>
      chrome.tabs.create({ url: chrome.runtime.getURL('popup/popup.html') }),
    );
});
