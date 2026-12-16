[pi-cmd-btw](https://github.com/k03mad/pi-cmd-btw) · [pi-cmd-context](https://github.com/k03mad/pi-cmd-context) · [pi-session-name](https://github.com/k03mad/pi-session-name) · [pi-tool-background](https://github.com/k03mad/pi-tool-background) · [pi-tool-recall](https://github.com/k03mad/pi-tool-recall) · [pi-tool-todo](https://github.com/k03mad/pi-tool-todo) · [pi-ui-bell](https://github.com/k03mad/pi-ui-bell) · [pi-ui-edit](https://github.com/k03mad/pi-ui-edit) · **`pi-ui-timer`**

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

To keep the built-in spinner alongside the timer, add this section to `~/.pi/agent/ext-config.json` and run `/reload`:

```json
{
  "ui-timer": {
    "showSpinner": true
  }
}
```

The spinner is hidden by default. This extension replaces Pi’s editor and may conflict with other custom editors.
