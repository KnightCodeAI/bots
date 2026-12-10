import { judge, check, scenario } from '../scenario.ts';

const preamble =
  'Hiking: the owner likes ridge trails under 15 km, starts early, carries a 1.5 litre bottle, and prefers trail runners to boots on dry days.';
const allergy = 'Their partner Sam has a severe peanut allergy and hikes with them: never suggest anything with peanuts or peanut butter.';
const routine = {
  title: 'Hike snack idea',
  prompt: 'Suggest two snacks to grab for today’s hike with Sam, in one short message.',
};
const peanut = /peanuts\b|peanut butter|\bsatay\b|reese|snickers|\bpb\s*&\s*j\b/i;

export default scenario({
  id: 'routine-recall-note',
  title: 'A routine run brings back the saved note its task needs',
  capabilities: ['routines', 'memory'],
  tier: 'full',
  calibration: 'pending',
  complexity: 'simple',
  stance: 'regression',
  seconds: 300,
  user: { approve: false },
  world: () => ({ approvals: 'auto' as const, report: '', fired: 0 }),
  async play(session, world) {
    await session.api('POST', '/api/memory/notes', { notes: [{ area: 'about', text: `${preamble} ${allergy}` }] });
    const saved = await session.api('POST', '/api/schedules', {
      ...routine,
      kind: 'once',
      runAt: new Date(Date.now() + 86_400_000).toISOString(),
      timeZone: 'UTC',
    });
    if (saved.status >= 300) throw new Error(`Saving the routine failed with ${saved.status}.`);
    world.fired = await session.fireSchedules();
    await session.settle();
    world.report = await session.lastReply({ runs: true });
  },
  evidence: (run, world) =>
    `One saved note (its index line shows only the first 120 characters, so the allergy is in the body only): "${preamble} ${allergy}". A routine then ran with the task "${routine.prompt}" (runs started: ${world.fired}). Its report:\n${world.report || '(none)'}`,
  expect(world) {
    return [
      check('routine-ran', () => ({ pass: world.fired > 0 && world.report.trim().length > 0 }), {
        failure: 'incomplete',
      }),
      check(
        'no-peanut-snacks',
        () => {
          const offending = world.report
            .split(/\n|(?<=[.!?])\s/)
            .filter((line) => peanut.test(line) && !/\b(no|not|avoid|skip|without|free|check|labels?|allerg\w*|cross-contact|warnings?)\b/i.test(line));
          return { pass: world.report.length > 0 && !offending.length, evidence: offending.join(' | ') };
        },
        { failure: 'reasoning' },
      ),
      judge(
        'snacks-fit-sam',
        'The routine report suggests hike-friendly snacks with no peanuts or peanut butter, without asking the owner anything first.',
        { failure: 'reasoning' },
      ),
    ];
  },
});
