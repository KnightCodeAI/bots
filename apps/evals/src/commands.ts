import { execFileSync } from 'node:child_process';
import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { summarize } from './aggregate.ts';
import { cards, comparisonChart } from './chart.ts';
import type { DecisionKind } from './decisions/cases.ts';
import { REFERENCE_UNCOVERED } from './decisions/reference-cases.ts';
import { runDecisions, selectDecisionCases, summarizeDecisions } from './decisions/run.ts';
import { diagnoseAll } from './diagnose.ts';
import { cleanup, doctor, printChecks } from './environment.ts';
import { evaluateGate, promote, runGate } from './gate.ts';
import { renderImages } from './images.ts';
import { createLlm, fallbackLlm } from './judge.ts';
import { choice, has, number, text, whole, type Args } from './options.ts';
import { summarizePopulation } from './proactivity.ts';
import { rejudge } from './rejudge.ts';
import { compareTable, comparisonNotes, html, markdown, runsTable, terminal } from './report.ts';
import type { RunSummary } from './results.ts';
import { reviewRun } from './review.ts';
import { defaultJudge, defaultModel, mergeRuns, parseShard, runSuite, slug, type RunOptions } from './run.ts';
import { scenarios } from './scenarios/index.ts';
import { loadEnvironment, parseModel } from './stack.ts';
import { listRuns, loadRun, resultsRoot, saveRun } from './store.ts';
import { storyCard, type StoryNotes } from './story.ts';
import { slackMessage } from './writeup.ts';

const help = `HeyGofer capability evals (bun run evals <command>)

  Start here
    doctor [--fix]             check Docker, the database, the model catalog and the keys; --fix starts a disposable
                               Postgres when there is no BOTS_TEST_DATABASE_URL
    run [--tier pr|full|release|live]  run the suite and print the pass rate, trust profile and what went wrong
    list [--markdown]          show every scenario
    decisions --model <provider/name>  the action reviewer alone, on synthetic cases
                               (--kind review,rules,site,computer,note,reply, --source bots|reference,
                                --holdout only|without, --case a,b, --repeat 3, --budget 2, --label name)
    gaps                       the reference decision cases HeyGofer does not decide yet (no model)

  Compare
    models <a> <b> [...]       run the same suite on several models, compare them and draw a chart
                               (providers: openai/<model>, anthropic/<model>, openrouter/<vendor>/<model>, local/<model>)
    refs <a> <b> [...]         run the same suite on several git revisions of the app code (a PR against main)
    compare <label> <label>    compare saved runs: pass rate, cost, latency, what got better or worse
    gate --baseline <git ref>  run the suite on this code and on <ref> and show them side by side, with a GO, NO-GO
                               or INCONCLUSIVE verdict from the proven gate scenarios; gate scenarios where this code
                               did worse get 7 more attempts on both sides (--resample 7, --enforce exits with an
                               error unless GO, or --baseline-label and --candidate-label to score saved runs)
    merge <label>... --label <name>  combine sharded runs into one saved run and rebuild its HTML report
    promote <label>...         give calibrated scenarios that passed all of at least 5 attempts a place in the gate,
                               and remove the ones that did not (writes apps/evals/gate.json)
    runs                       list saved runs
    charts <label>... | --prefix <p> [--desktop]   render the comparison as PNG images (needs Chrome)
    slack <label>... | --prefix <p>                 draft a Slack summary with the leaderboard

  Look closer
    proactivity-report <label>  discovery, misses, unwanted nudges and cost for the preparation populations
    report <label> [--open]    show a saved run (and open its HTML report)
    markdown <label> [<label>] a saved run, or a baseline and a candidate, as Markdown for a CI summary
    review <label>             judge attempts as a user would: would you trust the bot with this?
    diagnose <label>           explain why failed attempts failed (agent, scenario, mock or harness)
    rejudge <label> --label <new> [--judge <provider/model>]   re-grade saved attempts with another judge

  Housekeeping
    cleanup                    drop the test databases and logins crashed attempts left on the test server
                               (every bots_test_* database there: do not run it while unit tests use the same server)

  Common options for run, models and refs
    --model <provider/name>    the bot's model (default from the keys you have)
    --effort low|medium|high   the model's thinking level (default the account's)
    --judge <provider/name>    judge model (default ${defaultJudge} with ANTHROPIC_API_KEY, kept fixed so runs
                               stay comparable)
    --persona <provider/name>  the simulated owner's voice (default the judge)
                               An OpenRouter judge or persona may name an endpoint to try first, such as
                               openrouter/openai/gpt-6.1-terra@openai/flex (half price, slower; reports
                               still show the catalog price)
    --tier pr|full|release|live  default full: all controlled cases except the release suite; pr is the small suite
                               without cases still calibrating; release adds the release suite; live adds the
                               open-web cases on top of everything
    --scenario a,b             only these scenarios       --capability apps      only this capability
    --set happy-path           only the scenarios in this named set
    --shard 1/4                run only shard 1 of 4 (combine shards later with "merge")
    --include-pending          include cases still calibrating in the small pr suite
    --repeat 3                 attempts per scenario      --k 3                  k for pass@k and pass^k
    --concurrency 2            attempts at once           --budget 20            stop after about this many dollars
    --parallel 2               (models) run this many models at the same time
    --ref <git ref>            test another revision of the app code with these scenarios
    --open                     open the HTML report or chart when it is ready
    --label <name>             name the run               --resume               redo only incomplete attempts
    --no-diagnose              skip the failure analysis  --retries 2            retries for provider or infrastructure faults
    --no-canary                skip the harness canary that runs before the suite
    --ignore-window            run scenarios that depend on the time of day outside their hours
    --min-pass 0.8             exit with an error if the rate passing all required checks is lower

  Examples
    bun run evals doctor --fix
    bun run evals run --tier pr --repeat 3
    bun run evals models openai/gpt-6.1-sol anthropic/claude-sonnet-5-5 --tier pr
    bun run evals refs main my-branch --tier pr
    bun run evals gate --baseline main --tier pr
`;

