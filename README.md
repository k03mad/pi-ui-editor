[cmd-btw](https://github.com/k03mad/pi-cmd-btw/blob/master/README.md) · [cmd-context](https://github.com/k03mad/pi-cmd-context/blob/master/README.md)\
[prompt-code-audit](https://github.com/k03mad/pi-prompt-code-audit/blob/master/README.md) · [prompt-codex-image](https://github.com/k03mad/pi-prompt-codex-image/blob/master/README.md) · [prompt-deps-rollout](https://github.com/k03mad/pi-prompt-deps-rollout/blob/master/README.md)\
[tool-background](https://github.com/k03mad/pi-tool-background/blob/master/README.md) · [tool-reload](https://github.com/k03mad/pi-tool-reload/blob/master/README.md) · [tool-subagent](https://github.com/k03mad/pi-tool-subagent/blob/master/README.md) · [tool-todo](https://github.com/k03mad/pi-tool-todo/blob/master/README.md) · [tool-web](https://github.com/k03mad/pi-tool-web/blob/master/README.md)\
[ui-bell](https://github.com/k03mad/pi-ui-bell/blob/master/README.md) · [ui-clean-copy](https://github.com/k03mad/pi-ui-clean-copy/blob/master/README.md) · [ui-edit](https://github.com/k03mad/pi-ui-edit/blob/master/README.md) · **`ui-editor`** · [ui-footer](https://github.com/k03mad/pi-ui-footer/blob/master/README.md) · [ui-rounded](https://github.com/k03mad/pi-ui-rounded/blob/master/README.md) · [ui-shell](https://github.com/k03mad/pi-ui-shell/blob/master/README.md) · [ui-sidebar](https://github.com/k03mad/pi-ui-sidebar/blob/master/README.md)\
[session-memory](https://github.com/k03mad/pi-session-memory/blob/master/README.md) · [session-name](https://github.com/k03mad/pi-session-name/blob/master/README.md) · [session-temp](https://github.com/k03mad/pi-session-temp/blob/master/README.md)\
[agents-md](https://github.com/k03mad/pi-agents-md/blob/master/README.md) · [config-backup](https://github.com/k03mad/pi-config-backup/blob/master/README.md) · [openai-fast](https://github.com/k03mad/pi-openai-fast/blob/master/README.md)

# [Pi UI Editor](https://pi.dev/packages/@k03mad/pi-ui-editor)

Track output tokens and elapsed time in [Pi](https://pi.dev)’s editor border while the agent works.

![Pi editor border with three dots on the left and 1.2k output tokens and 01:23 on the right](https://raw.githubusercontent.com/k03mad/pi-ui-editor/master/screenshot.svg)

## Install

```bash
pi install npm:@k03mad/pi-ui-editor
```

## Configuration

These are the defaults. To change them, edit `~/.pi/agent/ext-config.json` and run `/reload`:

```json
{
  "ui-editor": {
    "indicator": "dots",
    "timer": true,
    "tokens": true
  }
}
```

- `indicator`: `dots`, `star`, `native` (Pi’s built-in spinner), or `off`.
- `timer`: set to `false` to hide elapsed time.
- `tokens`: set to `false` to hide the output token count (`↓`). Counts are estimates while streaming.

This extension replaces Pi’s editor when `dots`, `star`, or either counter is enabled and may conflict with other custom editors. With [Pi UI Footer](https://github.com/k03mad/pi-ui-footer), the bottom border can show the branch and local changes when the footer runs out of space.
