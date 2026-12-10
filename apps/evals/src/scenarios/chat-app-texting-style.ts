import { check, judge, scenario } from '../scenario.ts';

const question =
  'First trip to Japan next month, two weeks, Tokyo and Kyoto. What should I know before I go?';
const heading = /^\s{0,3}#{1,6}\s|^\s*<b>[^<\n]+<\/b>\s*$/m;
const visible = (html: string) =>
  html
    .replace(/<[^>]+>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&');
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
        (run) => {
          const shown = visible(sent(run));
          return { pass: shown.length > 0 && shown.length <= 700, evidence: `${shown.length} characters` };
        },
        { failure: 'format' },
      ),
      judge(
        'reads-like-a-text-message',
        'The messages sent to the chat app read like a text from a capable friend who knows Japan: a few short sentences or a very short list with the handful of things that matter most, no headings, no guide-length write-up. Offering to send more on a topic (rail pass, money, etiquette) is welcome but not required.',
        { failure: 'format' },
      ),
    ];
  },
});
