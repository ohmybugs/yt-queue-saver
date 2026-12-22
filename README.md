# YT Queue Saver

![YT Queue Saver: your YouTube queue survives reloads and closed tabs](store/images/banner.png)

<a href="https://chromewebstore.google.com/detail/yt-queue-saver/jdaleiikjecobohgfifdmcncmbibolfi"><img src="store/images/chrome-web-store-badge.svg" alt="Available in the Chrome Web Store" height="56"></a>

Chrome extension that keeps your YouTube queue across reloads and closed tabs,
and recreates it as a real YouTube queue, not a playlist. Data stays in
`chrome.storage.local`; the only permission is `storage` on youtube.com.

## Why this one

It is not a queue manager. Other extensions add a queue of their own, with
their own buttons, Next button and side panel. This one keeps YouTube's queue
as it is and makes sure you don't lose it:

- **The real queue.** The mini-player, autoplay and queue controls are
  YouTube's own. There is nothing new to learn.
- **One job.** No accounts, no extra features, nothing to set up.
- **Minimal and open.** One permission, no servers, no tracking. The code is
  here, releases are signed and the [privacy policy](PRIVACY.md) is public.

> **Beta.** It works day to day, but YouTube changes often and some cases
> may still need fixes. If something breaks, please
> [open an issue](https://github.com/ohmybugs/yt-queue-saver/issues).

## Install

Install it from the [Chrome Web Store](https://chromewebstore.google.com/detail/yt-queue-saver/jdaleiikjecobohgfifdmcncmbibolfi).

To load it unpacked instead, download `yt-queue-saver.zip` from the latest
[release](https://github.com/ohmybugs/yt-queue-saver/releases) and unzip it.
Open `chrome://extensions`, enable Developer mode, then "Load unpacked" and
pick the unzipped folder.

### From source

```sh
npm ci
npm run build
```

Then load this folder the same way.

## Checks

```sh
npm run typecheck
npm test           # unit tests
npm run test:e2e   # real YouTube in headless Chrome, HEADED=1 to watch
```

## Chrome Web Store

The listing texts, permission justifications and privacy policy are in
[`store/`](store) and [PRIVACY.md](PRIVACY.md). `npm run store:images`
renders the screenshots and the promo tile of every listing language into
`store/images/<lang>`, and this readme's banner into `store/images`.

The store takes only updates signed with the project's key (Verified CRX
uploads). Every release attaches `yt-queue-saver.crx`, signed in CI with the
`CRX_PRIVATE_KEY` secret; `CRX_KEY=/path/to/key.pem npm run package:crx`
signs locally. The public key is [`store/crx-public-key.pem`](store/crx-public-key.pem).

See [CONTRIBUTING.md](CONTRIBUTING.md) and [CHANGELOG.md](CHANGELOG.md).

## Trademarks

Chrome, Chrome Web Store and the Chrome Web Store logo are trademarks of
Google LLC. This project is not affiliated with or endorsed by Google. The
icon in the store badge comes from
[SVG Icons](https://svgicons.com/icon/110629/chrome-web-store).
