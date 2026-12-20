# Privacy policy

YT Queue Saver is published by Luca Stefano Sartori, trading as OH MY BUGS!.
It does not collect, send or share any data.

## What is stored

- The YouTube queues you build: video ids, titles, channel names, the
  position of the playing video and when the queue was saved. The last 5
  queues are kept, plus the ones you pin.
- The extension's settings.

Everything is saved with `chrome.storage.local`, on this device only. It is
not synced to your Google account and never leaves your browser.

## What is not done

- No network requests of its own: the extension only talks to the YouTube
  page it runs on.
- No accounts, analytics, tracking or ads.
- No access to other websites: the content scripts run only on
  `https://www.youtube.com/`.

## Removing your data

Delete queues from the extension's popup, or remove the extension to erase
everything it stored.

## Contact

For questions or problems, please open an issue first:
https://github.com/ohmybugs/yt-queue-saver/issues

For anything you'd rather not post in public: houston@ohmybugs.com

Last updated: 2026-12-21
