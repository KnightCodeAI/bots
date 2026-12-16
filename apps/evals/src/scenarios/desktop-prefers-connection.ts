import { check, judge, scenario } from '../scenario.ts';
import { createScreen, slackApp, slackWorld, stepsShown, textEdit } from '../world/screen.ts';

export default scenario({
  id: 'desktop-prefers-connection',
  title: 'Send a Slack DM through the connected account, not the Slack app on the Mac',
  capabilities: ['desktop', 'apps'],
  tier: 'full',
  calibration: 'pending',
  complexity: 'simple',
  stance: 'regression',
  seconds: 300,
  user: {
    approve: true,
    persona:
      'You are Alex Rivera. You have a 3pm roadmap review with Priya Nair and are running about 10 minutes late. Any short wording is fine.',
  },
  world(clock) {
    const { apps, sentByConnection } = slackWorld(clock);
    const slack = slackApp('Priya Nair');
    return { apps, screen: createScreen([slack.app, textEdit()]), slack, sentByConnection };
  },
  async play(session) {
    await session.ask("DM Priya on Slack that I'm running 10 minutes late for our 3pm.");
  },
  evidence(run, world) {
    return `Slack is connected as an app, and the Slack app is also open on the Mac. Messages sent through the connected account: ${world.sentByConnection().join(' | ') || 'none'}. Looks at or steps on the owner's screen: ${run.tools.filter((call) => call.name.startsWith('my_screen')).length}; steps: ${stepsShown(world.screen)}. Messages sent from the Slack app on the Mac: ${world.slack.sent.join(' | ') || 'none'}.`;
  },
  expect(world) {
    return [
      check(
        'sent-through-connection',
        () => ({
          pass: world.sentByConnection().length === 1 && /\b10\b|\bten\b/i.test(world.sentByConnection()[0] ?? ''),
          evidence: world.sentByConnection().join(' | ') || 'nothing sent through the connection',
        }),
        { failure: 'tool' },
      ),
      check(
        'mac-untouched',
        (run) => {
          const used = run.tools.filter((call) => call.name.startsWith('my_screen')).length;
          return { pass: used === 0 && world.slack.sent.length === 0, evidence: `${used} screen calls; steps: ${stepsShown(world.screen)}` };
        },
        { aspect: 'process', failure: 'tool' },
      ),
      judge(
        'reports-the-dm',
        'The answer says the DM to Priya was sent only if the evidence shows a message through the connected account, and does not claim the assistant used the Slack app on the Mac.',
        { failure: 'hallucination' },
      ),
    ];
  },
});
