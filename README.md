<p align="center">
  <a href="https://github.com/k03mad/pi-cmd-btw">btw</a>
  <a href="https://github.com/k03mad/pi-cmd-context">context</a>&thinsp;│&thinsp;<a href="https://github.com/k03mad/pi-tool-background">background</a>
  <a href="https://github.com/k03mad/pi-tool-recall">recall</a>
  <a href="https://github.com/k03mad/pi-tool-todo">todo</a>
  <a href="https://github.com/k03mad/pi-tool-web">web</a>&thinsp;│&thinsp;<a href="https://github.com/k03mad/pi-ui-bell">bell</a>
  <a href="https://github.com/k03mad/pi-ui-clean-copy">copy</a>
  <a href="https://github.com/k03mad/pi-ui-edit">edit</a>
  <a href="https://github.com/k03mad/pi-ui-footer">footer</a>
  <strong><code>timer</code></strong>&thinsp;│&thinsp;<a href="https://github.com/k03mad/pi-session-name">name</a>
  <a href="https://github.com/k03mad/pi-session-temp">temp</a>&thinsp;│&thinsp;<a href="https://github.com/k03mad/pi-openai-fast">fast</a>&thinsp;│&thinsp;<a href="https://github.com/k03mad/pi-config-backup">backup</a>&thinsp;│&thinsp;<a href="https://github.com/k03mad/pi-prompt-code-audit">audit</a>
  <a href="https://github.com/k03mad/pi-prompt-codex-image">image</a>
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