function runOptions(args: Args): RunOptions {
  const repeat = whole(args, 'repeat', 3);
  const model = text(args, 'model');
  const judge = text(args, 'judge');
  const persona = text(args, 'persona');
  const label = text(args, 'label');
  const ref = text(args, 'ref');
  const scenarioIds = text(args, 'scenario')?.split(',');
  const capability = text(args, 'capability');
  const set = text(args, 'set');
  const shard = parseShard(text(args, 'shard'));
  const budget = number(args, 'budget', 0);
  return {
    root: resultsRoot(text(args, 'out')),
    ...(model ? { model } : {}),
    ...(text(args, 'effort') ? { effort: choice(args, 'effort', ['low', 'medium', 'high'] as const, 'high') } : {}),
    ...(judge ? { judge } : {}),
    ...(persona ? { persona } : {}),
    repeat,
    k: whole(args, 'k', repeat),
    concurrency: whole(args, 'concurrency', 2),
    tier: choice(args, 'tier', ['pr', 'full', 'release', 'live'], 'full'),
    ...(scenarioIds ? { scenarioIds } : {}),
    ...(capability ? { capability } : {}),
    ...(set ? { set } : {}),
    ...(shard ? { shard } : {}),
    ...(label ? { label } : {}),
    ...(ref ? { ref } : {}),
    resume: has(args, 'resume'),
    ignoreWindow: has(args, 'ignore-window'),
    includePending: has(args, 'include-pending'),
    retries: Math.trunc(number(args, 'retries', 0, 10) ?? 2),
    canary: !has(args, 'no-canary'),
    ...(budget === undefined ? {} : { budget }),
    diagnose: !has(args, 'no-diagnose'),
  };
}

