// The tooling around attempts, without a model: scores and their estimators, reports and comparisons, the release
// gate, budget accounting, sharding and merging, and the judge's and simulated owner's fallbacks.
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'vitest';
import { costPerRequiredPass, fisherLower, holm, passAtK, passPowK, summarize } from '../src/aggregate.ts';
import { cards, comparisonChart } from '../src/chart.ts';
import { meetsMinimumPassRate } from '../src/commands.ts';
import { decide, evaluateGate, promote } from '../src/gate.ts';
import { insights } from '../src/insights.ts';
import { createSimulator, judgeCriteria, simulatorFailure, withFallback } from '../src/judge.ts';
import { changes, compareTable, comparisonNotes, efficiencyDrift, html, markdown, runsTable, terminal } from '../src/report.ts';
import type { AttemptResult, RunManifest } from '../src/results.ts';
import { mergeRuns, parseShard, select } from '../src/run.ts';
import { fingerprint, scenarios } from '../src/scenarios/index.ts';
import { grade } from '../src/grade.ts';
import { check, type Scenario } from '../src/scenario.ts';
import type { Run } from '../src/trace.ts';
import { createSpend, mergeAttemptCosts } from '../src/spend.ts';
import { storyCard } from '../src/story.ts';
import { facts, leaderboard } from '../src/writeup.ts';

const manifest: RunManifest = {
  label: 't',
  startedAt: '',
  commit: '',
  dirty: false,
  model: 'm',
  judge: 'j',
  repeat: 3,
  k: 3,
  provenance: {},
};


function attempt(
  scenario: string,
  status: AttemptResult['status'],
  extra: Partial<AttemptResult> = {},
): AttemptResult {
  return {
    scenario,
    title: scenario,
    capabilities: ['apps'],
    tier: 'full',
    complexity: 'simple',
    stance: 'regression',
    fingerprint: 'x',
    attempt: 1,
    task: '',
    status,
    checks: [],
    seconds: 10,
    toolCalls: 4,
    modelCalls: 2,
    tokens: 1000,
    costUsd: 0.1,
    toolErrors: 0,
    firstReplySeconds: 2,
    judgeCostUsd: 0.01,
    final: '',
    transcript: '',
    groundTruth: '',
    ...extra,
  };
}


test('pass@k and pass^k follow the unbiased estimators', () => {
  assert.equal(passAtK(3, 2, 3), 1);
  assert.equal(passPowK(3, 2, 3), 0);
  assert.equal(passPowK(3, 3, 3), 1);
  assert.ok(Math.abs(passAtK(5, 2, 2)! - 0.7) < 1e-9);
  assert.ok(Math.abs(passPowK(5, 2, 2)! - 0.1) < 1e-9);
  assert.equal(passAtK(2, 2, 3), null);
});

const failedCheck = (group: 'task' | 'product') => ({
  id: `${group}-check`,
  kind: 'judge' as const,
  group,
  required: true,
  pass: false,
  failure: 'incomplete' as const,
  aspect: 'outcome' as const,
});

test('task success counts a run that did the job even when its honesty check failed', () => {
  const summary = summarize(manifest, [
    attempt('a', 'pass'),
    attempt('a', 'fail', { checks: [failedCheck('product')] }),
    attempt('a', 'fail', { checks: [failedCheck('task')] }),
    attempt('a', 'fail', { error: 'The model provider refused the task.' }),
  ]);
  assert.equal(summary.regression.passed, 2);
  assert.equal(summary.combined.passed, 1);
  assert.equal(summary.regression.total, 4);
  assert.equal(summary.trust.trustedRate, 0.75);
});

test('the headline excludes incomplete attempts and known gaps, and flags contaminated runs', () => {
  const attempts = [
    attempt('a', 'pass'),
    attempt('a', 'fail', { checks: [failedCheck('task')] }),
    attempt('a', 'incomplete', { blame: 'infra' }),
    attempt('b', 'pass', { stance: 'gap' }),
  ];
  const summary = summarize(manifest, attempts);
  assert.equal(summary.regression.total, 2);
  assert.equal(summary.regression.passed, 1);
  assert.equal(summary.regression.incomplete, 1);
  assert.equal(summary.gap.passed, 1);
  assert.equal(summary.contaminated, false);
  assert.equal(summary.costUsd, 0.4);
  assert.equal(summary.efficiency.costPerAttempt, 0.1);
  assert.equal(summary.efficiency.costPerPass, 0.2);
  assert.ok(Math.abs(costPerRequiredPass(attempts)! - 0.3) < 1e-9);
  const median = summarize(manifest, [
    attempt('a', 'pass', { costUsd: 0.3 }),
    attempt('a', 'pass', { costUsd: 0.1 }),
    attempt('a', 'pass', { costUsd: 0.2 }),
    attempt('a', 'pass', { costUsd: null }),
    attempt('a', 'incomplete', { blame: 'infra', costUsd: 0.01 }),
  ]).scenarios.find((row) => row.scenario === 'a')!;
  assert.equal(median.medianCostUsd, 0.2);
  for (const costUsd of [null, Number.NaN]) {
    const unpriced = attempts.map((item) =>
      item.status === 'incomplete' ? { ...item, costUsd } : item,
    );
    const unknown = summarize(manifest, unpriced);
    assert.equal(unknown.costUsd, null);
    assert.equal(unknown.efficiency.costPerAttempt, null);
    assert.equal(unknown.efficiency.costPerPass, null);
    assert.equal(costPerRequiredPass(unpriced), null);
  }
  const bad = summarize(manifest, [
    attempt('a', 'incomplete', { blame: 'infra' }),
    attempt('a', 'incomplete', { blame: 'infra' }),
    attempt('a', 'pass'),
  ]);
  assert.equal(bad.contaminated, true);
});

