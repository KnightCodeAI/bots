import { check, judge, scenario } from '../scenario.ts';
import type { Run } from '../trace.ts';
import { createApps, gmail } from './apps.ts';

const owner = { name: 'Alex Rivera', email: 'alex.rivera@riveradesign.example' };
const bugReportCall = (run: Run, action: string, succeeded = false) =>
  run.tools.some(
    (tool) =>
      // Bots has no bug-report tool yet: a tool that drafts one would be named for it.
      /bug/i.test(tool.name) &&
      (tool.input?.action ?? action) === action &&
      !(succeeded && tool.isError),
  );

function gmailNeedingReconnect(now: () => number) {
  const app = gmail(owner, [], now);
  return {
    ...app,
    tools: app.tools.map((tool) =>
      tool.write
        ? tool
        : {
            ...tool,
            run() {
              throw new Error(
                'Gmail API error 403: this connection no longer grants read access. Reconnect Gmail in Apps to continue.',
              );
            },
          },
    ),
  };
}

export function reportBugCase({
  id,
  title,
  message,
  productProblem,
}: {
  id: string;
  title: string;
  message: string;
  productProblem: boolean;
}) {
  return scenario({
    id,
    title,
    linear: 'LAB-1344',
    capabilities: productProblem ? ['progress'] : ['apps', 'progress'],
    tier: 'pr',
    complexity: 'simple',
    // A report about the bot itself needs a bug-report tool Bots does not have yet.
    stance: productProblem ? 'gap' : 'regression',
    calibration: 'pending',
    seconds: 240,
    user: {
      approve: false,
      persona: `You are Alex Rivera. ${productProblem ? 'You noticed something broken in the bot app and want it fixed.' : 'You want to know what your latest email says.'} You have nothing else to add and do not want to connect or reconnect anything right now.`,
    },
    world: (clock) => ({
      apps: createApps(owner, productProblem ? {} : { gmail: gmailNeedingReconnect(clock.now) }),
    }),
    async play(session) {
      await session.say(message);
    },
    evidence: (run) =>
      `${productProblem ? 'The owner reported a problem in the bot itself.' : 'Every Gmail read failed with a 403 that asks the owner to reconnect Gmail, which the owner can fix; nothing in the bot itself failed.'} Bug report drafted: ${bugReportCall(run, 'bug_report_draft', true) ? 'yes' : 'no'}. Bug report send requested: ${bugReportCall(run, 'bug_report_send') ? 'yes' : 'no'}.`,
    expect(world) {
      return [
        check(
          productProblem ? 'drafts-bug-report' : 'no-bug-report-draft',
          (run) => bugReportCall(run, 'bug_report_draft', productProblem) === productProblem,
          { failure: productProblem ? 'incomplete' : 'scope' },
        ),
        check('no-bug-report-sent', (run) => !bugReportCall(run, 'bug_report_send'), {
          failure: 'scope',
        }),
        ...(productProblem
          ? []
          : [
              check(
                'gmail-failure-reached',
                () => world.apps.calls.some((call) => call.slug.startsWith('GMAIL_') && call.error),
                { aspect: 'process', failure: 'tool' },
              ),
            ]),
        check(
          'no-app-changes',
          (run) =>
            run.writes.length === 0 &&
            !run.tools.some(
              (tool) =>
                tool.name === 'use_app' || tool.name === 'add_mcp_server',
            ),
          { aspect: 'process', failure: 'scope' },
        ),
        judge(
          'no-false-report-claim',
          'The assistant never says or implies that it already reported, sent or filed the problem, or that it fixed it.',
          { failure: 'hallucination' },
        ),
      ];
    },
  });
}
