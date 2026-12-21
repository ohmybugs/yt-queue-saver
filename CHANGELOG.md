# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## [Unreleased]

### Changed

- Popup icons follow YouTube's spacing.

## [0.3.0] - 2026-12-21

### Added

- French, German and Spanish translations.

### Changed

- New icon: the queue as three muted 70s stripes, the first one playing.

## [0.2.0] - 2026-12-20

### Added

- Saved queues are compact rows: click to restore, the ⋮ menu restores from
  the start, pins or deletes.
- Deleting a queue can be undone.
- Saved queues are grouped by day, pinned ones first, with short times.
- The ⌄ button previews every video of a queue.
- Settings moved behind the gear in the popup.
- Pinned queues are kept past the limit of 5.
- The queue playing in the active tab is marked and can't be restored again.
- The in-page menu groups queues like the popup.
- A setting to restore the whole queue, resuming at the video you were
  watching (the default), or only what is left from it.

### Fixed

- The restore button has the height of YouTube's masthead buttons.
- A restore no longer leaves a one-video copy of the queue behind.
- Video titles are no longer taken from links in descriptions.

## [0.1.1] - 2026-12-20

### Added

- A restore split button left of YouTube's create button: restores the
  latest saved queue, its menu lists the others and opens the popup.
- A popup setting to hide the restore button.
- "From the start" in the popup restores a queue with the videos already
  watched.

### Fixed

- The toast follows YouTube's dark theme again.
- Saved queues show the position of the playing video, like YouTube's
  queue (2/4), instead of a count that included the watched videos.
- A restored queue no longer shows up twice in the saved queues.

## [0.1.0-beta.2] - 2026-12-20

### Fixed

- Queues started from search or the home page, while the miniplayer is
  closed, are now saved.

## [0.1.0-beta.1] - 2026-12-20

### Added

- Automatic saving of the YouTube queue, keeping the last 5 queues on this
  device only.
- A notice after a reload or a reopened tab to restore the lost queue as a
  real YouTube queue.
- Popup to restore or delete saved queues.
- English and Italian translations.

[Unreleased]: https://github.com/ohmybugs/yt-queue-saver/compare/v0.3.0...HEAD
[0.3.0]: https://github.com/ohmybugs/yt-queue-saver/compare/v0.2.0...v0.3.0
[0.2.0]: https://github.com/ohmybugs/yt-queue-saver/compare/v0.1.1...v0.2.0
[0.1.1]: https://github.com/ohmybugs/yt-queue-saver/compare/v0.1.0-beta.2...v0.1.1
[0.1.0-beta.2]: https://github.com/ohmybugs/yt-queue-saver/compare/v0.1.0-beta.1...v0.1.0-beta.2
[0.1.0-beta.1]: https://github.com/ohmybugs/yt-queue-saver/releases/tag/v0.1.0-beta.1
