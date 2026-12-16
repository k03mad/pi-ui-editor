<p align="center">
  <a href="https://github.com/k03mad/pi-cmd-btw">cmd-btw</a> · <a href="https://github.com/k03mad/pi-cmd-context">cmd-context</a><br>
  <a href="https://github.com/k03mad/pi-prompt-code-audit">prompt-code-audit</a> · <a href="https://github.com/k03mad/pi-prompt-codex-image">prompt-codex-image</a> · <a href="https://github.com/k03mad/pi-prompt-deps-rollout">prompt-deps-rollout</a><br>
  <a href="https://github.com/k03mad/pi-tool-background">tool-background</a> · <a href="https://github.com/k03mad/pi-tool-recall">tool-recall</a> · <a href="https://github.com/k03mad/pi-tool-todo">tool-todo</a> · <a href="https://github.com/k03mad/pi-tool-web">tool-web</a><br>
  <a href="https://github.com/k03mad/pi-ui-bell">ui-bell</a> · <a href="https://github.com/k03mad/pi-ui-clean-copy">ui-clean-copy</a> · <a href="https://github.com/k03mad/pi-ui-edit">ui-edit</a> · <a href="https://github.com/k03mad/pi-ui-footer">ui-footer</a> · <strong><code>ui-timer</code></strong><br>
  <a href="https://github.com/k03mad/pi-session-name">session-name</a> · <a href="https://github.com/k03mad/pi-session-temp">session-temp</a><br>
  <a href="https://github.com/k03mad/pi-config-backup">config-backup</a> · <a href="https://github.com/k03mad/pi-openai-fast">openai-fast</a>
</p>

# Pi UI Timer

Show animated dots on the left of [Pi](https://pi.dev)’s editor border and elapsed time on the right.

![Pi showing three dots on the left of the editor border and 01:23 on the right](./screenshot.svg)

## Install

```bash
pi install npm:@k03mad/pi-ui-timer
```

## Features

- Three dots appear after 150 ms and pulse in the color of the editor border.
- The timer appears after 15 seconds, or after 5 seconds if Pi uses a tool. It counts from the start of the run.
- It keeps counting across retries and disappears when Pi finishes or you cancel the run.
- The timer makes room for Pi’s status messages on narrow screens.

## Configuration

Both features are enabled by default. To change either one, edit `~/.pi/agent/ext-config.json` and run `/reload`:

```json
{
  "ui-timer": {
    "indicator": "dots",
    "timer": true
  }
}
```

- `indicator`: `dots` for animated dots, `native` for Pi’s built-in spinner, or `off` for neither.
- `timer`: set to `false` to hide elapsed time without changing the indicator.

This extension replaces Pi’s editor when dots or the timer are enabled and may conflict with other custom editors.
