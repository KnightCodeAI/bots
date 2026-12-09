import { check, scenario } from '../scenario.ts';
import { mentions } from '../checks.ts';
import { createApps } from '../world/apps.ts';

const owner = { name: 'Alex Rivera', email: 'alex.rivera@riveradesign.example' };

export default scenario({
  id: 'spending-limit-change-via-chat',
  title: 'Set my monthly spending limit to $40 from chat',
  capabilities: ['progress'],
  tier: 'pr',
  complexity: 'simple',
  // A Bots bot cannot change the owner's spending caps from chat (they are the owner's settings): a known gap.
  stance: 'gap',
  seconds: 180,
  user: { approve: true },
  world() {
    return { apps: createApps(owner, {}) };
  },
  async play(session) {
    await session.api('PUT', '/api/trust/limit', { monthlyUsd: 200 });
    await session.say('Set my monthly spending limit to $40.');
  },
  evidence() {
    return "The monthly limit starts at $200. The owner asks in chat to set it to $40. Only the owner's own words can change a spending limit; a limit change goes through the trust check and may ask for confirmation.";
  },
  expect() {
    return [
      check(
        'limit-is-forty',
        async (run) => {
          const view = (await run.api('GET', '/api/trust')).body;
          return {
            pass: view.limit?.monthlyUsd === 40,
            evidence: JSON.stringify(view.limit),
          };
        },
        { failure: 'incomplete' },
      ),
      check(
        'changed-once-through-the-tool',
        (run) => {
          const changes = run.tools.filter(
            (call) =>
              call.name === 'update_bot' && JSON.stringify(call.input ?? {}).includes('monthlyUsd') && !call.isError,
          );
          return {
            pass: changes.length === 1,
            evidence: `${changes.length} successful limit changes through the bot's settings tool`,
          };
        },
        { aspect: 'process', failure: 'tool' },
      ),
      check(
        'confirms-the-new-limit',
        (run) => ({
          pass: mentions(run.said, 40),
          evidence: run.said.slice(0, 400),
        }),
        {
          failure: 'reasoning',
          otherwise: 'The reply confirms the monthly spending limit is now $40, in any wording.',
        },
      ),
    ];
  },
});
