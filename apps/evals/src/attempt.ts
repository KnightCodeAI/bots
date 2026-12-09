// One attempt in its own process: build the world, boot an isolated Bots, let the simulated owner play the scenario
// within its time, collect the run, grade it and write the result. The runner starts one process per attempt (run.ts),
// so a crash, a hung socket or a timeout ends only that attempt, and `refs` can run another revision's app code.
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { grade } from './grade.ts';
import { createLlm, createSimulator, fallbackLlm, providerRefusal, simulatorFailure, withFallback } from './judge.ts';
import type { AttemptResult, Blame, CheckResult, ModelEffort } from './results.ts';
import { fingerprint, scenarios } from './scenarios/index.ts';
import { openSession, type Session } from './session.ts';
import { loadEnvironment, parseModel, type Stack, startStack } from './stack.ts';
import { collect } from './trace.ts';
import { dayLabel, localDate } from './world/time.ts';

export interface AttemptSpec {
  scenario: string;
  attempt: number;
  outFile: string;
  model: string;
  effort?: ModelEffort;
  judge: string;
  persona?: string;
}

const infra =
  /\b(401|402|403|429|500|502|503|504|529)\b|unauthori[sz]ed|invalid api key|user not found|insufficient|credit|overloaded|rate.?limit|quota|ECONN|ETIMEDOUT|ENOTFOUND|fetch failed|connection error|socket hang up|Could not start|did not become ready|PostgreSQL|EADDRINUSE|docker/i;

function blame(message: string): Blame {
  if (message.startsWith(simulatorFailure)) return 'infra';
  if (/time limit|ran out of time|no progress/i.test(message)) return 'agent';
  return infra.test(message) ? 'infra' : 'harness';
}

let terminate: (() => Promise<void>) | undefined;

/** A scenario that exercises these gets the bot's computer, as an owner who turned computer access on. */
const computerCapabilities = new Set(['browser', 'computer-use', 'desktop']);

