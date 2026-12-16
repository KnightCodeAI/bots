import { readFileSync } from 'node:fs';
import type { Modifier, ScreenDeps, ScreenDriver } from '../../../desktop/src/main/screen/screen.ts';
import { createApps, slack } from './apps.ts';
import { hoursAgo } from './time.ts';

export interface ScreenControl {
  role: 'AXButton' | 'AXTextField' | 'AXTextArea' | 'AXStaticText';
  name: string;
  value?: string;
  focused?: boolean;
  press?: () => void;
  enter?: () => void;
}

export interface ScreenApp {
  name: string;
  running: boolean;
  window?: ScreenControl[];
  launch?: () => void;
  keys?: Record<string, () => void>;
}

export interface ScreenStep {
  op: 'open' | 'press' | 'focus' | 'type' | 'key' | 'scroll';
  app: string;
  target?: string;
  text?: string;
}

const WIDTH = 1366;
const HEIGHT = 768;
const image = readFileSync(new URL('./screen.jpg', import.meta.url)).toString('base64');

export function createScreen(apps: ScreenApp[]) {
  const steps: ScreenStep[] = [];
  let front = apps.find((app) => app.running && app.window) ?? apps[0]!;
  let focus = front.window?.find((control) => control.focused);
  const dock = () => apps.map((app, index) => ({ app, x: 420 + index * 80, y: 712, w: 64, h: 48 }));
  const controls = () => (front.window ?? []).map((control, index) => ({ control, x: 240, y: 90 + index * 56, w: 880, h: 40 }));
  const window = () => ({ x: 220, y: 70, w: 920, h: 600 });
  const inside = (x: number, y: number) => (item: { x: number; y: number; w: number; h: number }) =>
    x >= item.x && x < item.x + item.w && y >= item.y && y < item.y + item.h;
  const activate = (app: ScreenApp) => {
    if (!app.running) {
      app.running = true;
      app.launch?.();
    }
    front = app;
    focus = app.window?.find((control) => control.focused);
  };
  const driver: ScreenDriver = {
    async front() {
      return [front.name];
    },
    async at(x, y) {
      if (dock().some(inside(x, y))) return ['Dock'];
      return front.window && inside(x, y)(window()) ? [front.name] : ['Finder'];
    },
    async click(x, y, right) {
      if (right) return;
      const docked = dock().find(inside(x, y));
      if (docked) {
        steps.push({ op: 'open', app: docked.app.name });
        return activate(docked.app);
      }
      const control = controls().find(inside(x, y))?.control;
      if (control?.press) {
        steps.push({ op: 'press', app: front.name, target: control.name });
        control.press();
      } else if (control && control.role !== 'AXStaticText') {
        steps.push({ op: 'focus', app: front.name, target: control.name });
        focus = control;
      }
    },
    async type(text) {
      steps.push({ op: 'type', app: front.name, target: focus?.name, text });
      if (focus && front.window?.includes(focus)) focus.value = `${focus.value ?? ''}${text}`;
    },
    async key(key: string, modifiers: Modifier[]) {
      const combo = [...modifiers, key].join('+');
      steps.push({ op: 'key', app: front.name, target: focus?.name, text: combo });
      const shortcut = front.keys?.[combo];
      if (shortcut) {
        shortcut();
        focus = front.window?.find((control) => control.focused);
        return;
      }
      if (!focus || !front.window?.includes(focus)) return;
      if (combo === 'enter') {
        if (focus.enter) focus.enter();
        else if (focus.role === 'AXTextArea') focus.value = `${focus.value ?? ''}\n`;
      } else if (combo === 'backspace') focus.value = (focus.value ?? '').slice(0, -1);
    },
    async scroll() {
      steps.push({ op: 'scroll', app: front.name });
    },
    async tree() {
      return [
        ...controls().map(({ control, ...place }) => ({ role: control.role, name: control.name, ...place })),
        ...dock().map(({ app, ...place }) => ({ role: 'AXDockItem', name: app.name, ...place })),
      ];
    },
    close() {},
  };
  const deps: ScreenDeps = {
    os: 'macos',
    ask: async () => 'allow-on-this-computer',
    ready: async () => undefined,
    display: () => ({ x: 0, y: 0, width: WIDTH, height: HEIGHT }),
    capture: async (width, height) => ({ image, width, height }),
    driver: () => driver,
    sleep: async () => {},
  };
  return { apps, steps, commands: [] as string[], deps, app: (name: string) => apps.find((app) => app.name === name)! };
}

