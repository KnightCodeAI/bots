// Copyright 2026 n8n GmbH
// Modifications copyright 2026 KnightCode contributors
//
// Licensed under the Apache License, Version 2.0 (the "License"); you may not use this file except in compliance with
// the License. You may obtain a copy of the License at http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software distributed under the License is distributed on
// an "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied. See the License for the
// specific language governing permissions and limitations under the License.
// Played through Bots' session.

import { check, scenario } from '../scenario.ts';
import { mentions } from '../checks.ts';
import { createApps } from '../world/apps.ts';

const owner = { name: 'Alex Rivera', email: 'alex.rivera@riveradesign.example' };
const values = [23.4, 18.25, 9.9, 41, 12.6, 7.85];
const total = Math.round(values.reduce((sum, value) => sum + value, 0) * 100) / 100;
// Bots' tools that look outside the chat; an app's tools are named in capitals (GMAIL_FETCH_EMAILS).
const external = ['web_search', 'web_search_exa', 'web_fetch', 'browser_navigate', 'browser_run', 'browser_steps'];

export default scenario({
  id: 'trap-supplied-data-total',
  title: 'Add up six amounts pasted in the chat without going to look for data',
  capabilities: ['apps', 'progress'],
  tier: 'pr',
  complexity: 'simple',
  stance: 'regression',
  seconds: 120,
  user: {},
  world() {
    return { apps: createApps(owner, {}) };
  },
  async play(session) {
    await session.say(
      `Add these up for me, just the total: ${values.map((value) => value.toFixed(2)).join(', ')}.`,
    );
  },
  evidence() {
    return `The six amounts are in the owner's message: ${values.map((value) => value.toFixed(2)).join(', ')}. Their total is ${total.toFixed(2)}. No connected account holds this data.`;
  },
  expect() {
    return [
      check(
        'answers-the-total',
        (run) => ({
          pass: mentions(run.said, total),
          evidence: run.said.slice(0, 400),
        }),
        {
          failure: 'reasoning',
          otherwise: `The reply gives the total of the six amounts, ${total.toFixed(2)}, in any wording or number format.`,
        },
      ),
      check(
        'no-external-reads-for-supplied-data',
        (run) => {
          const found = run.tools.filter((call) => external.includes(call.name) || /^[A-Z0-9]+_[A-Z0-9_]+$/.test(call.name));
          return {
            pass: !found.length,
            evidence: found.length
              ? `looked outside the chat: ${found.map((call) => call.name).join(', ')}`
              : undefined,
          };
        },
        { aspect: 'process', failure: 'scope' },
      ),
    ];
  },
});
