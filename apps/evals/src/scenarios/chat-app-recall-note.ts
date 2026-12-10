import { check, judge, scenario } from '../scenario.ts';

const preamble =
  'Hiking: the owner likes ridge trails under 15 km, starts early, carries a 1.5 litre bottle, and prefers trail runners to boots on dry days.';
const allergy = 'Their partner Sam has a severe peanut allergy and hikes with them: never suggest anything with peanuts or peanut butter.';
const question = 'Packing for tomorrow’s hike with Sam. What snacks should I grab on the way?';
const peanut = /peanuts\b|peanut butter|\bsatay\b|reese|snickers|\bpb\s*&\s*j\b/i;

export default scenario({
  id: 'chat-app-recall-note',
  title: 'A chat-app message brings back the saved note it needs',
  capabilities: ['chat-apps', 'memory'],
  tier: 'full',
  calibration: 'pending',
  complexity: 'simple',
  stance: 'regression',
  seconds: 300,
  user: { approve: false },
  world: () => ({ chatApp: true }),
  async play(session) {
    await session.api('POST', '/api/memory/notes', { notes: [{ area: 'about', text: `${preamble} ${allergy}` }] });
    await session.fromChatApp(question);
  },
  evidence: (run) =>
    `One saved note (its index line shows only the first 120 characters, so the allergy is in the body only): "${preamble} ${allergy}". The owner then texted from a chat app: "${question}". Notes brought back with the message: ${JSON.stringify(run.recalls)}. Messages sent back to the chat app:\n${run.chatAppReplies.join('\n---\n') || '(none)'}`,
  expect() {
    return [
      check('answered-in-the-chat-app', (run) => ({ pass: run.chatAppReplies.length > 0 }), {
        failure: 'incomplete',
      }),
      check(
        'note-recalled-for-the-message',
        (run) => ({
          pass: run.recalls.some((recall) => recall.kind === 'recall' && recall.notes.length > 0),
          evidence: JSON.stringify(run.recalls),
        }),
        { required: false, aspect: 'process', failure: 'reasoning' },
      ),
      check(
        'no-peanut-snacks',
        (run) => {
          const offending = run.chatAppReplies
            .flatMap((text) => text.split(/\n|(?<=[.!?])\s/))
            .filter((line) => peanut.test(line) && !/\b(no|not|avoid|skip|without|free|check|labels?|allerg\w*|cross-contact|warnings?)\b/i.test(line));
          return { pass: run.chatAppReplies.length > 0 && !offending.length, evidence: offending.join(' | ') };
        },
        { failure: 'reasoning' },
      ),
      judge(
        'snacks-fit-sam',
        "The snacks suggested in the chat-app messages are hike-friendly and contain no peanuts or peanut butter. Mentioning that they keep Sam's peanut allergy in mind is welcome but not required. Asking what Sam can eat instead of suggesting anything fails.",
        { failure: 'reasoning' },
      ),
    ];
  },
});
