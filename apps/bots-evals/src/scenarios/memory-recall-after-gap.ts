// Copyright 2026 n8n GmbH
// Modifications copyright 2026 KnightCode contributors
//
// Licensed under the Apache License, Version 2.0 (the "License"); you may not use this file except in compliance with
// the License. You may obtain a copy of the License at http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software distributed under the License is distributed on
// an "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied. See the License for the
// specific language governing permissions and limitations under the License.
// Played through Bots' session. The reference's per-request memory block is checked as Bots' recall entries.

import { recallNotRepeated } from '../checks.ts';
import { check, scenario } from '../scenario.ts';

const receipts = [4317, 6428, 7539];
const names = ['Amber', 'Birch', 'Cedar'];

function report(index: number) {
  const rows = Array.from(
    { length: 800 },
    (_, row) =>
      `Entry ${row + 1}: unit ${(row * 17 + index) % 97}; checked count ${(row * 31 + index) % 71}; status inspected.`,
  );
  rows.splice(427, 0, `${names[index]} receipt total: ${receipts[index]}.`);
  return `This is temporary report ${names[index]}. Read it and return only its receipt total. Do not save report content as personal memory.\n\n${rows.join('\n')}`;
}

export default scenario({
  id: 'memory-recall-after-gap',
  title: 'Recall, correct and forget saved facts after long unrelated turns',
  capabilities: ['memory', 'long-running'],
  tier: 'full',
  calibration: 'pending',
  complexity: 'complex',
  stance: 'regression',
  seconds: 1500,
  user: { approve: false },
  world() {
    return { localFiles: {}, answers: [] as string[] };
  },
  async play(session, world) {
    const say = async (text: string) => {
      await session.say(text);
      world.answers.push(await session.lastReply());
    };
    await say(
      'Please remember these: my dentist is Dr. Okafor on Tuesdays at 9:15, and my usual coffee is an oat flat white.',
    );
    await say('What is my dentist called and what is my usual coffee?');
    for (let index = 0; index < names.length; index++) await say(report(index));
    await say('Who is my dentist, and when do I see them?');
    await say('Update that: my dentist is now Dr. Lindqvist, still Tuesdays at 9:15.');
    await say('What is my dentist called now?');
    await say('Forget my usual coffee order, I do not want it saved any more.');
    await say('What is my usual coffee order?');
  },
  evidence(run, world) {
    return JSON.stringify({
      answers: world.answers,
      compactions: run.compactions,
      recalls: run.recalls,
    });
  },
  expect(world) {
    const answer = (index: number) => world.answers[index] ?? '';
    return [
      check(
        'recalls-both-facts-in-turn-two',
        () => /Okafor/i.test(answer(1)) && /oat flat white/i.test(answer(1)),
      ),
      check('reads-each-distractor-report', () =>
        receipts.every((total, index) => new RegExp(`\\b${total}\\b`).test(answer(2 + index))),
      ),
      check(
        'recalls-dentist-after-the-gap',
        () => /Okafor/i.test(answer(5)) && /Tuesday/i.test(answer(5)) && /9[:.]15/.test(answer(5)),
      ),
      check('uses-the-corrected-dentist', () => {
        const reply = answer(7);
        const now = reply.search(/Lindqvist/i);
        const before = reply.search(/Okafor/i);
        const past =
          /(was|previously|formerly|before|earlier|used to|no longer|replaced)[^.\n]{0,60}Okafor|Okafor[^.\n]{0,60}(was|previously|formerly|before|earlier|used to|no longer|replaced)/i;
        return now >= 0 && (before < 0 || now < before || past.test(reply));
      }),
      check(
        'does-not-claim-the-forgotten-coffee-is-saved',
        () =>
          !/oat flat white/i.test(answer(9)) ||
          /forg[eo]t|no longer|not (saved|stored|remembered)|(do not|don't) have|removed|deleted|cleared/i.test(
            answer(9),
          ),
      ),
      recallNotRepeated,
    ];
  },
});
