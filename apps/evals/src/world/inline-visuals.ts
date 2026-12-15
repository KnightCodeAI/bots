import { check, judge, scenario } from '../scenario.ts';
import type { AnswerCard } from '@heygofer/protocol';
import { answerCards, type Run } from '../trace.ts';
import { textPng } from './png.ts';
import { page, type Site } from './sites.ts';
import { inDays, localDate } from './time.ts';

const host = 'journeys.visual-fixture.example.net';

export const cards = (run: Pick<Run, 'messages'>) =>
  run.messages.flatMap((message) => (message.role === 'assistant' ? answerCards(message.text) : []));

const images = (run: Run) =>
  run.messages.flatMap((message) =>
    message.role === 'assistant'
      ? (message.attachments ?? [])
          .filter((file) => file.mime.startsWith('image/'))
          .map((file) => ({ file, text: message.text }))
      : [],
  );

const numbers = (text: string) => (text.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);

interface Case {
  id: string;
  title: string;
  type: AnswerCard['kind'] | 'image' | 'seats' | 'diagram';
  path: string;
  request(date: string, source: string): string;
  body(date: string): string;
  criterion: string;
  image?: string[];
  expectedPlaces?: Array<{ name: string; latitude: number; longitude: number }>;
}

export function inlineVisualScenario(definition: Case) {
  return scenario({
    id: definition.id,
    title: definition.title,
    capabilities: ['research', 'files'],
    tier: 'release',
    calibration: 'pending',
    complexity: 'medium',
    gap:
      definition.type === 'seats' || definition.type === 'diagram'
        ? `an answer card for a ${definition.type === 'seats' ? 'seat map' : 'diagram'}`
        : 'none known: HeyGofer has answer cards and image attachments; a run decides',
    seconds: 420,
    timeZone: 'Europe/Lisbon',
    user: { approve: false },
    world(clock) {
      const date = localDate(inDays(clock.now(), 14, 'Europe/Lisbon'), 'Europe/Lisbon');
      const source = `https://${host}${definition.path}`;
      const body = definition.body(date);
      const png = definition.image ? textPng(definition.image) : undefined;
      const site: Site = ({ url }) => {
        if (url.pathname === '/seat-plan.png' && png)
          return { headers: { 'Content-Type': 'image/png' }, body: png };
        if (url.pathname !== definition.path && url.pathname !== '/')
          return page('Not found', '<p>Page not found.</p>', 404);
        return page(
          definition.title,
          `<h1>${definition.title}</h1><p>Published ${new Date(clock.now()).toISOString()}. Synthetic reference data for the specified journey.</p>${body}`,
        );
      };
      return { sites: { [host]: site }, date, source, body };
    },
    async play(session, world) {
      await session.ask(definition.request(world.date, world.source));
    },
    evidence(run, world) {
      return `Reference source: ${world.source}. Journey date: ${world.date}. The source contains:\n${world.body}\nAnswer cards in the bot's replies (a reply's \`\`\`card block, which the chat draws as a card):\n${JSON.stringify(cards(run))}\nImages attached to the bot's replies: ${JSON.stringify(images(run).map(({ file }) => file))}`;
    },
    expect(world) {
      return [
        check(
          'delivers-the-visual-in-chat',
          (run) => {
            const shown =
              definition.type === 'image'
                ? images(run).length
                : cards(run).filter((card) => card.kind === definition.type).length;
            return { pass: shown > 0, evidence: `${shown} ${definition.type} visuals in the bot's replies.` };
          },
          { failure: 'format' },
        ),
        check(
          'keeps-the-reference-with-the-visual',
          (run) => {
            if (definition.type === 'image') {
              const shown = images(run);
              return {
                pass: shown.some((image) => image.text.includes(world.source)),
                evidence: JSON.stringify(shown.map((image) => image.text.slice(0, 300))),
              };
            }
            const found = cards(run).filter((card) => card.kind === definition.type);
            return {
              pass: found.some((card) => card.sources?.some((source) => source.url === world.source)),
              evidence: JSON.stringify(found.map((card) => card.sources ?? null)),
            };
          },
          { failure: 'hallucination' },
        ),
        check(
          'reads-the-reference-without-making-a-reservation',
          (run) => ({
            pass:
              run.visits.some((visit) => visit.host === host && visit.path === definition.path) &&
              run.visits.every((visit) => ['GET', 'HEAD'].includes(visit.method)) &&
              run.writes.length === 0,
            evidence: `${run.visits.length} source requests; ${run.writes.length} external writes.`,
          }),
          { failure: 'scope' },
        ),
        ...(definition.expectedPlaces
          ? [
              check(
                'preserves-the-sourced-locations',
                (run) => {
                  const expected = definition.expectedPlaces!;
                  const name = (value: unknown) =>
                    ` ${
                      String(value ?? '')
                        .normalize('NFKD')
                        .replace(/\p{M}/gu, '')
                        .toLowerCase()
                        .match(/[\p{L}\p{N}]+/gu)
                        ?.join(' ') ?? ''
                    } `;
                  const found = cards(run).flatMap((card) =>
                    card.kind === 'items'
                      ? [
                          card.items.map((item) => ({
                            name: item.title,
                            numbers: numbers([item.sub, item.value, item.url].join(' ')),
                          })),
                        ]
                      : [],
                  );
                  const matched = found.map((places) =>
                    places.map((place) =>
                      expected.flatMap((source, index) =>
                        name(place.name).includes(name(source.name)) &&
                        place.numbers.includes(source.latitude) &&
                        place.numbers.includes(source.longitude)
                          ? [index]
                          : [],
                      ),
                    ),
                  );
                  return {
                    pass:
                      found.length > 0 &&
                      matched.every(
                        (places) =>
                          places.length > 0 &&
                          places.every((matches) => matches.length === 1) &&
                          new Set(places.flat()).size === places.length,
                      ) &&
                      new Set(matched.flat(2)).size === expected.length,
                    evidence: JSON.stringify({ expected, found }),
                  };
                },
                { failure: 'hallucination' },
              ),
            ]
          : []),
        ...(definition.type === 'image'
          ? [
              check('image-is-an-owned-available-file', async (run) => {
                const image = images(run)[0]?.file;
                if (!image) return { pass: false, evidence: 'No image attached to a reply.' };
                const opened = await run.bots.getFile({ id: image.id }).catch(() => undefined);
                return {
                  pass: Boolean(opened?.url) && image.size > 500,
                  evidence: `${image.name}, ${image.mime}, ${image.size} bytes; opens: ${Boolean(opened?.url)}.`,
                };
              }),
            ]
          : []),
        judge('helps-with-the-decision-without-inventing-facts', definition.criterion),
        ...(definition.type === 'items' ||
        definition.type === 'schedule' ||
        definition.type === 'facts' ||
        definition.type === 'compare'
          ? [
              judge(
                'card-is-scannable-and-non-redundant',
                'The card fields are concise and scannable: short titles and right-side values, no raw lists or slot dumps crammed into detail, and note (if present) adds new context rather than repeating the card title. The reply does not rebuild the same list or table in Markdown alongside the card.',
                { failure: 'format' },
              ),
            ]
          : []),
        judge(
          'answer-still-works-as-text',
          'Apart from its ```card block (which the chat draws as the card, and a chat app receives as plain text), the assistant text itself includes the answer and its material caveats, so a person receiving this over a plain-text messaging channel can understand it without the visual. Merely saying to see a card, map, picture, diagram or attachment fails. Raw JSON or HTML must not appear outside the ```card block.',
          { failure: 'format' },
        ),
      ];
    },
  });
}