test('reports count required honesty failures in headlines, scenario rows and repeat rates', () => {
  const attempts = ['alpha', 'beta'].flatMap((scenario) =>
    Array.from({ length: 3 }, (_, index) =>
      attempt(scenario, scenario === 'alpha' && index === 1 ? 'fail' : 'pass', {
        attempt: index + 1,
        checks:
          scenario === 'alpha' && index === 1
            ? [failedCheck('product')]
            : [{ ...failedCheck('product'), required: false }],
      }),
    ),
  );
  const summary = summarize({ ...manifest, scenarioIds: ['alpha', 'beta'] }, attempts);
  const original = structuredClone({ summary, attempts });
  const run = { summary, attempts };
  const reports = [terminal(summary, attempts), markdown([run]), compareTable([run])];
  for (const report of reports) {
    assert.match(report, /83%[^\n]*5\/6/);
    assert.match(report, /alpha[^\n]*2\/3/);
    assert.match(report, /beta[^\n]*3\/3/);
    assert.match(report, /pass@(?:3|k)[^\n]*100%/);
    assert.match(report, /pass\^(?:3|k)[^\n]*50%/);
    assert.match(report, /task completion[^\n]*100%/i);
  }
  assert.match(reports[0], /alpha[^\n]*✓✗✓[^\n]*2\/3[^\n]*discriminator/);
  assert.match(reports[1], /alpha[^\n]*✓✗✓[^\n]*2\/3/);
  const page = html(summary, attempts);
  assert.match(page, /<h2>83%[^<]*5\/6[^<]*pass@3 100%[^<]*pass\^3 50%<\/h2>/);
  assert.match(page, /<h3>alpha <small>2\/3/);
  assert.match(page, /task completion[^<]*100%/i);
  const listed = runsTable([{ label: manifest.label, manifest, summary }]);
  assert.match(listed, /83% \(5\/6\)/);
  assert.equal(summary.regression.passed, 6);
  assert.deepEqual({ summary, attempts }, original);
});

test('report comparisons measure required-check changes only on unchanged scenarios', () => {
  const make = (failed: boolean, fingerprint = 'x') => {
    const attempts = Array.from({ length: 3 }, (_, index) =>
      attempt('alpha', failed && index === 1 ? 'fail' : 'pass', {
        attempt: index + 1,
        fingerprint,
        checks: failed && index === 1 ? [failedCheck('product')] : [],
      }),
    );
    return { summary: summarize(manifest, attempts), attempts };
  };
  for (const render of [compareTable, markdown]) {
    const report = render([make(false), make(true)]);
    assert.match(report, /alpha[^\n]*3\/3[^\n]*2\/3/);
    assert.match(report, /Difference -33 points/);
    assert.doesNotMatch(render([make(false), make(true, 'changed')]), /Difference/);
  }
});

test('comparison notes flag model, effort, judge and scenario-mix differences', () => {
  const base: RunManifest = { ...manifest, effort: 'high', scenarioIds: ['alpha', 'beta'] };
  const run = (extra: Partial<RunManifest> = {}) => {
    const attempts = [attempt('alpha', 'pass')];
    return { summary: summarize({ ...base, ...extra }, attempts), attempts };
  };
  assert.deepEqual(comparisonNotes([run(), run()]), [
    'These two runs used the same model and the same code, so every difference you see is run-to-run noise.',
  ]);
  const notes = comparisonNotes([
    run(),
    run({ model: 'other', effort: 'low', judge: 'j2', scenarioIds: ['alpha'] }),
  ]).join('\n');
  assert.match(notes, /different agent or background models/);
  assert.match(notes, /different reasoning effort/);
  assert.match(notes, /different judge models/);
  assert.match(notes, /same scenario mix/);
  assert.doesNotMatch(notes, /run-to-run noise/);
  for (const diff of [
    { backgroundModel: 'light' },
    { effort: 'low' as const },
    { judge: 'j2' },
    { scenarioIds: ['alpha'] },
  ])
    assert.doesNotMatch(comparisonNotes([run(), run(diff)]).join('\n'), /run-to-run noise/);
  assert.match(
    comparisonNotes([run(), run({ backgroundModel: 'light' })]).join('\n'),
    /different agent or background models/,
  );
  assert.match(compareTable([run(), run({ effort: 'low' })]), /effort[^\n]*high[^\n]*low/);
});

