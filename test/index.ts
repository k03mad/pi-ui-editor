import assert from 'node:assert/strict';
import {mkdtemp, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {test, type TestContext} from 'node:test';

import type {ExtensionAPI} from '@earendil-works/pi-coding-agent';
import {TuiMainScreen, type Terminal, rgbColor, visibleWidth} from '@earendil-works/pi-tui';

import editor, {type StatusEditor} from '../app/index.ts';

const setup = async (
  t: TestContext,
  on = t.mock.fn(),
  notify = t.mock.fn(),
  setEditorComponent = t.mock.fn(),
  setWorkingVisible = t.mock.fn(),
  events = t.mock.fn(),
): Promise<{
  on: typeof on;
  file: string;
  notify: typeof notify;
  setWorkingVisible: typeof setWorkingVisible;
  setEditorComponent: typeof setEditorComponent;
  events: typeof events;
  start: () => Promise<void>;
}> => {
  const dir = await mkdtemp(path.join(tmpdir(), 'editor-'));
  t.after(() => rm(dir, {recursive: true, force: true}));
  t.mock.property(process, 'env', {...process.env, PI_CODING_AGENT_DIR: dir});
  editor({on, events: {emit: events}} as unknown as ExtensionAPI);

  const theme = {
    appearance: 'dark',
    fg: (_: string, s: string): string => s,
    style: (s: string): string => s,
    colors: {thinkingOff: rgbColor(50, 60, 70), border: rgbColor(10, 20, 30)},
  };

  const start = (): Promise<void> =>
    on.mock.calls[0]?.arguments[1](
      {},
      {mode: 'tui', ui: {setWorkingVisible, setEditorComponent, notify, theme}},
    );

  return {
    file: path.join(dir, 'ext-config.json'),
    on,
    notify,
    setEditorComponent,
    setWorkingVisible,
    start,
    events,
  };
};

test('only installs for TUI, validates configuration and honors native and disabled indicators', async t => {
  const {on, start, file, notify, setWorkingVisible, setEditorComponent} = await setup(t);
  await on.mock.calls[0]?.arguments[1]({}, {mode: 'rpc'});
  assert.equal(setEditorComponent.mock.callCount(), 0);

  for (const raw of [
    '{',
    '{}',
    '{"ui-editor":{"indicator":"bad","tokens":0,"timer":0}}',
    '{"ui-editor":{"indicator":"off","timer":false,"tokens":false}}',
    '{"ui-editor":{"indicator":"native","timer":false,"tokens":false}}',
  ]) {
    await writeFile(file, raw);
    await start();
  }

  assert.equal(notify.mock.callCount(), 4);
  assert.equal(setEditorComponent.mock.callCount(), 3);
  assert.equal(setWorkingVisible.mock.calls.at(-1)?.arguments[0], true);
});

const installed = async (
  t: TestContext,
  redraw = t.mock.fn(),
): Promise<{create: () => StatusEditor; redraw: typeof redraw; begin: () => void}> => {
  const {start, on, setEditorComponent} = await setup(t);
  const screen = new TuiMainScreen({rows: 24, columns: 90} as Terminal);
  screen.requestRender = redraw;
  await start();
  const factory = setEditorComponent.mock.calls[0]?.arguments[0];
  const create = (): StatusEditor => factory(screen, {borderColor: (s: string) => s}, {});

  const begin = (): void =>
    on.mock.calls.find(c => c.arguments[0] === 'agent_start')?.arguments[1]();

  return {create, redraw, begin};
};

test('renders a running clock without a separate counter animation start', async t => {
  const {create} = await installed(t);
  t.mock.method(performance, 'now', () => 4500);
  const view = create();
  view.startedAt = 500;
  assert.match(view.render(80).join('\n'), /00:04/u);
});

test('a replacement editor does not inherit the running animation', async t => {
  const {create, redraw, begin} = await installed(t);
  t.mock.timers.enable({apis: ['setTimeout']});
  const first = create();
  begin();
  assert.ok(first.running);
  const next = create();
  assert.equal(next.running, false);
  const calls = redraw.mock.callCount();
  t.mock.timers.tick(1000);
  assert.equal(redraw.mock.callCount(), calls);
});

test('renders elapsed time and streamed tokens, freezes totals and negotiates the bottom border', async t => {
  const {start, file, on, setEditorComponent, events} = await setup(t);
  let now = 0;
  t.mock.method(performance, 'now', () => now);
  t.mock.timers.enable({apis: ['setTimeout']});
  const screen = new TuiMainScreen({rows: 24, columns: 90} as Terminal);
  screen.requestRender = t.mock.fn();

  const emit = (key: string, event: object = {}): void =>
    on.mock.calls.find(c => c.arguments[0] === key)?.arguments[1](event);

  const placed: boolean[] = [];

  events.mock.mockImplementation((name: string, {place}: {place: (text: string) => boolean}) => {
    if (name === 'ui-editor:bottom-border') {
      placed.push(place(''), place('footer'), place('other'));
    }
  });

  for (const indicator of ['dots', 'star', 'off']) {
    now = 0;

    if (indicator !== 'dots') {
      await writeFile(file, JSON.stringify({'ui-editor': {indicator}}));
    }

    await start();
    const create = setEditorComponent.mock.calls.at(-1)?.arguments[0];

    const view: StatusEditor = create(
      screen,
      {borderColor: (s: string) => s},
      {matches: (_: string, key: string): boolean => key === 'tui.editor.pageUp'},
    );

    const render = (width = 80): string => {
      const lines = view.render(width);
      assert.ok(lines.every(line => visibleWidth(line) <= width));
      return lines.join('\n');
    };

    events.mock.resetCalls();
    placed.length = 0;
    assert.match(render(), /footer/u);
    assert.equal(events.mock.calls[0]?.arguments[0], 'ui-editor:bottom-border');
    assert.equal(events.mock.calls[0]?.arguments[1].width, 80);

    if (indicator === 'star' && view.borderTheme) {
      const light = Object.assign(view.borderTheme(), {appearance: 'light' as const});
      view.borderTheme = (): typeof light => light;
      view.borderColor = (text: string): string => `\u001B[35m${text}\u001B[39m`;
    }

    view.setText('line\n'.repeat(60));

    for (let i = 0; i < 8; i++) {
      view.handleInput('\u001B[5~');
    }

    assert.doesNotMatch(render(20), /footer/u);
    view.setText('');
    assert.deepEqual(placed.slice(0, 3), [false, true, false]);
    emit('agent_start');
    emit('agent_start');
    assert.ok(view.running);
    render();
    now = 160;
    render();
    now = 240;
    render();
    now = 500;
    t.mock.timers.tick(100);
    render(6);
    emit('message_update', {assistantMessageEvent: {}});
    emit('message_update', {assistantMessageEvent: {delta: '12345'}});
    assert.equal(view.tokens, 2);
    emit('message_end', {message: {role: 'user'}});
    emit('message_end', {message: {role: 'assistant', usage: {output: 10}}});
    assert.match(render(), /↓ 10\b/u);
    emit('message_update', {assistantMessageEvent: {delta: 'next'}});
    assert.match(render(), /↓ 11\b/u);
    emit('message_end', {message: {role: 'assistant', usage: {output: 7}}});
    assert.match(render(), /↓ 17\b/u);
    emit('message_end', {message: {role: 'assistant', usage: {output: 1217}}});
    assert.match(render(), /↓ 1.2k/u);
    now = 3_661_000;
    emit('agent_settled');
    assert.equal(view.running, false);
    now += 400;
    t.mock.timers.tick(500);
    assert.match(render(), /1:01:01/u);
    now += 3000;
    t.mock.timers.tick(3000);
    assert.match(render(), /1:01:01/u);
    assert.match(render(), /↓ 1\.2k/u);
    emit('agent_start');
    assert.match(render(), /1\.2k/u);
    emit('message_update', {assistantMessageEvent: {delta: 'next'}});
    assert.match(render(), /↓ 1(?![.\d])/u);

    emit('message_end', {
      message: {role: 'assistant', usage: {output: 0}, content: [{type: 'text', text: 'hello'}]},
    });

    assert.ok(view.tokens > 0);
    view.showTimer = false;
    render(6);
    view.showTokens = false;
    assert.doesNotMatch(render(), /↓/u);
    emit('session_shutdown');
  }
});
