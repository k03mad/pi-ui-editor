<p align="center">
  <a href="https://github.com/k03mad/pi-cmd-btw">cmd-btw</a> · <a href="https://github.com/k03mad/pi-cmd-context">cmd-context</a><br>
  <a href="https://github.com/k03mad/pi-prompt-code-audit">prompt-code-audit</a> · <a href="https://github.com/k03mad/pi-prompt-codex-image">prompt-codex-image</a> · <a href="https://github.com/k03mad/pi-prompt-deps-rollout">prompt-deps-rollout</a><br>
  <a href="https://github.com/k03mad/pi-tool-background">tool-background</a> · <a href="https://github.com/k03mad/pi-tool-recall">tool-recall</a> · <a href="https://github.com/k03mad/pi-tool-todo">tool-todo</a> · <a href="https://github.com/k03mad/pi-tool-web">tool-web</a><br>
  <a href="https://github.com/k03mad/pi-ui-bell">ui-bell</a> · <a href="https://github.com/k03mad/pi-ui-clean-copy">ui-clean-copy</a> · <a href="https://github.com/k03mad/pi-ui-edit">ui-edit</a> · <a href="https://github.com/k03mad/pi-ui-footer">ui-footer</a> · <strong><code>ui-timer</code></strong><br>
  <a href="https://github.com/k03mad/pi-session-name">session-name</a> · <a href="https://github.com/k03mad/pi-session-temp">session-temp</a><br>
  <a href="https://github.com/k03mad/pi-config-backup">config-backup</a> · <a href="https://github.com/k03mad/pi-openai-fast">openai-fast</a>
</p>

# Pi UI Timer

Replace [Pi](https://pi.dev)’s working spinner with a timer in the editor border. Quick replies leave the border clear.

![Pi showing 01:23 on the right side of the editor border during a test run](./screenshot.png)

## Install

```bash
pi install npm:@k03mad/pi-ui-timer
```

## Features

- The timer appears after 15 seconds, or after 5 seconds if Pi uses a tool. It counts from the start of the run.
- It keeps counting across retries and disappears when Pi finishes or you cancel the run.
- The timer makes room for Pi’s status messages on narrow screens.

## Configuration

To keep the built-in spinner alongside the timer, add this section to `~/.pi/agent/ext-config.json`:

```json
{
  "ui-timer": {
    "showSpinner": true
  }
}
```

The spinner is hidden by default. This extension replaces Pi’s editor and may conflict with other custom editors.