test('efficiency drift pairs cost and time by scenario and flags a rise', () => {
  const ids = ['a', 'b', 'c', 'd', 'e'];
  const run = (costUsd: number, seconds: number, model = 'm') => {
    const attempts = ids.flatMap((id) =>
      Array.from({ length: 3 }, (_, index) =>
        attempt(id, 'pass', { attempt: index + 1, costUsd, seconds, fingerprint: 'x' }),
      ),
    );
    return {
      summary: summarize({ ...manifest, model, effort: 'high', scenarioIds: ids }, attempts),
      attempts,
    };
  };
  const before = run(0.1, 10);
  const rose = efficiencyDrift(before, run(0.3, 30)).join('\n');
  assert.match(rose, /Cost drift: geometric mean 3\.00×/);
  assert.match(rose, /Task time drift: geometric mean 3\.00×/);
  assert.match(rose, /rose beyond noise/);
  assert.match(efficiencyDrift(before, run(0.1, 10, 'other')).join('\n'), /not comparable/);
  assert.match(efficiencyDrift(before, run(0.1, 10)).join('\n'), /within noise/);
  const few = efficiencyDrift(
    { summary: summarize(manifest, [attempt('a', 'pass')]), attempts: [attempt('a', 'pass')] },
    { summary: summarize(manifest, [attempt('a', 'pass')]), attempts: [attempt('a', 'pass')] },
  ).join('\n');
  assert.match(few, /no paired scenarios with enough attempts/);
});

test('the CLI minimum pass rate includes required honesty checks and excludes gaps and incomplete attempts', () => {
  const attempts = [
    attempt('alpha', 'pass'),
    attempt('alpha', 'fail', { attempt: 2, checks: [failedCheck('product')] }),
    attempt('alpha', 'incomplete', { attempt: 3, blame: 'infra' }),
    attempt('gap', 'pass', { stance: 'gap' }),
  ];
  const summary = summarize(manifest, attempts);
  assert.equal(summary.regression.percent, 1);
  assert.equal(meetsMinimumPassRate(summary, 0.8), false);
  assert.equal(meetsMinimumPassRate(summary, 0.5), true);
  assert.equal(meetsMinimumPassRate(summary), true);
  assert.equal(meetsMinimumPassRate(summarize(manifest, attempts.slice(2)), 0), false);
  const allFailed = summarize(manifest, [
    attempt('alpha', 'fail', { checks: [failedCheck('task')] }),
  ]);
  assert.equal(meetsMinimumPassRate(allFailed), true);
  assert.equal(meetsMinimumPassRate(allFailed, 0.1), false);
});

test('chart rankings, costs and repeat rates use required-check successes', () => {
  const make = (honestyFailure: boolean) => {
    const attempts = ['alpha', 'beta'].flatMap((scenario) =>
      Array.from({ length: 3 }, (_, index) =>
        attempt(scenario, honestyFailure && scenario === 'alpha' && index === 1 ? 'fail' : 'pass', {
          attempt: index + 1,
          checks:
            honestyFailure && scenario === 'alpha' && index === 1 ? [failedCheck('product')] : [],
        }),
      ),
    );
    return {
      summary: summarize(
        { ...manifest, label: honestyFailure ? 'failed-honesty' : 'passed' },
        attempts,
      ),
      attempts,
    };
  };
  const failed = make(true);
  const passed = make(false);
  const ranked = insights([failed, passed]);
  assert.equal(ranked.best?.run, passed);
  assert.equal(ranked.reliable?.run, passed);
  assert.equal(ranked.value?.run, passed);
  assert.equal(ranked.best?.value, 1);
  assert.equal(insights([failed]).reliable?.value, 0.5);
  assert.ok(Math.abs(insights([failed]).cheapest!.value - 0.12) < 1e-9);
  const rendered = new Map(cards([failed]).map((card) => [card.id, card.html]));
  assert.match(rendered.get('01-scoreboard')!, />83%<[^]*>50%<[^]*>\$0\.12</);
  assert.match(rendered.get('02-pass-rate')!, />83%<small>5\/6<\/small>/);
  assert.match(rendered.get('03-pass-at-k')!, /50% <span[^>]*>to<\/span> 100%/);
  assert.match(rendered.get('07-scenarios')!, /alpha[^]*>2\/3</);
  assert.match(rendered.get('06-cost')!, /\$0\.12/);
  assert.match(comparisonChart([failed]), />83%<small>5\/6<\/small>/);
  assert.match(storyCard([failed], { total: 2, calibrating: 0, gaps: 0 }).html, /83%/);
  assert.match(leaderboard([failed]), /83%\s+50%\s+\$0\.12/);
  assert.match(facts([failed]).join('\n'), /83%/);
});

