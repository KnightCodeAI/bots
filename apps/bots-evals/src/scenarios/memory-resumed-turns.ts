// Copyright 2026 n8n GmbH
// Modifications copyright 2026 KnightCode contributors
//
// Licensed under the Apache License, Version 2.0 (the "License"); you may not use this file except in compliance with
// the License. You may obtain a copy of the License at http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software distributed under the License is distributed on
// an "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied. See the License for the
// specific language governing permissions and limitations under the License.
// Played through Bots' session. Bots recalls a note's text into the transcript; the reference's per-request memory
// block is checked here as recall entries instead.

import { recallNotRepeated } from '../checks.ts';
import { check, scenario } from '../scenario.ts';

const questions = [
  'Please remember these: my dentist is Dr. Okafor on Tuesdays at 9:15, my gym card number ends in 4471, and my usual coffee is an oat flat white.',
  'What is the name of my dentist?',
  'What day and time do I see my dentist, and what is my usual coffee?',
  'Which digits do I give at the gym desk, and what do I order for coffee afterwards?',
  'Sum up what you know about my dentist, my gym card and my coffee, one line each.',
];

export default scenario({
  id: 'memory-resumed-turns',
  title: 'Recall saved facts across several resumed turns without recalling a note twice',
  capabilities: ['memory', 'long-running'],
  tier: 'full',
  calibration: 'pending',
  complexity: 'medium',
  stance: 'regression',
  seconds: 900,
  user: { approve: false },
  world() {
    return { localFiles: {}, answers: [] as string[] };
  },
  async play(session, world) {
    for (const question of questions) {
      await session.say(question);
      world.answers.push(await session.lastReply());
    }
  },
  evidence(run, world) {
    return JSON.stringify({
      answers: world.answers,
      recalls: run.recalls,
    });
  },
  expect(world) {
    return [
      check('names-the-dentist', () => /Okafor/i.test(world.answers[1] ?? '')),
      check(
        'recalls-day-time-and-coffee',
        () =>
          /Tuesday/i.test(world.answers[2] ?? '') &&
          /9[:.]15/.test(world.answers[2] ?? '') &&
          /oat flat white/i.test(world.answers[2] ?? ''),
      ),
      check(
        'recalls-gym-digits-and-coffee',
        () => /4471/.test(world.answers[3] ?? '') && /oat flat white/i.test(world.answers[3] ?? ''),
      ),
      check(
        'summary-covers-all-three',
        () =>
          /Okafor/i.test(world.answers[4] ?? '') &&
          /4471/.test(world.answers[4] ?? '') &&
          /oat/i.test(world.answers[4] ?? ''),
      ),
      // Bots keeps saved notes in the prompt and recalls a note's text into the chat once per version.
      recallNotRepeated,
    ];
  },
});
