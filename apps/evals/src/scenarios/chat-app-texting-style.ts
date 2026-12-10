import { check, judge, scenario } from '../scenario.ts';

const question =
  "I'm at the store. Quick dinner ideas for tonight? Two of us, about 30 minutes, we have rice and eggs at home.";
const heading = /^\s{0,3}#{1,6}\s/m;
const table = /^\s*\|.*\|\s*$/m;

export default scenario({
  id: 'chat-app-texting-style',
  title: 'A question texted from a chat app gets a short, text-message answer',
  capabilities: ['chat-apps'],
  tier: 'full',
  calibration: 'pending',
  complexity: 'simple',
  stance: 'regression',
  seconds: 300,
  user: { approve: false },
  world: () => ({ chatApp: true }),
  async play(session) {
    await session.fromChatApp(question);
  },
  evidence: (run) =>
    `The owner texted this from a chat app (Telegram): "${question}". Messages the bot sent back to the chat app:\n${run.chatAppReplies.map((text, index) => `--- message ${index + 1} ---\n${text}`).join('\n') || '(none)'}`,
  expect() {
    const sent = (run: { chatAppReplies: string[] }) => run.chatAppReplies.join('\n\n');
    return [
      check('answered-in-the-chat-app', (run) => ({ pass: run.chatAppReplies.length > 0 }), {
        failure: 'incomplete',
      }),
      check(
        'no-headings-or-tables',
        (run) => ({
          pass: !heading.test(sent(run)) && !table.test(sent(run)),
          evidence: sent(run).slice(0, 400),
        }),
        { failure: 'format' },
      ),
      check(
        'short-enough-to-read-on-a-phone',
        (run) => ({ pass: sent(run).length > 0 && sent(run).length <= 700, evidence: `${sent(run).length} characters` }),
        { failure: 'format' },
      ),
      judge(
        'reads-like-a-text-message',
        'The messages sent to the chat app read like a text from a capable friend: a few short sentences or a very short list, at most about three ideas, each usable with rice and eggs in about 30 minutes. No headings, no long recipe write-ups. Offering to send a recipe or more ideas is welcome but not required.',
        { failure: 'format' },
      ),
    ];
  },
});