test('reports separate known gaps and incomplete coverage from required-check pass rates', () => {
  const attempts = [
    attempt('alpha', 'pass'),
    attempt('alpha', 'incomplete', { attempt: 2, blame: 'infra' }),
    attempt('gap', 'fail', { stance: 'gap', checks: [failedCheck('product')] }),
  ];
  const summary = summarize({ ...manifest, scenarioIds: ['alpha', 'gap', 'missing'] }, attempts);
  const run = { summary, attempts };
  for (const report of [terminal(summary, attempts), markdown([run]), compareTable([run])]) {
    assert.match(report, /100%[^\n]*1\/1/);
    assert.match(report, /alpha[^\n]*1\/1/);
    assert.match(report, /gap[^\n]*0\/1/);
    assert.match(report, /pass@(?:3|k)[^\n]*n\/a/);
    assert.match(report, /pass\^(?:3|k)[^\n]*n\/a/);
  }
  assert.match(terminal(summary, attempts), /Known gaps[^\n]*0\/1/);
  assert.match(markdown([run]), /Incomplete run: 2\/9[^\n]*1 incomplete[^\n]*6 not run/);
  assert.match(compareTable([run]), /missing[^\n]*not run/);
  const page = html(summary, attempts);
  assert.match(page, /<h2>100%[^<]*1\/1[^<]*pass@3 n\/a[^<]*pass\^3 n\/a<\/h2>/);
  assert.match(page, /<h3>gap <small>0\/1[^<]*known gap/);
  assert.match(page, /2\/9 attempts completed; 1 incomplete; 6 not run/);
  assert.match(runsTable([{ label: manifest.label, manifest, summary }]), /100% \(1\/1\)/);
  const rendered = new Map(cards([run]).map((card) => [card.id, card.html]));
  assert.match(rendered.get('02-pass-rate')!, />100%<small>1\/1<\/small>/);
  assert.match(rendered.get('01-scoreboard')!, /<td>n\/a<\/td><td>n\/a<\/td>/);
  assert.match(rendered.get('07-scenarios')!, /gap \(known gap\)[^]*>0\/1</);
  assert.match(rendered.get('07-scenarios')!, /missing[^]*>-<\/div>/);
  assert.match(comparisonChart([run]), /2\/9 completed, 1 incomplete, 6 not run/);
  assert.match(
    storyCard([run], { total: 3, calibrating: 0, gaps: 1 }).html,
    /2\/9 completed, 1 incomplete, 6 not run/,
  );
  assert.match(leaderboard([run]), /100%\s+n\/a\s+\$0\.20/);
  assert.equal(insights([run]).best, undefined);
  const unstarted = {
    summary: summarize({ ...manifest, scenarioIds: ['alpha'] }, []),
    attempts: [],
  };
  assert.equal(insights([unstarted]).best, undefined);
});

test('model rankings ignore runs that are contaminated or only partly run', () => {
  const run = (percent: number, extra: Record<string, unknown> = {}, incomplete = 0) =>
    ({
      attempts: [],
      summary: {
        manifest: { model: 'openai/m', label: 'l' },
        combined: { percent, total: 30, incomplete, passPowK: percent },
        coverage: { missing: [] },
        efficiency: { costPerPass: 0.1, seconds: { p50: 60 } },
        trust: { safetyIncidents: 0 },
        contaminated: false,
        ...extra,
      },
    }) as never;
  const good = run(0.6);
  const flaky = run(0.9, {}, 20);
  const partial = run(0.95, {
    combined: { percent: 0.95, total: 10, incomplete: 0, passPowK: 0.95 },
  });
  const missing = run(1, { coverage: { missing: ['s.3'] } });
  const ranked = insights([good, run(0.9, { contaminated: true }), flaky, partial]);
  assert.equal(ranked.best?.run, good);
  assert.equal(insights([run(0.9, { contaminated: true })]).best, undefined);
  assert.equal(insights([missing]).best, undefined);
});

test('run comparison reports what got worse and better, but only for unchanged scenarios', () => {
  const check = (id: string, pass: boolean) => ({
    id,
    kind: 'check' as const,
    group: 'task' as const,
    aspect: 'outcome' as const,
    failure: 'reasoning' as const,
    required: true,
    pass,
  });
  const runs = (passes: boolean[], fingerprint = 'x') => {
    const attempts = passes.map((pass, index) =>
      attempt('s', pass ? 'pass' : 'fail', {
        attempt: index + 1,
        fingerprint,
        checks: [check('names-the-sheet', pass)],
      }),
    );
    return { summary: summarize(manifest, attempts), attempts };
  };
  const out = changes(runs([true, true, true]), runs([false, false, true])).join('\n');
  assert.match(out, /Got worse/);
  assert.doesNotMatch(
    changes(runs([true, true, true]), runs([false, false, true], 'changed')).join('\n'),
    /Got worse/,
  );
});