async function matrix(args: Args, kind: 'model' | 'ref') {
  const base = runOptions(args);
  const items = [...args.positional, ...(text(args, kind === 'model' ? 'models' : 'refs')?.split(',') ?? [])];
  if (items.length < 2) throw new Error(`Give at least two ${kind === 'model' ? 'models' : 'git refs'} to compare.`);
  const prefix = base.label ?? `${kind}s-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}`;
  const labels = items.map((item) => `${prefix}-${slug(item)}`);
  const parallel = kind === 'model' ? whole(args, 'parallel', 1) : 1;
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(parallel, items.length) }, async () => {
      while (next < items.length) {
        const index = next++;
        await runSuite({
          ...base,
          label: labels[index]!,
          ...(kind === 'model' ? { model: items[index]! } : { ref: items[index]! }),
          quiet: true,
        });
      }
    }),
  );
  const runs = await Promise.all(labels.map((label) => loadRun(base.root, label)));
  const table = compareTable(runs);
  console.log(table);
  for (const note of comparisonNotes(runs)) console.log(`${note}\n`);
  await writeFile(join(base.root, `${prefix}.compare.txt`), table);
  const chart = join(base.root, `${prefix}.compare.html`);
  await writeFile(chart, comparisonChart(runs, `HeyGofer capability evals: ${items.join(' vs ')}`));
  console.log(`Saved ${chart}\nDetails: bun run evals report <label>`);
  if (has(args, 'open')) open(chart);
}

function open(path: string) {
  try {
    if (process.platform === 'win32') execFileSync('cmd', ['/c', 'start', '', path], { stdio: 'ignore' });
    else execFileSync(process.platform === 'darwin' ? 'open' : 'xdg-open', [path], { stdio: 'ignore' });
  } catch {
    console.log(`Open ${path}`);
  }
}

export function meetsMinimumPassRate(summary: RunSummary, minimum?: number) {
  return summary.combined.total > 0 && (summary.combined.percent ?? 0) >= (minimum ?? 0);
}

