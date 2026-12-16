import {readFile} from 'node:fs/promises';
import path from 'node:path';

import {
  CustomEditor,
  type ExtensionAPI,
  type ExtensionContext,
  getAgentDir,
} from '@earendil-works/pi-coding-agent';
import {sliceByColumn, stripTerminalSequences} from '@earendil-works/pi-tui';

const showSpinner = async (ui: ExtensionContext['ui']): Promise<boolean> => {
  try {
    const config = JSON.parse(await readFile(path.join(getAgentDir(), 'ext-config.json'), 'utf8'));
    const value = config['ui-timer']?.showSpinner;

    if (value === undefined) {
      return false;
    }

    if (typeof value === 'boolean') {
      return value;
    }
  } catch (err) {
    if (err instanceof Error && 'code' in err && err.code === 'ENOENT') {
      return false;
    }
  }

  ui.notify('ui-timer: Cannot read showSpinner from ext-config.json. Spinner hidden.', 'warning');
  return false;
};

const pad = (n: number): string => String(n).padStart(2, '0');

const formatElapsed = (seconds: number): string => {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  return `${hours ? `${hours}:` : ''}${pad(minutes)}:${pad(seconds % 60)}`;
};

export class TimerEditor extends CustomEditor {
  public startedAt: number | undefined;
  public usedTool = false;

  protected override renderTopBorder(width: number, hiddenLineCount: number): string {
    const border = super.renderTopBorder(width, hiddenLineCount);

    if (this.startedAt === undefined) {
      return border;
    }

    const seconds = Math.floor((performance.now() - this.startedAt) / 1000);

    if (seconds < (this.usedTool ? 5 : 15)) {
      return border;
    }

    const suffix = ` ${formatElapsed(seconds)} ──`;

    // Leave room for Pi's scroll, retry and compaction labels.
    if (!stripTerminalSequences(border).endsWith('─'.repeat(suffix.length + 1))) {
      return border;
    }

    return sliceByColumn(border, 0, width - suffix.length) + this.borderColor(suffix);
  }
}

export default function uiTimer(pi: ExtensionAPI): void {
  let editor: TimerEditor | undefined;
  let redraw: (() => void) | undefined;
  let timer: NodeJS.Timeout | undefined;

  const stopTimer = (): void => {
    clearInterval(timer);
    timer = undefined;

    if (editor) {
      editor.startedAt = undefined;
      editor.usedTool = false;
      redraw?.();
    }
  };

  pi.on('session_start', async (_event, ctx) => {
    if (ctx.mode !== 'tui') {
      return;
    }

    ctx.ui.setWorkingVisible(await showSpinner(ctx.ui));

    ctx.ui.setEditorComponent((ui, theme, keybindings) => {
      redraw = (): void => ui.requestRender();
      editor = new TimerEditor(ui, theme, keybindings, {embedWorkingStatus: true});
      return editor;
    });
  });

  pi.on('agent_start', () => {
    if (!editor || !redraw || timer) {
      return;
    }

    editor.startedAt = performance.now();
    timer = setInterval(redraw, 1000).unref();
  });

  pi.on('tool_execution_start', () => {
    if (!editor || !timer || editor.usedTool) {
      return;
    }

    editor.usedTool = true;
    redraw?.();
  });

  pi.on('agent_settled', stopTimer);

  pi.on('session_shutdown', () => {
    stopTimer();
    editor = undefined;
    redraw = undefined;
  });
}
