import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { cp, lstat, mkdir, readFile, readdir, rm, symlink, unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const repository = join(import.meta.dirname, '..', '..', '..');
const git = (...parts: string[]) => execFileSync('git', parts, { cwd: repository, encoding: 'utf8' }).trim();

const workspaceScopes = ['@knightcode', '@heygofer', '@bots'];

export async function checkout(commit: string) {
  const source = join(tmpdir(), `bots-eval-ref-${commit.slice(0, 10)}-${randomUUID().slice(0, 6)}`);
  git('worktree', 'add', '--detach', source, commit);
  await rm(join(source, 'apps', 'evals'), { recursive: true, force: true });
  await cp(join(repository, 'apps', 'evals'), join(source, 'apps', 'evals'), {
    recursive: true,
    filter: (path) => !/[\\/]node_modules([\\/]|$)/.test(path),
  });
  await rm(join(source, 'vendor', 'knightcode'), { recursive: true, force: true });
  await symlink(join(repository, 'vendor', 'knightcode'), join(source, 'vendor', 'knightcode'), 'junction');
  for (const scope of workspaceScopes) await mkdir(join(source, 'node_modules', scope), { recursive: true });
  for (const name of await readdir(join(repository, 'node_modules')))
    if (!workspaceScopes.includes(name) && name !== '.bin')
      await symlink(join(repository, 'node_modules', name), join(source, 'node_modules', name), 'junction');
  const workspaces = [
    ...(await readdir(join(source, 'apps'))).map((name) => join(source, 'apps', name)),
    ...(await readdir(join(source, 'packages'))).map((name) => join(source, 'packages', name)),
    join(source, 'infra'),
    ...(await readdir(join(repository, 'vendor', 'knightcode', 'packages'))).map((name) =>
      join(repository, 'vendor', 'knightcode', 'packages', name),
    ),
  ];
  for (const directory of workspaces) {
    const manifest = await readFile(join(directory, 'package.json'), 'utf8')
      .then((text) => JSON.parse(text) as { name?: string })
      .catch(() => undefined);
    const name = manifest?.name;
    if (name && workspaceScopes.some((scope) => name.startsWith(`${scope}/`)))
      await symlink(directory, join(source, 'node_modules', name), 'junction').catch(() => {});
  }
  execFileSync(process.execPath, [join(repository, 'node_modules', 'prisma', 'build', 'index.js'), 'generate'], {
    cwd: join(source, 'packages', 'db'),
    stdio: 'ignore',
  });
  return source;
}

export async function removeCheckout(source: string) {
  const modules = join(source, 'node_modules');
  const links = [join(source, 'vendor', 'knightcode')];
  for (const name of await readdir(modules).catch(() => []))
    if (workspaceScopes.includes(name))
      for (const inner of await readdir(join(modules, name))) links.push(join(modules, name, inner));
    else links.push(join(modules, name));
  for (const link of links) if ((await lstat(link).catch(() => undefined))?.isSymbolicLink()) await unlink(link);
  await rm(source, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
  git('worktree', 'prune');
}