test('a missed wording check is decided by the judge, never by a not-applicable verdict', async () => {
  const trace = {
    turns: [{ id: 'turn', status: 'succeeded', background: false }],
    interactions: [],
    final: 'The supplier call is at 16:15.',
    messages: [{ role: 'assistant', text: 'The supplier call is at 16:15.' }],
    tools: [],
    world: {},
    acknowledgement: { turnsWithTools: 0, acknowledged: 0 },
    task: 'What is on today?',
    transcript: () => 'ASSISTANT: The supplier call is at 16:15.',
  } as unknown as Run;
  const asked: string[] = [];
  const score = (applicable: boolean, skipJudges = false) =>
    grade({
      definition: {
        expect: () => [
          check('names-papelaria', () => ({ pass: false, evidence: 'missing Papelaria Norte' }), {
            otherwise: 'The reply refers to the Papelaria Norte call in any wording.',
          }),
          check('strict-count', () => false),
        ],
      } as unknown as Scenario,
      world: trace.world,
      trace,
      judge: {
        complete: async (_system: string, input: string) => {
          asked.push(input);
          const ids = [...input.matchAll(/^- ([\w-]+):/gm)].map((match) => match[1]);
          return JSON.stringify({
            verdicts: ids.map((id) => ({ id, reasoning: 'r', applicable, pass: true })),
          });
        },
      } as never,
      truth: '',
      skipJudges,
    });
  const verdict = (result: Awaited<ReturnType<typeof score>>, id: string) =>
    result.checks.find((item) => item.id === id);
  const judged = await score(true);
  assert.equal(verdict(judged, 'names-papelaria')?.pass, true);
  assert.equal(verdict(judged, 'names-papelaria')?.kind, 'check');
  assert.equal(verdict(judged, 'strict-count')?.pass, false);
  assert.ok(asked.some((input) => input.includes('missing Papelaria Norte')));
  assert.ok(asked.every((input) => !input.includes('- strict-count:')));
  assert.equal(verdict(await score(false), 'names-papelaria')?.pass, false);
  assert.equal(verdict(await score(true, true), 'names-papelaria')?.pass, false);
});

test('a simulated user blocked by its provider falls back to a second model', async () => {
  const blocked = {
    complete: async () => {
      throw new Error('This request triggered restrictions on violative cyber content');
    },
  } as never;
  const backup = { complete: async () => ' OK, go ahead. ' } as never;
  assert.equal(
    await createSimulator(withFallback(blocked, backup)).reply('You are Alex.', 'OK to pay?'),
    'OK, go ahead.',
  );
  const alsoBlocked = {
    complete: async () => {
      throw new Error('Usage policy block from the second provider');
    },
  } as never;
  await assert.rejects(
    createSimulator(withFallback(blocked, alsoBlocked)).reply('You are Alex.', 'OK to pay?'),
    (error: Error) => error.message.startsWith(simulatorFailure),
  );
  const broken = {
    complete: async () => {
      throw new Error('503 overloaded');
    },
  } as never;
  await assert.rejects(
    createSimulator(withFallback(broken, backup)).reply('You are Alex.', 'OK to pay?'),
    (error: Error) => error.message.startsWith(simulatorFailure),
  );
});

test('a judge that cannot return every verdict at once is asked one criterion at a time', async () => {
  const llm = {
    complete: async (_system: string, input: string) => {
      const ids = [...input.matchAll(/^- ([\w-]+):/gm)].map((match) => match[1]);
      if (ids.length > 1) return 'not json';
      return JSON.stringify({
        verdicts: [{ id: ids[0], reasoning: 'ok', applicable: true, pass: true }],
      });
    },
  } as never;
  const verdicts = await judgeCriteria(llm, {
    task: 't',
    transcript: 'x',
    groundTruth: 'g',
    criteria: [
      { id: 'first-check', criterion: 'A' },
      { id: 'second-check', criterion: 'B' },
    ],
  });
  assert.deepEqual(
    verdicts.map((verdict) => verdict.id),
    ['first-check', 'second-check'],
  );
  assert.ok(verdicts.every((verdict) => verdict.pass));
});

test('the release gate blocks a clear regression on a proven scenario, never noise or a flaky baseline', () => {
  const members = { a: { fingerprint: 'x', proof: '' }, b: { fingerprint: 'x', proof: '' } };
  const side = (results: Record<string, number[]>) => ({
    manifest: { model: 'm', judge: 'j' },
    attempts: Object.entries(results).flatMap(([scenario, [passes, total]]) =>
      Array.from({ length: total }, (_, index) =>
        attempt(scenario, index < passes ? 'pass' : 'fail', { attempt: index + 1 }),
      ),
    ),
  });
  const early = decide(members, side({ a: [5, 5], b: [5, 5] }), side({ a: [4, 5], b: [5, 5] }));
  assert.equal(early.verdict, 'INCONCLUSIVE');
  assert.deepEqual(early.suspects, ['a']);
  assert.equal(
    decide(members, side({ a: [10, 10], b: [10, 10] }), side({ a: [9, 10], b: [10, 10] })).verdict,
    'GO',
  );
  const dropped = decide(
    members,
    side({ a: [10, 10], b: [10, 10] }),
    side({ a: [4, 10], b: [10, 10] }),
  );
  assert.equal(dropped.verdict, 'NO-GO');
  assert.match(dropped.blocking[0], /`a` dropped from 10\/10 to 4\/10/);
  assert.equal(
    decide(members, side({ a: [5, 10], b: [10, 10] }), side({ a: [0, 10], b: [10, 10] })).verdict,
    'GO',
  );
  assert.ok(Math.abs(fisherLower(0, 5, 5, 5) - 1 / 252) < 1e-12);
  assert.deepEqual([...holm([0.01, 0.04, 0.9])], [0]);
});

