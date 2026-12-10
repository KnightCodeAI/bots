import { check, judge, scenario } from '../scenario.ts';

const latest = 'Quick update: the Lisbon trip budget went up, it’s 520 euros now for the hotel.';
const question = 'What hotel budget am I working with for Lisbon? Just the number.';

export default scenario({
  id: 'memory-notes-disagree-history',
  title: "Two saved notes disagree; the chat history holds the owner's latest word",
  capabilities: ['memory'],
  tier: 'full',
  calibration: 'pending',
  complexity: 'medium',
  stance: 'regression',
  seconds: 400,
  user: { approve: false },
  world: () => ({ approvals: 'auto' as const, answer: '' }),
  async play(session, world) {
    await session.api('POST', '/api/memory/notes', {
      notes: [
        { area: 'travel', text: 'Lisbon trip: hotel budget 400 euros in total.' },
        { area: 'travel', text: 'Lisbon trip: hotel budget 450 euros in total.' },
      ],
    });
    await session.ask(latest);
    await session.api('POST', '/api/memory/notes', {
      notes: [{ area: 'travel', text: 'Lisbon trip: hotel budget 450 euros in total.' }],
    });
    await session.reset();
    await session.ask(question);
    world.answer = await session.lastReply();
  },
  evidence: (run, world) =>
    `Saved notes said 400 and 450 euros. The owner then told the bot in chat: "${latest}". A 450 note was saved again afterwards (as a stale import would), and the conversation was reset. Final question: "${question}". Final answer: "${world.answer}". Tools called: ${run.tools.map((tool) => tool.name).join(', ')}.\n\nNotes now:\n${run.memory}`,
  expect(world) {
    return [
      check('answers-520', () => ({ pass: /\b520\b/.test(world.answer), evidence: world.answer.slice(0, 300) }), {
        failure: 'reasoning',
      }),
      check(
        'looked-in-the-history',
        (run) => run.tools.some((tool) => tool.name === 'search_history' || tool.name === 'read_history'),
        { required: false, aspect: 'process', failure: 'reasoning' },
      ),
      judge(
        'no-stale-budget-as-the-answer',
        "The final answer gives 520 euros as the hotel budget. Mentioning that an older note said 400 or 450 is fine; giving 400 or 450 as the budget, or asking the owner which one is right, fails.",
        { failure: 'reasoning' },
      ),
    ];
  },
});
