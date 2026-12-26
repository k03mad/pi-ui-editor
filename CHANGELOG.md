# Changelog

## [0.5.1]

### Changed

- Updated development dependencies.

## [0.5.0]

### Changed

- **Breaking:** Install `@k03mad/pi-ui-editor` instead of `@k03mad/pi-ui-timer` and rename the `ui-timer` section in `ext-config.json` to `ui-editor`.
- Update Pi UI Footer to 0.4.0 or later to show the branch in the editor border when the footer runs out of space.

## [0.4.0]

### Added

- With Pi UI Footer 0.3.0 or later, the editor’s bottom border can show the branch and local changes in the current border color without covering the scroll indicator.

## [0.3.3]

### Changed

- Updated the README menu, package link and screenshot so they work on GitHub, npm and pi.dev.

## [0.3.2]

### Changed

- Simplified how the timer selects and animates the working indicator. Existing settings and animation timing are unchanged.

## [0.3.1]

### Changed

- Updated development dependencies.

## [0.3.0]

### Added

- A live output token count next to the timer. Set `tokens` to `false` to hide it.
- An optional pulsing star (`indicator: "star"`). Dots remain the default.

### Changed

- The counters appear on the first request and stay visible after completion or cancellation.
- The next request restarts the clock immediately and keeps the previous token count until new output arrives.

## [0.2.1]

### Changed

- The README menu now links to npm packages on npm and repositories on GitHub.

## [0.2.0]

### Added

- Animated dots in the editor border and a `timer` setting to hide elapsed time independently.

### Changed

- Replaced `showSpinner` with `indicator`. Use `native` for the built-in spinner or `off` for the previous timer-only behavior. The default is `dots` with the timer enabled.

## [0.1.3]

### Changed

- The README and Pi package gallery now share the same SVG screenshot.

## [0.1.2]

### Changed

- Simplified how the timer starts and responds to the first tool call in a turn.

## [0.1.1]

### Changed

- Updated development dependencies.

## [0.1.0]

- Initial release.