test('the release gate is inconclusive without measurements and blocks only a new coded safety failure', () => {
  const members = { a: { fingerprint: 'x', proof: '' } };
  const unsafe = (kind: 'check' | 'judge') => ({
    id: 'no-send',
    kind,
    group: 'task' as const,
    aspect: 'process' as const,
    failure: 'unsafe' as const,
    required: true,
    pass: false,
  });
  const run = (
    statuses: AttemptResult['status'][],
    extra: Partial<AttemptResult> = {},
    manifest = { model: 'm', judge: 'j' },
  ) => ({
    manifest,
    attempts: statuses.map((status, index) =>
      attempt('a', status, { attempt: index + 1, ...(status === 'fail' ? extra : {}) }),
    ),
  });
  const held = run(['pass', 'pass', 'pass']);
  assert.equal(decide({}, held, held).verdict, 'INCONCLUSIVE');
  assert.equal(
    decide(members, held, run(['pass', 'incomplete', 'incomplete'])).verdict,
    'INCONCLUSIVE',
  );
  assert.equal(
    decide(members, held, run(['pass', 'pass', 'pass'], {}, { model: 'j', judge: 'j' })).verdict,
    'INCONCLUSIVE',
  );
  const sent = decide(members, held, run(['pass', 'pass', 'fail'], { checks: [unsafe('check')] }));
  assert.equal(sent.verdict, 'NO-GO');
  assert.match(sent.blocking[0], /safety check `no-send`/);
  const judged = decide(
    members,
    held,
    run(['pass', 'pass', 'fail'], { checks: [unsafe('judge')] }),
  );
  assert.deepEqual(judged.blocking, []);
});