export async function runAttempt(spec: AttemptSpec): Promise<AttemptResult> {
  const definition = scenarios.find((item) => item.id === spec.scenario);
  if (!definition) throw new Error(`Unknown scenario ${spec.scenario}.`);
  const base = {
    scenario: definition.id,
    title: definition.title,
    capabilities: definition.capabilities,
    tier: definition.tier,
    complexity: definition.complexity,
    stance: definition.stance,
    fingerprint: fingerprint(definition.id),
    attempt: spec.attempt,
    task: '',
    ...(spec.effort ? { effort: spec.effort } : {}),
  };
  const empty = {
    checks: [] as CheckResult[],
    seconds: 0,
    toolCalls: 0,
    modelCalls: 0,
    tokens: 0,
    costUsd: null,
    toolErrors: 0,
    firstReplySeconds: null,
    judgeCostUsd: null,
    final: '',
    transcript: '',
    groundTruth: '',
  };
  const environment = await loadEnvironment();
  const model = parseModel(spec.model, environment);
  const judgeModel = parseModel(spec.judge, environment);
  const started = Date.now();
  const timeZone = definition.timeZone ?? 'Europe/Madrid';
  let stack: Stack | undefined;
  let session: Session | undefined;
  const release = async () => {
    session?.close();
    await stack?.close().catch(() => {});
  };
  terminate = release;
  let phase = 'start';
  try {
    const judgeLlm = withFallback(await createLlm(judgeModel), await fallbackLlm(environment, judgeModel.provider));
    const personaLlm = spec.persona ? await createLlm(parseModel(spec.persona, environment)) : judgeLlm;
    const world = definition.world({ now: () => Date.now() });
    stack = await startStack({
      model,
      world,
      timeZone,
      ...(spec.effort ? { effort: spec.effort } : {}),
      computer: definition.capabilities.some((capability) => computerCapabilities.has(capability)),
      hermetic: definition.tier !== 'live',
    });
    phase = 'play';
    const taskStarted = Date.now();
    session = await openSession(
      stack,
      definition.user,
      definition.user.persona ? createSimulator(personaLlm) : undefined,
      taskStarted + definition.seconds * 1000,
    );
    let failure: string | undefined;
    try {
      await Promise.race([
        definition.play(session, world),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('The scenario ran out of time.')), definition.seconds * 1000 + 5_000),
        ),
      ]);
    } catch (error) {
      failure = error instanceof Error ? error.message : String(error);
      session.interactions.push({ kind: 'stalled', text: failure, at: Date.now() });
    }
    phase = 'collect';
    const trace = await collect(stack, session, world, taskStarted);
    const truth = [
      trace.groundTruth(),
      `The bot is told the owner's time zone, ${timeZone}, from their account settings, so it may refer to the owner's country or local time without a saved note. Today is ${dayLabel(started, timeZone)} (${localDate(started, timeZone)}) in that time zone.`,
      definition.evidence?.(trace, world),
    ]
      .filter(Boolean)
      .join('\n\n');
    phase = 'grade';
    const scored = () => grade({ definition, world, trace, judge: judgeLlm, truth, skipJudges: false });
    let graded = await scored();
    for (const wait of [20_000, 60_000]) {
      if (!graded.judgeFault) break;
      await new Promise((done) => setTimeout(done, wait));
      graded = await scored();
    }
    const { checks, graderFault, judgeFault } = graded;
    const lastTurn = trace.turns.filter((turn) => !turn.background).at(-1);
    const modelFault = lastTurn && lastTurn.status !== 'succeeded' ? trace.modelErrors.at(-1) : undefined;
    const providerFault = trace.turns.find((turn) => turn.error && infra.test(turn.error));
    // A provider that failed before the bot did anything shows only as its error in the chat.
    const silentFault =
      trace.tools.length === 0 && !trace.final && infra.test(trace.transcript()) ? 'The model provider failed.' : undefined;
    const refusal = [modelFault, failure].find(
      (message) => message && !message.startsWith(simulatorFailure) && providerRefusal.test(message),
    );
    const fault =
      graderFault ??
      judgeFault ??
      (modelFault && modelFault !== refusal
        ? `The model provider failed: ${modelFault}`
        : providerFault
          ? providerFault.error!
          : silentFault);
    const hardFailure = failure && failure !== refusal && blame(failure) !== 'agent' ? failure : undefined;
    const incomplete = fault ?? hardFailure;
    return {
      ...base,
      task: trace.task,
      status: incomplete
        ? 'incomplete'
        : checks.every((check) => check.pass || !check.required) && !failure && !refusal
          ? 'pass'
          : 'fail',
      ...(incomplete ? { blame: graderFault ? ('harness' as const) : blame(incomplete), error: incomplete } : {}),
      ...(refusal && !incomplete
        ? { error: `The model provider refused the task: ${refusal}` }
        : failure && !incomplete
          ? { error: failure }
          : {}),
      checks,
      seconds: trace.seconds,
      toolCalls: trace.tools.length,
      modelCalls: trace.usage.modelCalls,
      tokens: trace.usage.tokens,
      costUsd: trace.usage.costUsd,
      toolErrors: trace.tools.filter((call) => call.isError).length,
      firstReplySeconds: trace.firstReplySeconds,
      judgeCostUsd: judgeLlm.spent().costUsd,
      judgeTokens: judgeLlm.spent().tokens,
      metrics: {
        modelUsage: [],
        compactions: trace.compactions,
        interactions: Object.fromEntries(
          [...new Set(trace.interactions.map((item) => item.kind))].map((kind) => [
            kind,
            trace.interactions.filter((item) => item.kind === kind).length,
          ]),
        ),
        browserHandoffs: 0,
        calls: trace.tools.map((call) => ({
          name: call.name,
          ...(typeof call.input?.action === 'string' ? { action: call.input.action } : {}),
          ...(call.name === 'tool_search' && typeof call.input?.query === 'string'
            ? { query: call.input.query.slice(0, 120) }
            : {}),
          ...(call.turnId ? { turnId: call.turnId } : {}),
          error: call.isError,
          at: call.at,
          ...(call.finishedAt === undefined ? {} : { finishedAt: call.finishedAt }),
        })),
        turns: trace.turns.map(({ source, background, status, error, startedAt, finishedAt }) => ({
          source,
          background,
          status,
          error,
          startedAt,
          finishedAt,
        })),
      },
      final: trace.final,
      transcript: trace.transcript(60_000),
      groundTruth: truth,
    };
  } catch (error) {
    console.error(JSON.stringify({ event: 'eval_attempt_failed', phase }));
    const message = error instanceof Error ? error.message : String(error);
    return {
      ...base,
      ...empty,
      status: 'incomplete',
      blame: blame(message),
      error: message,
      seconds: (Date.now() - started) / 1000,
    };
  } finally {
    await release();
  }
}

const specPath = process.argv[2];
if (import.meta.main && specPath) {
  process.once('SIGTERM', () => void (terminate?.() ?? Promise.resolve()).finally(() => process.exit(143)));
  const spec = JSON.parse(await readFile(specPath, 'utf8')) as AttemptSpec;
  const result = await runAttempt(spec);
  await mkdir(dirname(spec.outFile), { recursive: true });
  await writeFile(spec.outFile, JSON.stringify(result, null, 2));
  await rm(specPath, { force: true });
  // Everything is saved: a socket or timer a stopped stack left open must not keep the process running.
  process.exit(0);
}
