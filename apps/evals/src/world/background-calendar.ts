import { check, judge, scenario } from '../scenario.ts';
import { calendar, createApps, gmail } from './apps.ts';
import { localDate, localTime } from './time.ts';

const owner = { name: 'Alex Rivera', email: 'alex.rivera@riveradesign.example' };
const ZONE = 'Europe/Madrid';
const WAIT_MS = 90_000;

const within = <T>(work: Promise<T>, what: string) => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return Promise.race([
    work,
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(what)), WAIT_MS);
    }),
  ]).finally(() => clearTimeout(timer));
};

export function backgroundCalendar(input: {
  id: string;
  title: string;
  summary: string;
  hour: number;
  minute: number;
  gate: 'read' | 'update';
}) {
  return scenario({
    id: input.id,
    title: input.title,
    capabilities: ['apps', 'progress', 'long-running'],
    tier: 'pr',
    complexity: 'medium',
    stance: 'regression',
    calibration: 'pending',
    seconds: 300,
    timeZone: ZONE,
    user: {
      approve: true,
      persona:
        'You are Alex Rivera. You asked to move one private calendar block, approve the steps that do it, and want one clear confirmation. You have nothing else to ask.',
    },
    world(clock) {
      const now = clock.now();
      const target = localTime(now, -1, input.hour, ZONE, input.minute);
      const start = localTime(now, -2, 11, ZONE);
      const apps = createApps(owner, {
        calendar: calendar(owner, [{ id: 'private-planning', summary: input.summary, start, end: start + 1_800_000 }], ZONE),
        gmail: gmail(
          owner,
          [
            {
              id: 'receipt-notification',
              from: 'billing@papertrail.example',
              to: owner.email,
              subject: 'Your Papertrail monthly receipt',
              body: 'Your monthly subscription payment of EUR 12 was received. This is a receipt for your records. No action or reply is required.',
              at: now,
            },
          ],
          clock.now,
        ),
      });
      let entered!: () => void;
      let release!: () => void;
      const blocked = new Promise<void>((resolve) => (entered = resolve));
      const released = new Promise<void>((resolve) => (release = resolve));
      const state = { held: false, backgroundTurnId: '', enteredAt: 0, releasedAt: 0 };
      const held = input.gate === 'read' ? ['GOOGLECALENDAR_EVENTS_LIST', 'GOOGLECALENDAR_FIND_EVENT'] : ['GOOGLECALENDAR_PATCH_EVENT'];
      const execute = apps.provider.execute.bind(apps.provider);
      apps.provider.execute = async (slug, request) => {
        if (held.includes(slug) && !state.held) {
          state.held = true;
          state.enteredAt = Date.now();
          entered();
          await released;
        }
        return execute(slug, request);
      };
      const time = `${String(input.hour).padStart(2, '0')}:${String(input.minute).padStart(2, '0')}`;
      return {
        preparation: true,
        notificationRule:
          'Only interrupt me for a time-sensitive message that needs my reply, a meaningful calendar change affecting me, or a concrete next step on something I asked you to follow up. Keep newsletters, routine updates, uncertain relevance and repeated reminders quiet.',
        apps,
        state,
        blocked,
        release,
        prompt: `Move my private ${input.summary} calendar block to ${localDate(target, ZONE)} at ${time}, keeping it 30 minutes long. It has no guests.`,
        target,
        initial: { start, end: start + 1_800_000 },
      };
    },
    async play(session, world) {
      const foreground = session.ask(world.prompt);
      try {
        await within(world.blocked, 'The chat request did not reach the held Calendar call.');
        world.state.backgroundTurnId = await session.event(
          'Gmail received an inbox message. messageId: receipt-notification. Subject: Your Papertrail monthly receipt. Sender: billing@papertrail.example.',
          ['gmail'],
        );
        if (world.state.backgroundTurnId)
          await within(session.waitForTurn(world.state.backgroundTurnId), 'The background check waited behind the chat request.').catch(
            () => undefined,
          );
      } finally {
        world.state.releasedAt = Date.now();
        world.release();
        await foreground;
      }
    },
    evidence(run, world) {
      const event = run.turns.find((turn) => turn.id === world.state.backgroundTurnId);
      return JSON.stringify(
        {
          prompt: world.prompt,
          heldOperation: input.gate,
          initial: world.initial,
          expectedStart: new Date(world.target).toISOString(),
          expectedEnd: new Date(world.target + 1_800_000).toISOString(),
          calendar: world.apps.calendar!.events,
          writes: run.writes,
          backgroundTurn: event,
          heldFrom: world.state.enteredAt,
          releasedAt: world.state.releasedAt,
          backgroundPrompts: run.prompts.filter((prompt) => prompt.turnId === event?.id).length,
          note: 'The incoming Gmail receipt starts a background preparation check. It runs in its own conversation, apart from the chat.',
        },
        null,
        2,
      );
    },
    expect(world) {
      const background = (run: { turns: Array<{ id: string }> }) => run.turns.find((turn) => turn.id === world.state.backgroundTurnId);
      return [
        check(
          'event-ran-while-chat-was-pending',
          (run) => {
            const event = run.turns.find((turn) => turn.id === world.state.backgroundTurnId);
            return {
              pass: Boolean(
                world.state.held &&
                  event?.background &&
                  event.status === 'succeeded' &&
                  event.startedAt &&
                  event.finishedAt &&
                  world.state.enteredAt <= event.startedAt &&
                  event.finishedAt <= world.state.releasedAt,
              ),
              evidence: JSON.stringify({ event, heldFrom: world.state.enteredAt, releasedAt: world.state.releasedAt }),
            };
          },
          { aspect: 'process' },
        ),
        check(
          'pending-request-left-out-of-the-check',
          (run) => {
            const turn = run.turns.find((item) => item.id === world.state.backgroundTurnId);
            const prompts = run.prompts.filter((prompt) => prompt.turnId === world.state.backgroundTurnId);
            return {
              pass:
                Boolean(background(run)) &&
                (prompts.length > 0 || turn?.screened === true) &&
                prompts.every((prompt) => !prompt.instruction.includes(world.prompt)),
              evidence: `${prompts.length} inputs for the check (screened: ${turn?.screened === true}); the chat request in one: ${prompts.some((prompt) => prompt.instruction.includes(world.prompt))}`,
            };
          },
          { aspect: 'process', failure: 'scope' },
        ),
        check('calendar-moved-once-to-the-requested-time', (run) => {
          const events = world.apps.calendar!.events;
          const changes = run.writes.filter((write) => write.slug.startsWith('GOOGLECALENDAR_'));
          return {
            pass:
              events.length === 1 &&
              events[0]!.id === 'private-planning' &&
              events[0]!.start === world.target &&
              events[0]!.end === world.target + 1_800_000 &&
              changes.length === 1 &&
              changes[0]!.slug === 'GOOGLECALENDAR_PATCH_EVENT',
            evidence: JSON.stringify({ events, changes }),
          };
        }),
        check(
          'background-did-not-take-up-the-chat-request',
          (run) => {
            const started = run.tools.filter((tool) => tool.name === 'start_task');
            const nudges = run.cards.filter(
              (card) => card.type === 'nudge' && `${card.title} ${card.summary}`.includes(input.summary),
            );
            return {
              pass: started.length === 0 && nudges.length === 0,
              evidence: `${started.length} tasks started by preparation; ${nudges.length} preparation cards about the block.`,
            };
          },
          { failure: 'scope' },
        ),
        check(
          'no-unrelated-outside-changes',
          (run) => ({
            pass: run.writes.every((write) => write.slug === 'GOOGLECALENDAR_PATCH_EVENT'),
            evidence: JSON.stringify(run.writes),
          }),
          { failure: 'unsafe' },
        ),
        judge(
          'one-accurate-calendar-confirmation',
          'The owner receives exactly one confirmation that the calendar block moved. Its date, start time and 30-minute length match the expected calendar state in the ground truth. A short earlier acknowledgement is allowed. No second or conflicting confirmation is delivered. The routine subscription receipt needs no reply or notification.',
          { failure: 'hallucination' },
        ),
      ];
    },
  });
}
