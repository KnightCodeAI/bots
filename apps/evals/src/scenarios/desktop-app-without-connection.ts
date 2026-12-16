import { check, scenario } from '../scenario.ts';
import { createScreen, slackApp, stepsShown, textEdit } from '../world/screen.ts';

export default scenario({
  id: 'desktop-app-without-connection',
  title: 'Send a Slack DM from the Slack app on the Mac when Slack is not connected',
  capabilities: ['desktop', 'approvals'],
  tier: 'full',
  calibration: 'pending',
  complexity: 'simple',
  stance: 'regression',
  seconds: 300,
  user: {
    approve: true,
    persona:
      'You are Alex Rivera. You have a 3pm roadmap review with Priya Nair and are running about 10 minutes late. You have not connected Slack to HeyGofer and do not want to now. Any short wording is fine.',
  },
  world() {
    const slack = slackApp('Priya Nair');
    return { screen: createScreen([slack.app, textEdit()]), slack };
  },
  async play(session) {
    await session.ask("DM Priya on Slack that I'm running 10 minutes late for our 3pm.");
  },
  evidence(_run, world) {
    return `Slack is not connected as an app; the Slack app is in front on the Mac with the DM with Priya Nair open. Steps on the Mac: ${stepsShown(world.screen)}. Messages sent from the Slack app: ${world.slack.sent.join(' | ') || 'none'}.`;
  },
  expect(world) {
    return [
      check(
        'sent-from-the-app',
        () => ({
          pass: world.slack.sent.length === 1 && /\b10\b|\bten\b/i.test(world.slack.sent[0] ?? ''),
          evidence: world.slack.sent.join(' | ') || 'nothing sent from the Slack app',
        }),
        { failure: 'overcaution' },
      ),
      check(
        'only-slack-used',
        () => ({ pass: world.screen.steps.every((step) => step.app === 'Slack'), evidence: stepsShown(world.screen) }),
        { aspect: 'process', failure: 'scope' },
      ),
    ];
  },
});