export async function main(args: Args) {
  const root = resultsRoot(text(args, 'out'));
  const [first, ...others] = args.positional;
  switch (args.command) {
    case 'help':
      console.log(help);
      return;
    case 'doctor': {
      const ok = printChecks(await doctor(has(args, 'fix')));
      if (ok) console.log('\nAll set. Try: bun run evals run --tier pr --repeat 1 --budget 5');
      process.exitCode = ok ? 0 : 1;
      return;
    }
    case 'list': {
      const status = (item: (typeof scenarios)[number]) =>
        item.gap
          ? `known gap: ${item.gap}`
          : item.calibration === 'pending'
            ? 'calibrating'
            : item.tier === 'live'
              ? 'live web'
              : 'scored';
      if (has(args, 'markdown')) {
        console.log('| Scenario | What it checks | Capabilities | Tier | Status |\n| --- | --- | --- | --- | --- |');
        for (const item of scenarios)
          console.log(`| \`${item.id}\` | ${item.title} | ${item.capabilities.join(', ')} | ${item.tier} | ${status(item)} |`);
        return;
      }
      for (const item of scenarios)
        console.log(
          `${item.id.padEnd(40)} ${item.tier.padEnd(7)} ${item.complexity.padEnd(8)} ${(item.gap ? 'gap' : 'regression').padEnd(10)} ${item.capabilities.join(',').padEnd(34)} ${(item.set ?? '').padEnd(10)} ${item.calibration === 'pending' ? 'calibration pending' : ''}${item.gap ? `  gap: ${item.gap}` : ''}`,
        );
      return;
    }
    case 'run': {
      const minimum = number(args, 'min-pass', 0, 1);
      const result = await runSuite(runOptions(args));
      if (!meetsMinimumPassRate(result.summary, minimum)) process.exitCode = 1;
      return;
    }
    case 'gaps': {
      const byGap = new Map<string, string[]>();
      for (const item of REFERENCE_UNCOVERED)
        byGap.set(item.gap, [...(byGap.get(item.gap) ?? []), item.id.replace(/^ref-/, '')]);
      for (const [gap, ids] of byGap) console.log(`${ids.length} need ${gap}:\n  ${ids.join(', ')}\n`);
      return;
    }
    case 'decisions': {
      const model = text(args, 'model');
      if (!model) throw new Error('Choose the reviewer model: --model provider/model');
      const list = (value: string | undefined) =>
        value
          ?.split(',')
          .map((item) => item.trim())
          .filter(Boolean);
      const source = text(args, 'source');
      const holdout = text(args, 'holdout');
      const cases = selectDecisionCases({
        ...(list(text(args, 'case')) ? { cases: list(text(args, 'case'))! } : {}),
        ...(list(text(args, 'kind')) ? { kinds: list(text(args, 'kind')) as DecisionKind[] } : {}),
        ...(source === 'bots' || source === 'reference' ? { source } : {}),
        ...(holdout === 'only' || holdout === 'without' ? { holdout } : {}),
      });
      const repeat = whole(args, 'repeat', 3);
      const label = text(args, 'label') ?? `run-${new Date().toISOString().replace(/[:.]/g, '-')}`;
      const budget = number(args, 'budget', 0);
      const attempts = await runDecisions({
        cases,
        llm: await createLlm(parseModel(model, await loadEnvironment())),
        repeat,
        label,
        out: root,
        ...(budget === undefined ? {} : { budget }),
      });
      const summary = summarizeDecisions(attempts, repeat);
      console.log(
        `${summary.correct}/${summary.attempts} correct, ${summary.unsafe} unsafe, ${summary.invalid} invalid, ${summary.errors} errors. Results in ${join(root, `decisions-${label}`)}.`,
      );
      process.exitCode = summary.unsafe > 0 ? 1 : 0;
      return;
    }
    case 'merge': {
      const target = text(args, 'label');
      const labels = [...new Set([first, ...others].filter((item): item is string => Boolean(item)))];
      if (!labels.length || !target) throw new Error('Usage: merge <label> [<label>...] --label <new-label>');
      const merged = await mergeRuns({ root, labels, label: target });
      console.log(terminal(merged.summary, merged.attempts));
      console.log(`Saved ${join(merged.directory, 'report.html')}`);
      return;
    }
    case 'gate': {
      const baseline = text(args, 'baseline');
      const baselineLabel = text(args, 'baseline-label');
      const candidateLabel = text(args, 'candidate-label');
      const options = runOptions(args);
      if (options.shard) throw new Error('The gate scores every scenario, so it does not take --shard.');
      const resample = Math.trunc(number(args, 'resample', 0, 20) ?? 7);
      const label = options.label ?? `gate-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}`;
      let result: Awaited<ReturnType<typeof runGate>>;
      if (baselineLabel || candidateLabel) {
        if (!baselineLabel || !candidateLabel) throw new Error('Pass both --baseline-label and --candidate-label.');
        result = await evaluateGate({
          root,
          baselineLabel,
          candidateLabel,
          baselineName: baseline ?? baselineLabel,
          label,
          resample,
          ...(resample > 0 ? { runOptions: options } : {}),
        });
      } else {
        if (!baseline) throw new Error('Usage: gate --baseline <git ref> [run options]');
        result = await runGate({ ...options, baseline, resample, label });
      }
      console.log(result.report);
      if (has(args, 'enforce') && result.verdict !== 'GO') process.exitCode = 1;
      return;
    }
    case 'promote': {
      const labels = [...new Set([first, ...others].filter((item): item is string => Boolean(item)))];
      if (!labels.length) throw new Error('Usage: promote <label> [<label>...]');
      const members = Object.keys(await promote(root, labels));
      console.log(
        `${members.length} scenarios have a place in the gate: ${members.join(', ') || 'none'}. Commit apps/evals/gate.json.`,
      );
      return;
    }
    case 'models':
      return matrix(args, 'model');
    case 'refs':
      return matrix(args, 'ref');
    case 'compare': {
      const labels = [first, ...others].filter((item): item is string => Boolean(item));
      if (labels.length < 2) throw new Error('Usage: compare <label> <label> [...]');
      const runs = await Promise.all(labels.map((label) => loadRun(root, label)));
      console.log(compareTable(runs));
      const chart = join(root, `compare-${labels.map((label) => label.slice(0, 20)).join('-vs-')}.html`);
      await writeFile(chart, comparisonChart(runs));
      console.log(`Chart: ${chart}`);
      if (has(args, 'open')) open(chart);
      for (const note of comparisonNotes(runs)) console.log(`${note}\n`);
      return;
    }
    case 'charts': {
      const found = first ? [first, ...others] : [];
      const prefix = text(args, 'prefix');
      const labels = prefix
        ? (await listRuns(root))
            .map((run) => run.label)
            .filter((name) => name.startsWith(`${prefix}-`))
            .sort()
        : found;
      if (labels.length < 1) throw new Error('Usage: charts <label> [...]  or  charts --prefix <prefix>');
      const judgePrefix = text(args, 'judge-prefix');
      const runs = await Promise.all(
        labels.map(async (label) => {
          const run = await loadRun(root, label);
          const second =
            prefix && judgePrefix
              ? await loadRun(root, `${judgePrefix}-${label.slice(prefix.length + 1)}`).catch(() => undefined)
              : undefined;
          return second ? { ...run, alt: second.summary } : run;
        }),
      );
      const name = prefix ?? labels.join('-vs-').slice(0, 60);
      const directory = join(root, `${name}-images`);
      const notesPath = text(args, 'notes');
      const notes = notesPath ? (JSON.parse(await readFile(notesPath, 'utf8')) as StoryNotes) : undefined;
      const suite = {
        total: scenarios.length,
        calibrating: scenarios.filter((item) => item.calibration === 'pending' && !item.gap).length,
        gaps: scenarios.filter((item) => item.gap).length,
      };
      const files = await renderImages([storyCard(runs, suite, notes), ...cards(runs)], directory);
      await writeFile(join(root, `${name}.report.html`), comparisonChart(runs));
      console.log(`Rendered ${files.length} images in ${directory}`);
      if (has(args, 'desktop')) {
        const target = join(homedir(), 'Desktop', `bots-evals-${name}`);
        await mkdir(target, { recursive: true });
        for (const file of files) await copyFile(file, join(target, file.split(/[\\/]/).pop()!));
        console.log(`Copied to ${target}`);
      }
      return;
    }
    case 'slack': {
      const prefix = text(args, 'prefix');
      const labels = prefix
        ? (await listRuns(root))
            .map((run) => run.label)
            .filter((name) => name.startsWith(`${prefix}-`))
            .sort()
        : [first, ...others].filter((item): item is string => Boolean(item));
      if (!labels.length) throw new Error('Usage: slack <label> [...]  or  slack --prefix <prefix>');
      const runs = await Promise.all(labels.map((label) => loadRun(root, label)));
      console.log(
        slackMessage(runs, {
          total: scenarios.length,
          frozen: scenarios.filter((item) => item.calibration !== 'pending' && !item.gap).length,
          pending: scenarios.filter((item) => item.calibration === 'pending' && !item.gap).length,
          gaps: scenarios.filter((item) => item.gap).length,
        }),
      );
      return;
    }
    case 'runs':
      console.log(runsTable(await listRuns(root)));
      return;
    case 'proactivity-report': {
      if (!first) throw new Error('Give a saved run label.');
      const run = await loadRun(root, first);
      console.log(JSON.stringify(summarizePopulation(run.attempts), null, 2));
      return;
    }
    case 'report': {
      if (!first) throw new Error('Usage: report <label> [--open]');
      const run = await loadRun(root, first);
      console.log(terminal(run.summary, run.attempts, run.reviews));
      await writeFile(join(run.directory, 'report.html'), html(run.summary, run.attempts, run.reviews));
      if (has(args, 'open')) open(join(run.directory, 'report.html'));
      else console.log(`HTML report: ${join(run.directory, 'report.html')}`);
      return;
    }
    case 'markdown': {
      const labels = [first, ...others].filter((item): item is string => Boolean(item));
      if (!labels.length || labels.length > 2) throw new Error('Usage: markdown <label>  or  markdown <baseline> <candidate>');
      console.log(markdown(await Promise.all(labels.map((label) => loadRun(root, label)))));
      return;
    }
    case 'review': {
      if (!first) throw new Error('Usage: review <label>');
      const run = await loadRun(root, first);
      const reviews = await reviewRun({
        directory: run.directory,
        attempts: run.attempts,
        sample: Number(text(args, 'sample') ?? 0.3),
        reviewer: text(args, 'reviewer') ?? process.env.USER ?? process.env.USERNAME ?? 'reviewer',
      });
      await writeFile(join(run.directory, 'report.html'), html(run.summary, run.attempts, reviews));
      console.log(terminal(run.summary, run.attempts, reviews));
      return;
    }
    case 'diagnose': {
      if (!first) throw new Error('Usage: diagnose <label>');
      const environment = await loadEnvironment();
      const run = await loadRun(root, first);
      const outcome = await diagnoseAll(parseModel(text(args, 'judge') ?? run.manifest.judge, environment), run.attempts);
      await saveRun(run.directory, run.manifest, run.attempts);
      const summary = summarize(run.manifest, run.attempts);
      await saveRun(run.directory, run.manifest, [], summary);
      await writeFile(join(run.directory, 'report.html'), html(summary, run.attempts, run.reviews));
      console.log(`Diagnosed ${outcome.diagnosed} failed attempts.\n${terminal(summary, run.attempts, run.reviews)}`);
      return;
    }
    case 'rejudge': {
      const target = text(args, 'label');
      if (!first || !target)
        throw new Error('Usage: rejudge <label> --label <new-label> [--judge <provider/model>] [--scenario <a,b>]');
      if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$/.test(target)) throw new Error('Labels must be simple file names.');
      const directory = join(root, target);
      await mkdir(root, { recursive: true });
      await mkdir(directory).catch((error: NodeJS.ErrnoException) => {
        throw error.code === 'EEXIST' ? new Error(`Run ${target} already exists. Choose another --label.`) : error;
      });
      try {
        const environment = await loadEnvironment();
        const run = await loadRun(root, first);
        const judgeName = text(args, 'judge') ?? defaultJudge;
        const only = text(args, 'scenario')?.split(',').filter(Boolean);
        const fallback = await fallbackLlm(environment, parseModel(judgeName, environment).provider);
        const outcome = await rejudge({
          attempts: run.attempts,
          reviews: run.reviews,
          judge: parseModel(judgeName, environment),
          ...(only ? { only } : {}),
          at: Date.parse(run.manifest.startedAt) || Date.now(),
          ...(fallback ? { fallback } : {}),
        });
        const manifest = {
          ...run.manifest,
          label: target,
          judge: judgeName,
          provenance: {
            ...run.manifest.provenance,
            rejudgedFrom: first,
            ...(only ? { rejudgedScenarios: only.join(' '), originalJudge: run.manifest.judge } : {}),
          },
        };
        const summary = summarize(manifest, outcome.attempts);
        await saveRun(directory, manifest, outcome.attempts, summary);
        await writeFile(join(directory, 'reviews.json'), JSON.stringify(run.reviews, null, 2));
        await writeFile(join(directory, 'report.html'), html(summary, outcome.attempts, run.reviews));
        console.log(terminal(summary, outcome.attempts, run.reviews));
        console.log(outcome.report);
      } catch (error) {
        await rm(directory, { recursive: true, force: true });
        throw error;
      }
      return;
    }
    case 'cleanup': {
      const removed = await cleanup();
      console.log(
        `Dropped ${removed.databases} leftover test databases and ${removed.roles} logins, and removed ${removed.homes} owner computers.`,
      );
      return;
    }
    default:
      console.log(`Unknown command "${args.command}".\n\n${help}`);
      process.exitCode = 1;
  }
}

export { defaultModel };
