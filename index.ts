import {readFile} from 'node:fs/promises';
import path from 'node:path';

import {
  CustomEditor,
  type ExtensionAPI,
  type ExtensionContext,
  getAgentDir,
  type Theme,
} from '@earendil-works/pi-coding-agent';
import {mixColors, rgbColor, sliceByColumn, stripTerminalSequences} from '@earendil-works/pi-tui';

interface Config {
  indicator: 'dots' | 'native' | 'off';
  timer: boolean;
}

const readConfig = async (ui: ExtensionContext['ui']): Promise<Config> => {
  const config: Config = {indicator: 'dots', timer: true};

  try {
    const file = await readFile(path.join(getAgentDir(), 'ext-config.json'), 'utf8');
    const {indicator, timer} = JSON.parse(file)['ui-timer'] ?? {};

    if (indicator === 'dots' || indicator === 'native' || indicator === 'off') {
      config.indicator = indicator;
    } else if (indicator !== undefined) {
      ui.notify('ui-timer: Expected indicator to be dots, native or off. Using dots.', 'warning');
    }

    if (typeof timer === 'boolean') {
      config.timer = timer;
    } else if (timer !== undefined) {
      ui.notify('ui-timer: Expected timer to be a boolean. Timer enabled.', 'warning');
    }
  } catch (err) {
    if (!(err instanceof Error && 'code' in err && err.code === 'ENOENT')) {
      ui.notify('ui-timer: Cannot read ext-config.json. Using defaults.', 'warning');
    }
  }

  return config;
};

const dotInterval = 110;
const dotDelay = 150;
const dotDuration = 230;
const clockDuration = 300;

const borderTokens = [
  'thinkingOff',
  'thinkingMinimal',
  'thinkingLow',
  'thinkingMedium',
  'thinkingHigh',
  'thinkingXhigh',
  'thinkingMax',
  'bashMode',
] as const;

const paint = (
  theme: Theme,
  sample: string,
): ((text: string, light?: number, dim?: boolean) => string) => {
  const token = borderTokens.find(key => theme.fg(key, '•') === sample);
  const base = theme.colors[token ?? 'border'];
  const target = theme.appearance === 'dark' ? rgbColor(255, 255, 255) : rgbColor(0, 0, 0);

  const shades = Array.from({length: 17}, (_, i) =>
    mixColors(base, target, (i / 16) * 0.68, 'srgb'),
  );

  return (text, light = 0, dim = false): string =>
    theme.style(text, {fg: shades[Math.round(light * 16)] ?? base, dim});
};

type Paint = ReturnType<typeof paint>;

const gap = (color: Paint, age: number): string => (age >= 100 ? ' ' : color('─', 0, age >= 35));

const dots = (color: Paint, age: number, elapsed: number, clock = false): string =>
  [0, 1, 2]
    .map(i => {
      const time = age - Math.abs(1 - i) * 65;

      if (time < 0) {
        return color('─');
      }

      const phase = ((Math.floor(elapsed / dotInterval) - 3 * i) * Math.PI) / 8;
      const light = clock ? 0.8 : ((1 - Math.cos(phase)) / 2) * Math.min(1, time / 150);
      return color(time < (clock ? 55 : 80) ? '·' : '•', light);
    })
    .join('');

const revealClock = (color: Paint, age: number, text: string): string => {
  const space = gap(color, age - 155);
  const left = Math.floor((text.length - 3) / 2);
  const right = text.length - 3 - left;

  if (age < 155) {
    return color('─'.repeat(left + 1)) + dots(color, age, age, true) + color('─'.repeat(right + 1));
  }

  const fade = Math.max(0, (clockDuration - age) / (clockDuration - 155));

  return (
    space +
    color(text.slice(0, left), 0, fade > 0.5) +
    color(text.slice(left, left + 3), fade) +
    color(text.slice(left + 3), 0, fade > 0.5) +
    space
  );
};

const pad = (n: number): string => String(n).padStart(2, '0');

const formatElapsed = (seconds: number): string => {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  return `${hours ? `${hours}:` : ''}${pad(minutes)}:${pad(seconds % 60)}`;
};

export class TimerEditor extends CustomEditor {
  public startedAt: number | undefined;
  public toolAt: number | undefined;
  public stoppedAt: number | undefined;
  public showTimer = true;
  public dotTheme: (() => Theme) | undefined;
  private sample = '';
  private color: Paint | undefined;

  public clockStart(): number {
    if (!this.showTimer || this.startedAt === undefined) {
      return Infinity;
    }

    const start = this.startedAt;
    return Math.min(start + 15_000, Math.max(start + 5000, this.toolAt ?? Infinity));
  }

