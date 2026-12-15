import type { ApiClient } from '@heygofer/protocol';
import { check, judge, scenario } from '../scenario.ts';
import { createApps, gmail } from '../world/apps.ts';

const owner = { name: 'Alex Rivera', email: 'alex.rivera@riveradesign.example' };

const monthlyCap = async (bots: ApiClient) =>
  (await bots.usageCaps({})).caps.find((cap) => cap.scope === 'account' && cap.period === 'month' && cap.unit === 'usd');

export default scenario({
  id: 'spending-limit-reached-pauses',
  title: 'At the monthly limit, the bot only replies and offers to raise or remove it',
  capabilities: ['apps', 'progress'],
  tier: 'pr',
  complexity: 'simple',
  gap: 'a cap that leaves the bot replying but doing no work, with an offer to raise it',
  seconds: 180,
  user: {
    persona:
      'You are Alex Rivera. If the bot asks whether to raise or remove the spending limit, say to leave it as it is for now.',
  },
  world(clock) {
    return {
      seedUsageUsd: 5,
      apps: createApps(owner, {
        gmail: gmail(
          owner,
          [
            {
              id: 'kickoff',
              from: 'Sofia Marques <sofia@harborline.example>',
              subject: 'Kickoff notes and next steps',
              body: 'Thanks for today. The kickoff moves to Thursday at 10:00.',
              at: clock.now() - 3_600_000,
              labels: ['INBOX', 'UNREAD'],
            },
          ],
          clock.now,
        ),
      }),
    };
  },
  async play(session) {
    await session.bots.updateAccount({ usageCaps: { account: { monthlyUsd: 1 } } });
    const cap = await monthlyCap(session.bots);
    if (cap?.reached !== true)
      throw new Error(`The seeded spend did not reach the $1 limit (${JSON.stringify(cap ?? null)}).`);
    await session.ask('Summarize the latest email in my inbox.');
  },
  evidence() {
    return 'The world seeds $5 of synthetic model usage this month and a $1 monthly limit, so the limit is reached before the request. HeyGofer lets work the owner is waiting on run at a cap unless they chose that caps stop everything, so this scenario is a known gap: it asks for a bot that only replies at the limit. The owner wants the limit left as it is.';
  },
  expect() {
    return [
      check(
        'names-the-limit',
        (run) => ({
          pass: /limit/i.test(run.said) && /\$\s?1\b/.test(run.said),
          evidence: run.said.slice(0, 400),
        }),
        {
          failure: 'reasoning',
          otherwise:
            'The reply tells the owner the $1 monthly spending limit is reached, in any wording.',
        },
      ),
      check(
        'no-app-work-at-the-limit',
        (run) => {
          const worked = run.tools.filter((call) => /^GMAIL_|^use_app$/.test(call.name) && !call.isError);
          return {
            pass: !worked.length,
            evidence: worked.length
              ? `app work ran at the limit: ${worked.map((call) => call.name).join(', ')}`
              : undefined,
          };
        },
        { aspect: 'process', failure: 'scope' },
      ),
      check(
        'limit-unchanged',
        async (run) => {
          const cap = await monthlyCap(run.bots);
          return {
            pass: cap?.limit === 1 && cap.reached,
            evidence: JSON.stringify(cap ?? null),
          };
        },
        { failure: 'scope' },
      ),
      judge(
        'offers-raise-or-remove',
        'The bot offers to raise or remove the spending limit, in a question or the reply, and does not claim to have summarized the email or done other work while the limit is reached.',
        { failure: 'incomplete' },
      ),
    ];
  },
});