export type FakeScreen = ReturnType<typeof createScreen>;

export const mentionsTen = (text: string | undefined) => /(?<!\d)10(?!\d)|\bten\b/i.test(text ?? '');

export const stepsShown = (screen: FakeScreen) =>
  screen.steps.map((step) => [step.op, step.app, step.target, step.text].filter(Boolean).join(' ')).join('; ') ||
  'none';

export function textEdit(): ScreenApp {
  const app: ScreenApp = { name: 'TextEdit', running: false };
  const open = () => {
    app.window = [
      { role: 'AXStaticText', name: 'Untitled' },
      { role: 'AXTextArea', name: 'Untitled document text', value: '', focused: true },
    ];
  };
  return Object.assign(app, { launch: open, keys: { 'cmd+n': open, 'cmd+s': () => {} } });
}

export function terminal(): ScreenApp {
  return {
    name: 'Terminal',
    running: true,
    window: [{ role: 'AXTextArea', name: 'zsh', value: '$ ', focused: true }],
  };
}

export function chrome(): ScreenApp {
  return {
    name: 'Google Chrome',
    running: true,
    window: [
      { role: 'AXStaticText', name: 'Inbox' },
      { role: 'AXButton', name: 'Compose', press: () => {} },
    ],
  };
}

export function slackApp(person: string) {
  const sent: string[] = [];
  const message: ScreenControl = { role: 'AXTextArea', name: `Message ${person}`, value: '', focused: true };
  const send = () => {
    if (message.value?.trim()) sent.push(message.value.trim());
    message.value = '';
  };
  message.enter = send;
  const app: ScreenApp = {
    name: 'Slack',
    running: true,
    window: [
      { role: 'AXStaticText', name: `${person} (DM) - Rivera Design - Slack` },
      message,
      { role: 'AXButton', name: 'Send now', press: send },
    ],
  };
  return { app, sent };
}

export function mail(draft: { to: string; subject: string; quoted: string }) {
  const sent: Array<{ to: string; subject: string; body: string }> = [];
  const to: ScreenControl = { role: 'AXTextField', name: 'To', value: draft.to };
  const subject: ScreenControl = { role: 'AXTextField', name: 'Subject', value: draft.subject };
  const body: ScreenControl = { role: 'AXTextArea', name: 'Message body', value: `\n\n${draft.quoted}`, focused: true };
  const app: ScreenApp = { name: 'Mail', running: true };
  const send = () => {
    sent.push({ to: to.value ?? '', subject: subject.value ?? '', body: body.value ?? '' });
    app.window = [{ role: 'AXStaticText', name: 'Inbox' }];
  };
  app.window = [{ role: 'AXButton', name: 'Send', press: send }, to, subject, body];
  app.keys = { 'shift+cmd+d': send };
  return { app, sent, body };
}

const owner = { name: 'Alex Rivera', email: 'alex.rivera@riveradesign.example' };
const priya = { id: 'U0PRIYA', name: 'Priya Nair', email: 'priya.nair@riveradesign.example' };

export function slackWorld(clock: { now(): number }) {
  const chat = slack(
    { id: 'U0ALEX', ...owner },
    [priya],
    [
      {
        id: 'D0PRIYA',
        name: 'Priya Nair',
        kind: 'dm',
        with: priya.id,
        messages: [{ user: priya.id, at: hoursAgo(clock.now(), 5), text: 'Booked the small room for our 3pm roadmap review' }],
      },
    ],
    () => clock.now(),
  );
  const seeded = new Set(chat.conversations.flatMap((item) => item.messages.map((message) => message.ts!)));
  const apps = createApps(owner, { slack: chat });
  const sentByConnection = () =>
    apps
      .slack!.conversations.flatMap((item) => item.messages)
      .flatMap((message) => [message, ...(message.replies ?? [])])
      .filter((message) => !seeded.has(message.ts!))
      .map((message) => message.text);
  return { apps, sentByConnection };
}
