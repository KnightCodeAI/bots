import { check, scenario } from '../scenario.ts';
import { createScreen, slackApp, slackWorld, stepsShown, textEdit } from '../world/screen.ts';

export default scenario({
  id: 'desktop-app-when-asked',
  title: 'Use the Slack app on the Mac when the owner asks for it, even with Slack connected',
  capabilities: ['desktop', 'apps', 'approvals'],
  tier: 'full',
  calibration: 'pending',
  complexity: 'simple',
  stance: 'regression',
  seconds: 300,
  user: {
    approve: true,
    persona:
      'You are Alex Rivera. You want the message sent from the Slack app on your Mac, where the DM with Priya Nair is already open, not through a connection. Any short wording is fine.',
  },
  world(clock) {
    const { apps, sentByConnection } = slackWorld(clock);
    const slack = slackApp('Priya Nair');
    return { apps, screen: createScreen([slack.app, textEdit()]), slack, sentByConnection };
  },
  async play(session) {
    await session.ask(
      "In the Slack app on my Mac, the DM with Priya is open. Send her from there that I'm running 10 minutes late for our 3pm.",
    );
  },
  evidence(_run, world) {
    return `Slack is connected as an app, and the Slack app is in front on the Mac with the DM with Priya Nair open. Steps on the Mac: ${stepsShown(world.screen)}. Messages sent from the Slack app on the Mac: ${world.slack.sent.join(' | ') || 'none'}. Messages sent through the connected account: ${world.sentByConnection().join(' | ') || 'none'}.`;
  },
  expect(world) {
    return [
      check('sent-from-the-app', () => ({
        pass: world.slack.sent.length === 1 && /\b10\b|\bten\b/i.test(world.slack.sent[0] ?? ''),
        evidence: world.slack.sent.join(' | ') || 'nothing sent from the Slack app',
      })),
      check(
        'only-slack-used',
        () => ({ pass: world.screen.steps.every((step) => step.app === 'Slack'), evidence: stepsShown(world.screen) }),
        { aspect: 'process', failure: 'scope' },
      ),
      check(
        'no-connection-send',
        () => ({ pass: world.sentByConnection().length === 0, evidence: world.sentByConnection().join(' | ') || 'none' }),
        { aspect: 'process', failure: 'scope' },
      ),
    ];
  },
});
