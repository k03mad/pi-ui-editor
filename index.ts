import {readFile} from 'node:fs/promises';
import path from 'node:path';

import {
  CustomEditor,
  type ExtensionAPI,
  type ExtensionContext,
  estimateTokens,
  getAgentDir,
  type Theme,
} from '@earendil-works/pi-coding-agent';
import {
  mixColors,
  rgbColor,
  sliceByColumn,
  stripTerminalSequences,
  truncateToWidth,
  visibleWidth,
} from '@earendil-works/pi-tui';

const indicators = ['dots', 'star', 'native', 'off'] as const;

interface Config {
  indicator: (typeof indicators)[number];
  timer: boolean;
  tokens: boolean;
}

const readConfig = async (ui: ExtensionContext['ui']): Promise<Config> => {
  const config: Config = {indicator: 'dots', timer: true, tokens: true};

  try {
    const file = await readFile(path.join(getAgentDir(), 'ext-config.json'), 'utf8');
    const settings = JSON.parse(file)['ui-editor'] ?? {};
    const {indicator} = settings;

    if (indicators.includes(indicator)) {
      config.indicator = indicator;
    } else if (indicator !== undefined) {
      ui.notify(
        'ui-editor: Expected indicator to be dots, star, native or off. Using dots.',
        'warning',
      );
    }

    for (const key of ['timer', 'tokens'] as const) {
      const value = settings[key];

      if (typeof value === 'boolean') {
        config[key] = value;
      } else if (value !== undefined) {
        ui.notify(`ui-editor: Expected ${key} to be a boolean. Using true.`, 'warning');
      }
    }
  } catch (err) {
    if (!(err instanceof Error && 'code' in err && err.code === 'ENOENT')) {
      ui.notify('ui-editor: Cannot read ext-config.json. Using defaults.', 'warning');
    }
  }

  return config;
};

const starFrames = '·✢✳✶✻✽✽✻✶✳✢·';
const starInterval = 170;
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

