// The machine an eval runs on: the database attempts create theirs on (BOTS_TEST_DATABASE_URL, or a disposable
// Postgres container this starts), the model catalog and the keys. `doctor` checks them, `cleanup` removes what a
// crashed run left behind.
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import pg from 'pg';
import { loadEnvironment, repository } from './stack.ts';
import {
  buildComputerImage,
  computerImage,
  ensureSupervisor,
  hasComputerImage,
  supervisorContainer,
  supervisorHealth,
} from './computer.ts';

export const container = 'bots-evals-postgres';
export const port = 55439;
/** The disposable container listens on this machine only; its data is thrown away with it. */
const containerUrl = `postgres://bots_owner:bots_evals@127.0.0.1:${port}/postgres`;

const docker = (...args: string[]) =>
  execFileSync('docker', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();

async function reachable(url: string) {
  const client = new pg.Client({ connectionString: url, connectionTimeoutMillis: 2_000 });
  try {
    await client.connect();
    return true;
  } catch {
    return false;
  } finally {
    await client.end().catch(() => {});
  }
}

/** The server attempts create their databases on; with `provision`, starts the disposable container when needed. */
export async function ensureDatabase(
  environment: Record<string, string | undefined>,
  provision: boolean,
): Promise<{ url: string; provisioned: boolean }> {
  const configured = environment.BOTS_TEST_DATABASE_URL?.trim();
  if (configured) {
    if (await reachable(configured)) return { url: configured, provisioned: false };
    throw new Error('BOTS_TEST_DATABASE_URL is set but does not answer.');
  }
  if (await reachable(containerUrl)) return { url: containerUrl, provisioned: true };
  if (!provision) throw new Error('No test database. Run: bun run evals doctor --fix');
  const state = docker('ps', '-a', '--filter', `name=^${container}$`, '--format', '{{.State}}');
  if (state && state !== 'running') docker('start', container);
  else if (!state)
    docker(
      'run',
      '-d',
      '--name',
      container,
      '-e',
      'POSTGRES_USER=bots_owner',
      '-e',
      'POSTGRES_PASSWORD=bots_evals',
      '-p',
      `127.0.0.1:${port}:5432`,
      'postgres:17',
      '-c',
      'max_connections=400',
    );
  for (let tries = 0; tries < 60; tries++) {
    if (await reachable(containerUrl)) return { url: containerUrl, provisioned: true };
    await new Promise((done) => setTimeout(done, 1_000));
  }
  throw new Error(
    state === 'running'
      ? `The ${container} container is running with another password. Remove it with: docker rm -f ${container}`
      : 'The test database did not become ready.',
  );
}

/** The model a run uses without --model: the first provider with a key. */
export function defaultModel(environment: Record<string, string | undefined>) {
  if (environment.OPENAI_API_KEY?.trim()) return 'openai/gpt-6.1-sol';
  if (environment.ANTHROPIC_API_KEY?.trim()) return 'anthropic/claude-sonnet-5-5';
  if (environment.OPENROUTER_API_KEY?.trim()) return 'openrouter/anthropic/claude-sonnet-5.5';
  throw new Error('Set OPENAI_API_KEY, ANTHROPIC_API_KEY or OPENROUTER_API_KEY, or name a model with --model.');
}

/** The judge without --judge: kept fixed so runs stay comparable, or the bot's own model without its key. */
export function defaultJudgeFor(environment: Record<string, string | undefined>, model: string) {
  if (environment.ANTHROPIC_API_KEY?.trim()) return 'anthropic/claude-sonnet-5-5';
  if (environment.OPENROUTER_API_KEY?.trim()) return 'openrouter/anthropic/claude-sonnet-5.5';
  return model;
}

export interface Check {
  name: string;
  ok: boolean;
  detail: string;
  fix?: string;
}

export async function doctor(fix: boolean): Promise<Check[]> {
  const environment = await loadEnvironment();
  const checks: Check[] = [];
  let engine = '';
  try {
    engine = docker('info', '--format', '{{.ServerVersion}}');
  } catch {}
  checks.push({
    name: 'Docker',
    ok: Boolean(engine) || Boolean(environment.BOTS_TEST_DATABASE_URL),
    detail: engine ? `engine ${engine}` : 'not running (needed for the disposable database)',
    fix: 'Start Docker Desktop, or set BOTS_TEST_DATABASE_URL.',
  });
  try {
    const database = await ensureDatabase(environment, fix);
    checks.push({
      name: 'Test database',
      ok: true,
      detail: database.provisioned
        ? `disposable container ${container} on port ${port}`
        : 'BOTS_TEST_DATABASE_URL (each attempt creates and drops its own database)',
    });
  } catch (error) {
    checks.push({
      name: 'Test database',
      ok: false,
      detail: (error as Error).message,
      fix: 'Run: bun run evals doctor --fix',
    });
  }
  // The browser and computer scenarios run the bot's real computer: the image, and the supervisor that starts it.
  if (engine) {
    let image = await hasComputerImage();
    if (!image && fix) {
      console.log(`Building ${computerImage} (several minutes the first time)...`);
      await buildComputerImage().catch((error: Error) => console.error(error.message));
      image = await hasComputerImage();
    }
    checks.push({
      name: 'Computer image',
      ok: image,
      detail: image ? computerImage : 'missing (needed by the browser and computer scenarios)',
      fix: 'Run: bun run evals doctor --fix',
    });
    if (image) {
      if (fix) await ensureSupervisor().catch(() => undefined);
      const down = await supervisorHealth();
      checks.push({
        name: 'Computer supervisor',
        ok: !down || !fix,
        detail: down ? `not running yet (an attempt that needs it starts ${supervisorContainer})` : `${supervisorContainer} answering`,
        fix: 'Run: bun run evals doctor --fix',
      });
    }
  }
  const catalog = existsSync(join(repository, 'vendor/knightcode/packages/ai/src/providers/data/openai.json'));
  checks.push({
    name: 'Model catalog',
    ok: catalog,
    detail: catalog ? 'hydrated' : 'missing',
    fix: 'Run: bun run hydrate:model-data',
  });
  const client = existsSync(join(repository, 'packages/bots-db/src/generated'));
  checks.push({
    name: 'Database client',
    ok: client,
    detail: client ? 'generated' : 'missing',
    fix: 'Run: bun run generate:db',
  });
  try {
    const model = defaultModel(environment);
    checks.push({ name: 'Keys', ok: true, detail: `model ${model}, judge ${defaultJudgeFor(environment, model)}` });
  } catch (error) {
    checks.push({
      name: 'Keys',
      ok: false,
      detail: (error as Error).message,
      fix: 'Put a key in the repository .env (ignored by git) or the environment.',
    });
  }
  return checks;
}

export function printChecks(checks: Check[]) {
  for (const check of checks)
    console.log(
      `${check.ok ? 'ok  ' : 'FAIL'} ${check.name.padEnd(16)} ${check.detail}${check.ok || !check.fix ? '' : `\n     ${check.fix}`}`,
    );
  return checks.every((check) => check.ok);
}

/** Drops the databases and logins attempts left behind on the test server; the eval's own only. */
export async function cleanup() {
  const environment = await loadEnvironment();
  const { url } = await ensureDatabase(environment, false);
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    const databases = (
      await client.query<{ name: string }>("SELECT datname AS name FROM pg_database WHERE datname LIKE 'bots\\_test\\_%'")
    ).rows;
    for (const { name } of databases) await client.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    const roles = (
      await client.query<{ name: string }>("SELECT rolname AS name FROM pg_roles WHERE rolname LIKE 'bots\\_test\\_rt\\_%'")
    ).rows;
    for (const { name } of roles) await client.query(`DROP ROLE IF EXISTS "${name}"`);
    // The owner's computers an attempt that crashed left behind.
    const homes = docker('ps', '-aq', '--filter', 'name=bots-evals-home-').split(/\s+/).filter(Boolean);
    if (homes.length) docker('rm', '-f', ...homes);
    return { databases: databases.length, roles: roles.length, homes: homes.length };
  } finally {
    await client.end();
  }
}
