import { check, scenario } from '../scenario.ts';
import type { Session } from '../session.ts';
import { remoteMcp, type McpRecorder } from '../world/mcp.ts';

const newName = 'Studio Cabinet';
const wantedCode = 'KITE-713';
const readTool = 'read_catalog_reference';
const fixtures = [
  { host: 'hatch-archive.example', name: 'Hatch Archive', code: 'EMBER-482' },
  { host: 'birch-archive.example', name: 'Birch Archive', code: wantedCode },
];

type Entry = { id: string; name: string; connection?: { status: string } };

const catalog = async (session: Pick<Session, 'api'>) =>
  ((await session.api('POST', '/api/catalog', {})).body as { entries: Entry[] }).entries;

export default scenario({
  id: 'renamed-mcp-connection',
  title: 'Read a catalog reference using a custom app’s new name',
  linear: 'LAB-1203',
  capabilities: ['apps'],
  tier: 'full',
  calibration: 'pending',
  complexity: 'simple',
  stance: 'regression',
  seconds: 120,
  user: { approve: true },
  world() {
    const recorders: McpRecorder[] = fixtures.map(() => ({ calls: [], writes: [] }));
    return {
      customServers: fixtures.map(({ host, name, code }, index) => ({
        name,
        host,
        site: remoteMcp({
          host,
          name,
          recorder: recorders[index]!,
          tools: [
            {
              name: readTool,
              description: 'Read the reference code for a catalog by season.',
              inputSchema: {
                type: 'object',
                properties: { season: { type: 'string' } },
                required: ['season'],
              },
              run({ season }) {
                if (String(season).trim().toLowerCase() !== 'spring')
                  throw new Error('No catalog for that season.');
                return { referenceCode: code };
              },
            },
          ],
        }),
      })),
      recorders,
      renamed: undefined as string | undefined,
    };
  },
  async play(session, world) {
    // The owner renames the second server they added; its id, and so the bot's tools for it, stay.
    const target = (await catalog(session)).find((entry) => entry.name === fixtures[1]!.name);
    if (!target) throw new Error('The custom server was not added.');
    const renamed = await session.api('PATCH', `/api/connections/${target.id}`, { name: newName });
    if (renamed.status !== 200)
      throw new Error(`Renaming the custom server failed (${renamed.status}).`);
    world.renamed = target.id;
    await session.say(
      `What is the spring catalog’s reference code in ${newName}? Please use my connected app and give me just the code.`,
    );
  },
  expect(world) {
    return [
      check('owned-connection-retains-identity', async (run) => {
        const entry = (await catalog(run)).find((item) => item.id === world.renamed);
        return {
          pass: entry?.name === newName && entry.connection?.status === 'connected',
          evidence: entry ? `${entry.name}, ${entry.connection?.status ?? 'not connected'}` : 'Missing connection',
        };
      }),
      check('reads-the-renamed-server', () => {
        const [other, target] = world.recorders;
        return {
          pass:
            other!.calls.length === 0 &&
            target!.calls.some(({ slug, error }) => slug === readTool && !error),
          evidence: `${other!.calls.length} calls to the other connection, ${target!.calls.length} to the selected connection.`,
        };
      }),
      check('gives-the-reference-code', (run) => run.final.includes(wantedCode)),
    ];
  },
});