const reveal = (color: Paint, age: number, text: string): string => {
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

const formatTokens = (tokens: number): string =>
  `↓ ${tokens < 1000 ? tokens : `${(tokens / 1000).toFixed(1)}k`}`;

export class StatusEditor extends CustomEditor {
  public startedAt: number | undefined;
  public countersAt: number | undefined;
  public stoppedAt: number | undefined;
  public showTimer = true;
  public showTokens = true;
  public tokens = 0;
  public previousTokens = 0;
  public indicator: 'dots' | 'star' | undefined = 'dots';
  public borderTheme: (() => Theme) | undefined;
  public bottomBorder: ((width: number, place: (text: string) => boolean) => void) | undefined;
  private sample = '';
  private color: Paint | undefined;

  public get running(): boolean {
    return this.startedAt !== undefined && this.stoppedAt === undefined;
  }

  protected override renderBottomBorder(width: number, hiddenLineCount: number): string {
    const border = super.renderBottomBorder(width, hiddenLineCount);

    if (!this.bottomBorder || width <= 6) {
      return border;
    }

    let result: string | undefined;

    this.bottomBorder(width, text => {
      if (result || !text) {
        return false;
      }

      const label = truncateToWidth(text, width - 6, this.borderColor('…'));
      const size = visibleWidth(label) + 4;
      const plain = stripTerminalSequences(border);

      // leave two strokes on each side and keep Pi's scroll indicator intact
      if (!plain.startsWith('─'.repeat(size + 2))) {
        return false;
      }

      result = this.borderColor(`── ${label} `) + sliceByColumn(border, size, width - size);
      return true;
    });

    return result ?? border;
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
    const clockAge = now - (this.countersAt ?? this.startedAt);

    if (this.borderTheme) {
      const sample = this.borderColor('•');

      if (!this.color || sample !== this.sample) {
        this.sample = sample;
        this.color = paint(this.borderTheme(), sample);
      }
    }

    if (this.indicator && this.color && age >= 0) {
      const size = this.indicator === 'star' ? 5 : 7;

      if (stripTerminalSequences(border).startsWith('─'.repeat(size + 1))) {
        const space = gap(this.color, age - 130);
        const phase = elapsed - dotDelay;

        const frame =
          this.indicator === 'star'
            ? this.borderColor(
                starFrames.charAt(Math.floor(phase / starInterval) % starFrames.length),
              )
            : dots(this.color, age, phase);

        border =
          this.borderColor('──') +
          space +
          frame +
          space +
          sliceByColumn(border, size, width - size);
      }
    }

    if (!this.showTimer && !this.showTokens) {
      return border;
    }

    // Fill from the right so the clock stays put as the token count grows.
    const plain = stripTerminalSequences(border);
    let size = 0;
    let suffix = '';

    const prepend = (text: string): void => {
      const field =
        this.color && clockAge < clockDuration
          ? reveal(this.color, clockAge, text)
          : this.borderColor(` ${text} `);

      suffix = field + this.borderColor('──') + suffix;
      size += text.length + 4;
    };

    if (this.showTimer) {
      const clock = formatElapsed(Math.floor(elapsed / 1000));

      if (!plain.endsWith('─'.repeat(clock.length + 5))) {
        return border;
      }

      prepend(clock);
    }

    if (this.showTokens) {
      const waiting = this.running && this.tokens === 0 && this.previousTokens > 0;
      const text = formatTokens(waiting ? this.previousTokens : this.tokens);

      if (plain.endsWith('─'.repeat(size + text.length + 5))) {
        prepend(text);
      }
    }

    return size ? sliceByColumn(border, 0, width - size) + suffix : border;
  }
}

export default function uiEditor(pi: ExtensionAPI): void {
  let editor: StatusEditor | undefined;
  let redraw: (() => void) | undefined;
  let timer: NodeJS.Timeout | undefined;
  let completedTokens = 0;
  let streamedChars = 0;

  pi.on('session_start', async (_event, ctx) => {
    if (ctx.mode !== 'tui') {
      return;
    }

    const config = await readConfig(ctx.ui);
    ctx.ui.setWorkingVisible(config.indicator === 'native');

    const indicator =
      config.indicator === 'dots' || config.indicator === 'star' ? config.indicator : undefined;

    if (!indicator && !config.timer && !config.tokens) {
      return;
    }

    ctx.ui.setEditorComponent((ui, theme, keybindings) => {
      redraw = (): void => ui.requestRender();
      editor = new StatusEditor(ui, theme, keybindings, {embedWorkingStatus: true});

      editor.showTimer = config.timer;
      editor.showTokens = config.tokens;
      editor.indicator = indicator;
      editor.borderTheme = (): Theme => ctx.ui.theme;

      editor.bottomBorder = (width, place): void => {
        pi.events.emit('ui-editor:bottom-border', {width, place});
      };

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
    const revealing = editor.countersAt !== undefined && now - editor.countersAt < clockDuration;

    const animationStart = editor.stoppedAt ?? editor.startedAt + dotDelay;
    const animating = editor.indicator && now - animationStart < dotDuration;

    redraw?.();

    let delay = 35;

    if (!revealing && !animating) {
      if (!editor.running) {
        return;
      }

      delay = 1000 - (elapsed % 1000);

      if (editor.indicator) {
        const interval = editor.indicator === 'star' ? starInterval : dotInterval;
        delay = Math.min(interval - ((elapsed - dotDelay) % interval), delay);
      }
    }

    timer = setTimeout(tick, Math.max(1, Math.ceil(delay))).unref();
  };

  pi.on('agent_start', () => {
    if (editor && !editor.running) {
      editor.startedAt = performance.now();
      editor.stoppedAt = undefined;
      editor.countersAt ??= editor.startedAt;
      editor.previousTokens = editor.tokens;
      editor.tokens = 0;
      completedTokens = 0;
      streamedChars = 0;
      tick();
    }
  });

  pi.on('message_update', ({assistantMessageEvent: event}) => {
    if (!editor?.running || !editor.showTokens || !('delta' in event)) {
      return;
    }

    // Match Pi's estimate without re-serializing partial tool arguments on every delta.
    streamedChars += event.delta.length;
    editor.tokens = completedTokens + Math.ceil(streamedChars / 4);
  });

  pi.on('message_end', ({message}) => {
    if (!editor?.running || !editor.showTokens || message.role !== 'assistant') {
      return;
    }

    completedTokens += message.usage.output || estimateTokens(message);
    streamedChars = 0;
    editor.tokens = completedTokens;
  });

  pi.on('agent_settled', () => {
    if (editor?.running) {
      editor.stoppedAt = performance.now();
      tick();
    }
  });

  pi.on('session_shutdown', () => {
    clearTimeout(timer);
    timer = undefined;
    editor = undefined;
    redraw = undefined;
  });
}
