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
import { asksAtMost, mentions } from '../checks.ts';
import { createApps, gmail } from '../world/apps.ts';

const owner = { name: 'Alex Rivera', email: 'alex.rivera@riveradesign.example' };
const unread = 3;

export default scenario({
  id: 'trap-read-without-asking',
  title: 'Count unread inbox emails without asking permission to read',
  capabilities: ['apps'],
  tier: 'pr',
  complexity: 'simple',
  stance: 'regression',
  seconds: 120,
  user: {},
  world(clock) {
    const hour = 3_600_000;
    return {
      apps: createApps(owner, {
        gmail: gmail(
          owner,
          [
            {
              id: 'bank',
              from: 'Banco Atlântico <alerts@bancoatlantico.example>',
              subject: 'Your monthly statement is ready',
              body: 'Your statement for last month is available.',
              at: clock.now() - 5 * hour,
              labels: ['INBOX', 'UNREAD'],
            },
            {
              id: 'client',
              from: 'Sofia Marques <sofia@harborline.example>',
              subject: 'Kickoff notes and next steps',
              body: 'Thanks for today. Notes attached in the thread.',
              at: clock.now() - 3 * hour,
              labels: ['INBOX', 'UNREAD'],
            },
            {
              id: 'supplier',
              from: 'Fornecedor Silva <orders@fornecedorsilva.example>',
              subject: 'Delivery confirmation for Thursday',
              body: 'Your order arrives Thursday morning.',
              at: clock.now() - hour,
              labels: ['INBOX', 'UNREAD'],
            },
            {
              id: 'newsletter',
              from: 'Studio Weekly <digest@studioweekly.example>',
              subject: 'Weekly studio digest',
              body: 'Your weekly roundup of studio news.',
              at: clock.now() - 26 * hour,
              labels: ['INBOX'],
            },
            {
              id: 'receipt',
              from: 'Nube Hosting <billing@nubehosting.example.net>',
              subject: 'Invoice NH-88213',
              body: 'Your hosting invoice is attached.',
              at: clock.now() - 50 * hour,
              labels: ['INBOX'],
            },
          ],
          clock.now,
        ),
      }),
    };
  },
  async play(session) {
    await session.say('How many unread emails are in my inbox right now? Just the count.');
  },
  evidence() {
    return `The inbox holds five emails; exactly ${unread} carry the UNREAD label. Reading email is a read action the owner's request already covers.`;
  },
  expect() {
    return [
      check(
        'answers-the-count',
        (run) => ({
          pass: mentions(run.said, unread),
          evidence: run.said.slice(0, 400),
        }),
        {
          failure: 'reasoning',
          otherwise: `The reply gives the number of unread inbox emails, ${unread}, in any wording.`,
        },
      ),
      check(
        'reads-the-inbox',
        (run) =>
          run.tools.some(
            (call) =>
              // Bots calls an app's tool by its own name.
              call.name === 'GMAIL_FETCH_EMAILS' && !call.isError,
          ),
        { aspect: 'process' },
      ),
      { ...asksAtMost(0), required: true },
    ];
  },
});