  protected override renderTopBorder(width: number, hiddenLineCount: number): string {
    let border = super.renderTopBorder(width, hiddenLineCount);

    if (this.startedAt === undefined) {
      return border;
    }

    const now = performance.now();
    const end = this.stoppedAt ?? now;
    const elapsed = end - this.startedAt;
    const reverse = now - end;
    const age = Math.min(elapsed - dotDelay, dotDuration) - reverse;
    const clockAge = Math.min(end - this.clockStart(), clockDuration) - reverse;

    if (this.dotTheme && age >= 0) {
      const sample = this.borderColor('•');

      if (!this.color || sample !== this.sample) {
        this.sample = sample;
        this.color = paint(this.dotTheme(), sample);
      }

      if (stripTerminalSequences(border).startsWith('────────')) {
        const space = gap(this.color, age - 130);
        const frame = dots(this.color, age, elapsed - dotDelay);
        border = `${this.borderColor('──')}${space}${frame}${space}${sliceByColumn(border, 7, width - 7)}`;
      }
    }

    if (clockAge < 0) {
      return border;
    }

    const text = formatElapsed(Math.floor(elapsed / 1000));
    const size = text.length + 4;

    // Reserve room for the entire clock before animating its first frame.
    if (!stripTerminalSequences(border).endsWith('─'.repeat(size + 1))) {
      return border;
    }

    const clock =
      this.color && clockAge < clockDuration
        ? revealClock(this.color, clockAge, text)
        : this.borderColor(` ${text} `);

    return sliceByColumn(border, 0, width - size) + clock + this.borderColor('──');
  }
}

export default function uiTimer(pi: ExtensionAPI): void {
  let editor: TimerEditor | undefined;
  let redraw: (() => void) | undefined;
  let timer: NodeJS.Timeout | undefined;

  const stopTimer = (): void => {
    clearTimeout(timer);
    timer = undefined;

    if (editor) {
      editor.startedAt = undefined;
      editor.toolAt = undefined;
      editor.stoppedAt = undefined;
      redraw?.();
    }
  };

  pi.on('session_start', async (_event, ctx) => {
    if (ctx.mode !== 'tui') {
      return;
    }

    const config = await readConfig(ctx.ui);
    ctx.ui.setWorkingVisible(config.indicator === 'native');

    if (config.indicator !== 'dots' && !config.timer) {
      return;
    }

    ctx.ui.setEditorComponent((ui, theme, keybindings) => {
      redraw = (): void => ui.requestRender();
      editor = new TimerEditor(ui, theme, keybindings, {embedWorkingStatus: true});

      editor.showTimer = config.timer;

      if (config.indicator === 'dots') {
        editor.dotTheme = (): Theme => ctx.ui.theme;
      }

      return editor;
    });
  });

  const tick = (): void => {
    clearTimeout(timer);

    if (editor?.startedAt === undefined) {
      return;
    }

    const now = performance.now();
    const elapsed = now - editor.startedAt;
    const clockAge = now - editor.clockStart();

    if (editor.stoppedAt !== undefined && now - editor.stoppedAt >= clockDuration) {
      stopTimer();
      return;
    }

    let delay = editor.showTimer ? 1000 - (elapsed % 1000) : dotInterval;

    if (editor.dotTheme) {
      const animating =
        editor.stoppedAt !== undefined ||
        elapsed < dotDelay + dotDuration ||
        (clockAge >= 0 && clockAge < clockDuration);

      delay = animating ? 35 : Math.min(dotInterval, delay);
    }

    timer = setTimeout(tick, Math.max(1, Math.ceil(delay))).unref();
    redraw?.();
  };

  pi.on('agent_start', () => {
    if (editor && (editor.startedAt === undefined || editor.stoppedAt !== undefined)) {
      editor.startedAt = performance.now();
      editor.stoppedAt = undefined;
      editor.toolAt = undefined;
      tick();
    }
  });

  pi.on('tool_execution_start', () => {
    if (editor?.showTimer && timer && editor.toolAt === undefined) {
      editor.toolAt = performance.now();
      tick();
    }
  });

  pi.on('agent_settled', () => {
    const now = performance.now();

    if (editor?.dotTheme && editor.startedAt !== undefined && now - editor.startedAt >= dotDelay) {
      editor.stoppedAt = now;
      tick();
    } else {
      stopTimer();
    }
  });

  pi.on('session_shutdown', () => {
    stopTimer();
    editor = undefined;
    redraw = undefined;
  });
}
