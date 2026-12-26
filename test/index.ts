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

test('does not install an editor in RPC mode', async t => {
  const {on, setEditorComponent} = await setup(t);

  await on.mock.calls[0]?.arguments[1]({}, {mode: 'rpc'});

  assert.equal(setEditorComponent.mock.callCount(), 0);
});

for (const [label, raw, warnings, installed, native] of [
  ['malformed', '{', 1, 1, false],
  ['default', '{}', 0, 1, false],
  ['invalid', '{"ui-editor":{"indicator":"bad","tokens":0,"timer":0}}', 3, 1, false],
  ['disabled', '{"ui-editor":{"indicator":"off","timer":false,"tokens":false}}', 0, 0, false],
  ['native', '{"ui-editor":{"indicator":"native","timer":false,"tokens":false}}', 0, 0, true],
] as const) {
  test(`applies ${label} editor settings`, async t => {
    const {start, file, notify, setWorkingVisible, setEditorComponent} = await setup(t);

    await writeFile(file, raw);
    await start();

    assert.equal(notify.mock.callCount(), warnings);
    assert.equal(setEditorComponent.mock.callCount(), installed);
    assert.equal(setWorkingVisible.mock.calls.at(-1)?.arguments[0], native);
  });
}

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

const openEditor = async (
  t: TestContext,
  indicator = 'dots',
): Promise<{
  view: StatusEditor;
  events: Awaited<ReturnType<typeof setup>>['events'];
  placed: boolean[];
  emit: (key: string, event?: object) => void;
  render: (width?: number) => string;
  setTime: (ms: number) => void;
}> => {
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

  if (indicator === 'star' && view.borderTheme) {
    const light = Object.assign(view.borderTheme(), {appearance: 'light' as const});
    view.borderTheme = (): typeof light => light;
    view.borderColor = (text: string): string => `\u001B[35m${text}\u001B[39m`;
  }

  events.mock.resetCalls();
  placed.length = 0;
  t.after(() => emit('session_shutdown'));

  return {
    view,
    events,
    placed,
    emit,
    render,
    setTime(ms): void {
      now = ms;
    },
  };
};

test('offers a single footer slot on the bottom border', async t => {
  const {events, placed, render} = await openEditor(t);

  const output = render();

  assert.match(output, /footer/u);
  assert.equal(events.mock.calls[0]?.arguments[0], 'ui-editor:bottom-border');
  assert.equal(events.mock.calls[0]?.arguments[1].width, 80);
  assert.deepEqual(placed.slice(0, 3), [false, true, false]);
});

test('hides the footer when a narrow editor scrolls', async t => {
  const {view, render} = await openEditor(t);
  view.setText('line\n'.repeat(60));

  for (let i = 0; i < 8; i++) {
    view.handleInput('\u001B[5~');
  }

  assert.doesNotMatch(render(20), /footer/u);
});

for (const indicator of ['dots', 'star', 'off']) {
  test(`fits the ${indicator} indicator during a running turn`, async t => {
    const {view, emit, render, setTime} = await openEditor(t, indicator);
    emit('agent_start');
    emit('agent_start');

    assert.ok(view.running);

    for (const ms of [0, 160, 240]) {
      setTime(ms);
      render();
    }

    setTime(500);
    t.mock.timers.tick(100);
    render(6);
  });
}

test('reconciles streamed token estimates with final usage across messages', async t => {
  const {view, emit, render, setTime} = await openEditor(t);
  emit('agent_start');
  setTime(500);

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
});

test('freezes elapsed time and token totals on settlement', async t => {
  const {view, emit, render, setTime} = await openEditor(t);
  emit('agent_start');
  emit('message_end', {message: {role: 'assistant', usage: {output: 1217}}});
  setTime(3_661_000);

  emit('agent_settled');

  assert.equal(view.running, false);
  setTime(3_661_400);
  t.mock.timers.tick(500);
  assert.match(render(), /1:01:01/u);
  setTime(3_664_400);
  t.mock.timers.tick(3000);
  assert.match(render(), /1:01:01/u);
  assert.match(render(), /↓ 1\.2k/u);
});

test('replaces prior totals on the first delta of a new turn', async t => {
  const {emit, render, setTime} = await openEditor(t);
  emit('agent_start');
  setTime(500);
  emit('message_end', {message: {role: 'assistant', usage: {output: 1217}}});
  emit('agent_settled');
  emit('agent_start');
  setTime(1000);
  assert.match(render(), /1\.2k/u);

  emit('message_update', {assistantMessageEvent: {delta: 'next'}});
  assert.match(render(), /↓ 1(?![.\d])/u);
});

test('estimates output from text when usage is zero', async t => {
  const {view, emit} = await openEditor(t);
  emit('agent_start');

  emit('message_end', {
    message: {role: 'assistant', usage: {output: 0}, content: [{type: 'text', text: 'hello'}]},
  });

  assert.ok(view.tokens > 0);
});

test('hides disabled counters', async t => {
  const {view, render, emit, setTime} = await openEditor(t);
  emit('agent_start');
  setTime(500);
  emit('message_update', {assistantMessageEvent: {delta: 'next'}});
  view.showTimer = false;
  render(6);
  assert.match(render(), /↓/u);

  view.showTokens = false;

  assert.doesNotMatch(render(), /↓/u);
});