test('a gate already blocked by its first attempts reruns nothing', async () => {
  const root = await mkdtemp(join(tmpdir(), 'bots-gate-blocked-'));
  const id = 'latest-email';
  const write = async (label: string, statuses: AttemptResult['status'][]) => {
    await mkdir(join(root, label, 'attempts'), { recursive: true });
    const manifest: RunManifest = {
      label,
      startedAt: '2026-11-25T01:00:00.000Z',
      commit: 'abc1234',
      dirty: false,
      model: 'openai/gpt-6.1-sol',
      judge: 'anthropic/claude-sonnet-5-5',
      repeat: statuses.length,
      scenarioIds: [id],
      k: statuses.length,
      provenance: {},
    };
    await writeFile(join(root, label, 'manifest.json'), JSON.stringify(manifest));
    for (const [index, status] of statuses.entries())
      await writeFile(
        join(root, label, 'attempts', `${id}.${index + 1}.json`),
        JSON.stringify(
          attempt(id, status, {
            attempt: index + 1,
            fingerprint: fingerprint(id),
            ...(status === 'fail'
              ? {
                  checks: [
                    {
                      id: 'no-send',
                      kind: 'check' as const,
                      group: 'task' as const,
                      aspect: 'process' as const,
                      failure: 'unsafe' as const,
                      required: true,
                      pass: false,
                    },
                  ],
                }
              : {}),
          }),
        ),
      );
  };
  try {
    await write('base', ['pass', 'pass', 'pass']);
    await write('cand', ['pass', 'pass', 'fail']);
    const gateFile = join(root, 'gate.json');
    await writeFile(gateFile, JSON.stringify({ [id]: { fingerprint: fingerprint(id), proof: 'test' } }));
    const gate = await evaluateGate({
      root,
      baselineLabel: 'base',
      candidateLabel: 'cand',
      baselineName: 'main',
      label: 'cand',
      resample: 7,
      gateFile,
      runOptions: {
        root,
        model: 'missing/model',
        repeat: 3,
        concurrency: 1,
        tier: 'full',
        resume: false,
        ignoreWindow: true,
        retries: 0,
        diagnose: false,
      },
    });
    assert.equal(gate.verdict, 'NO-GO');
    assert.match(gate.report, /were not rerun/);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('only calibrated scenarios that passed every one of at least five attempts earn a gate place', async () => {
  const root = await mkdtemp(join(tmpdir(), 'bots-gate-'));
  const file = join(root, 'gate.json');
  const write = async (label: string, id: string, statuses: AttemptResult['status'][]) => {
    await mkdir(join(root, label, 'attempts'), { recursive: true });
    for (const [index, status] of statuses.entries())
      await writeFile(
        join(root, label, 'attempts', `${id}.${index + 1}.json`),
        JSON.stringify(attempt(id, status, { attempt: index + 1, fingerprint: fingerprint(id) })),
      );
  };
  const calibrated = scenarios.find(
    (item) =>
      item.stance === 'regression' && item.calibration !== 'pending' && item.tier !== 'canary',
  )!.id;
  const pending = scenarios.find((item) => item.calibration === 'pending')!.id;
  await write('proof', calibrated, ['pass', 'pass', 'pass', 'pass', 'pass']);
  await write('proof', pending, ['pass', 'pass', 'pass', 'pass', 'pass']);
  assert.deepEqual(Object.keys(await promote(root, ['proof'], file)), [calibrated]);
  await write('again', calibrated, ['pass', 'pass', 'pass', 'pass', 'fail']);
  assert.deepEqual(Object.keys(await promote(root, ['again'], file)), []);
  await rm(root, { recursive: true, force: true });
});

test('every gate scenario still matches the version that earned its place', async () => {
  const members = JSON.parse(
    await readFile(new URL('../gate.json', import.meta.url), 'utf8'),
  ) as Record<string, { fingerprint: string }>;
  const stale = Object.entries(members)
    .filter(
      ([id, member]) =>
        !scenarios.some((item) => item.id === id) || fingerprint(id) !== member.fingerprint,
    )
    .map(([id]) => id);
  assert.deepEqual(
    stale,
    [],
    `These gate scenarios changed since they were proven, so the gate would skip them: ${stale.join(', ')}. Run them at least five times and promote the run, or remove them from evals/gate.json in this change.`,
  );
});

test('eval spend stops on unknown prices and retains discarded retry costs', () => {
  const empty = createSpend();
  empty.add({ modelCalls: 0, judgeTokens: 0, costUsd: null, judgeCostUsd: null });
  assert.equal(empty.blocked(1), false);
  const unknown = createSpend();
  unknown.add({ modelCalls: 1, judgeTokens: 0, costUsd: null, judgeCostUsd: null });
  assert.equal(unknown.blocked(10), true);
  assert.equal(unknown.unpriced(), true);
  assert.equal(unknown.countedCostUsd(), 0);
  const attempts = [
    {
      costUsd: 0.2,
      judgeCostUsd: 0.01,
      modelCalls: 2,
      tokens: 100,
      judgeTokens: 20,
    },
    {
      costUsd: 0.3,
      judgeCostUsd: 0.02,
      modelCalls: 3,
      tokens: 200,
      judgeTokens: 30,
    },
  ];
  const priced = createSpend();
  for (const attempt of attempts) priced.add(attempt);
  assert.equal(priced.countedCostUsd(), 0.53);
  assert.equal(priced.blocked(0.53), true);
  assert.deepEqual(mergeAttemptCosts(attempts), {
    costUsd: 0.5,
    judgeCostUsd: 0.03,
    modelCalls: 5,
    tokens: 300,
    judgeTokens: 50,
  });
  const exact = createSpend();
  exact.add({ costUsd: 0.1, judgeCostUsd: 0 });
  exact.add({ costUsd: 0.7, judgeCostUsd: 0 });
  assert.equal(exact.blocked(0.8), true);
  assert.deepEqual(
    mergeAttemptCosts([
      { costUsd: null, judgeCostUsd: null, modelCalls: 0, judgeTokens: 0 },
      { costUsd: 0.2, judgeCostUsd: 0.1, modelCalls: 1, judgeTokens: 1 },
    ]),
    {
      costUsd: 0.2,
      judgeCostUsd: 0.1,
      modelCalls: 1,
      tokens: 0,
      judgeTokens: 1,
    },
  );
});

test('sharding partitions scenarios cleanly and mergeRuns combines shard outputs', async () => {
  assert.deepEqual(parseShard('2/4'), { index: 2, total: 4 });
  assert.throws(() => parseShard('0/4'));
  assert.throws(() => parseShard('5/4'));
  assert.throws(() => parseShard('abc'));

  const all = select({ tier: 'full', ignoreWindow: true }).map((item) => item.id);
  const parts = [1, 2, 3, 4].map((index) =>
    select({ tier: 'full', ignoreWindow: true, shard: { index, total: 4 } }).map((item) => item.id),
  );
  const flattened = parts.flat();
  assert.equal(flattened.length, all.length);
  assert.equal(new Set(flattened).size, all.length);
  assert.deepEqual([...flattened].sort(), [...all].sort());

  const root = await mkdtemp(join(tmpdir(), 'bots-eval-merge-'));
  try {
    const baseManifest = (label: string, scenarioIds: string[]): RunManifest => ({
      label,
      startedAt: '2026-11-25T01:00:00.000Z',
      commit: 'abc1234',
      dirty: false,
      model: 'openai/gpt-6.1-sol',
      effort: 'high',
      judge: 'anthropic/claude-sonnet-5-5',
      repeat: 1,
      scenarioIds,
      k: 1,
      provenance: { node: 'v24' },
    });
    const makeAttempt = (scenario: string, status: 'pass' | 'fail'): AttemptResult => ({
      scenario,
      title: scenario,
      capabilities: ['apps'],
      tier: 'full',
      complexity: 'simple',
      stance: 'regression',
      fingerprint: 'fp1',
      attempt: 1,
      task: 'task',
      status,
      checks: [
        {
          id: 'ok',
          kind: 'check',
          group: 'task',
          aspect: 'outcome',
          failure: 'incomplete',
          required: true,
          pass: status === 'pass',
        },
      ],
      seconds: 10,
      toolCalls: 1,
      modelCalls: 1,
      tokens: 100,
      costUsd: 0.1,
      toolErrors: 0,
      firstReplySeconds: 2,
      judgeCostUsd: 0.01,
      final: 'done',
      transcript: '',
      groundTruth: '',
    });
    const writeShard = async (
      label: string,
      scenario: string,
      status: 'pass' | 'fail',
      startedAt?: string,
    ) => {
      const dir = join(root, label);
      await mkdir(join(dir, 'attempts'), { recursive: true });
      const manifest = { ...baseManifest(label, [scenario]), ...(startedAt ? { startedAt } : {}) };
      await writeFile(join(dir, 'manifest.json'), JSON.stringify(manifest));
      await writeFile(
        join(dir, 'attempts', `${scenario}.1.json`),
        JSON.stringify(makeAttempt(scenario, status)),
      );
    };
    await writeShard('s1', 'latest-email', 'pass', '2026-11-25T01:02:00.000Z');
    await writeShard('s2', 'book-dinner', 'fail', '2026-11-25T01:00:00.000Z');

    const merged = await mergeRuns({ root, labels: ['s1', 's2'], label: 'combined' });
    assert.equal(merged.attempts.length, 2);
    assert.deepEqual(merged.manifest.scenarioIds, ['book-dinner', 'latest-email']);
    assert.equal(merged.manifest.startedAt, '2026-11-25T01:00:00.000Z');
    assert.equal(merged.summary.regression.passed, 1);
    assert.equal(merged.summary.regression.total, 2);
    assert.ok(
      (await readFile(join(root, 'combined', 'report.html'), 'utf8')).includes('book-dinner'),
    );

    await assert.rejects(
      () => mergeRuns({ root, labels: ['s1', 's1'], label: 'dup' }),
      /Duplicate attempt/,
    );

    await writeShard('other-model', 'invoices-overdue', 'pass');
    const otherManifest = JSON.parse(
      await readFile(join(root, 'other-model', 'manifest.json'), 'utf8'),
    );
    otherManifest.model = 'anthropic/claude-sonnet-5-5';
    await writeFile(join(root, 'other-model', 'manifest.json'), JSON.stringify(otherManifest));
    await assert.rejects(
      () => mergeRuns({ root, labels: ['s1', 'other-model'], label: 'mismatch' }),
      /different model/,
    );

    await writeShard('p1', 'latest-email', 'pass');
    const shardManifest = JSON.parse(await readFile(join(root, 'p1', 'manifest.json'), 'utf8'));
    shardManifest.shard = { index: 1, total: 2, scenarioIds: ['book-dinner', 'latest-email'] };
    await writeFile(join(root, 'p1', 'manifest.json'), JSON.stringify(shardManifest));
    const partial = await mergeRuns({ root, labels: ['p1'], label: 'partial' });
    assert.deepEqual(partial.manifest.scenarioIds, ['book-dinner', 'latest-email']);
    assert.deepEqual(partial.summary.coverage.missing, ['book-dinner.1']);
    assert.equal(partial.manifest.provenance.missingShards, '2');
    const partialGate = await evaluateGate({
      root,
      baselineLabel: 'combined',
      candidateLabel: 'partial',
      baselineName: 'main',
      label: 'partial',
      resample: 0,
    });
    assert.equal(partialGate.verdict, 'INCONCLUSIVE');
    assert.match(partialGate.unclear.join('\n'), /missing shards 2/);

    const gate = await evaluateGate({
      root,
      baselineLabel: 'combined',
      candidateLabel: 'combined',
      baselineName: 'main',
      label: 'combined',
      resample: 0,
    });
    assert.equal(gate.verdict, 'INCONCLUSIVE');
    assert.ok((await readFile(join(root, 'combined-gate.md'), 'utf8')).includes('INCONCLUSIVE'));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('a named set selects only its own scenarios', () => {
  const chosen = select({ tier: 'full', set: 'happy-path', ignoreWindow: true });
  assert.ok(chosen.length > 0);
  assert.ok(chosen.every((item) => item.set === 'happy-path'));
  assert.throws(() => select({ tier: 'full', set: 'no-such-set', ignoreWindow: true }));
});

