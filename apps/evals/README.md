# HeyGofer capability evals

Real tasks against a real HeyGofer with a real model. Each attempt runs in its own process and boots its own `bots-api`
on a database of its own, with fake apps (Gmail, Calendar, Sheets, Drive, Docs, Slack through the fake integration
provider; Notion and Linear as fake MCP servers signed in with OAuth). A simulated owner asks, answers and approves.
The score comes from what changed in the fake world and what the bot said, not from its tone. A judge model decides
the criteria that need judgement, and holds every attempt to the bot's own style guide (the product criteria). Evals
call live models and cost money (about $0.01 to $0.40 an attempt); the unit tests (`bun x vitest --run`) never do.

## Run them

From the repository root:

```sh
bun run evals doctor --fix                         # database, computer image, supervisor, catalog, keys
bun run evals run --tier pr --repeat 1 --budget 5  # the small suite, once
bun run evals run                                  # the full controlled suite, three attempts each
bun run evals run --tier live --repeat 1 --concurrency 3 --budget 60   # every scenario, once
bun run evals help                                 # every command and option
```

- Keys come from the environment or the repository's `.env` (ignored by git): `OPENAI_API_KEY`,
  `ANTHROPIC_API_KEY` or `OPENROUTER_API_KEY`. Without `--model` and `--judge`, the keys pick them (`doctor` prints
  which). `local/<model>` runs on an OpenAI-compatible server on this machine (Ollama by default) for free.
- Attempts create their databases on `BOTS_TEST_DATABASE_URL`, or on a disposable Postgres container
  (`bots-evals-postgres`, port 55439) that `doctor --fix` and `run` start.
- Results go to `.local/bots-evals/<label>/`: `manifest.json`, `summary.json`, `report.html` with every transcript and
  check, and one JSON file and one log per attempt. A label is never overwritten; `--resume` finishes a run that
  stopped, redoing only its incomplete attempts. `cleanup` drops the databases a crashed run left behind.

## Websites, the browser and the owner's computer

A scenario's websites are made-up hosts served by the attempt (`world/sites.ts`); every request is kept as a visit
the checks read.

- The bot's `web_fetch` reaches them through the stack's web transport (the API's test-only `web` setting); any other
  host is the public web.
- A scenario with the `browser`, `computer-use` or `desktop` capability gives the bot its computer: a real Docker
  computer from the computer image (`knightcode-computer:local`), started by the computer supervisor in its own
  container (`bots-evals-supervisor`, port 55440, shared by every attempt). Its Chrome browses through the attempt's
  proxy, which answers the scenario's hosts over HTTPS with a certificate from an authority made for the attempt
  (trusted through a Chrome policy written at start), and refuses every other host unless the tier is `live`.
- Logins in a world are saved in the owner's vault. When the bot hands over its screen (`request_takeover`), the
  simulated owner takes it, types the scripted login or one-time code into the page and hands it back; a
  `secret-request` card is answered with the scripted value.
- A world's `localFiles` are the owner's own computer: a home folder in a container, linked as the desktop app links
  it, where each `run_on_my_computer` command runs. The checks then read that home folder.
- A world's `screen` is the owner's own Mac screen for `my_screen` and `my_screen_act` (`world/screen.ts`): apps with
  one window each and a Dock, linked through the desktop app's own screen code, so its refusals (terminals, browsers)
  are the real ones. The picture is plain gray; the controls list carries what is on screen. The owner declines every
  command. The checks read the steps that reached an app and the apps' state.
- A world's `customServers` are MCP servers the owner added by address, signed in with OAuth.
- Pictures, videos and PDFs a scenario needs are made with the computer image's tools in a throwaway container.

`doctor --fix` builds the computer image (several minutes the first time) and starts the supervisor.

## Tiers

| Tier | What it runs | Selected by |
| --- | --- | --- |
| `canary` | the harness canary; runs before everything, and if it fails twice nothing is scored | every run |
| `pr` | the small suite, without cases still calibrating (`--include-pending` adds them) | `--tier pr` |
| `full` | every controlled case except the release suite | default |
| `release` | `full` plus everyday work across every app, run before a release | `--tier release` |
| `live` | everything, including the cases on the open web | `--tier live` |

`--scenario a,b`, `--capability apps` and `--set happy-path` narrow a run; `--shard 1/4` runs a quarter and `merge`
combines the shards.

## Scoring and comparing

An attempt passes when every required check passes. Provider and infrastructure faults are retried after 30 and 90
seconds and count as incomplete, never against the bot. Per scenario the report gives pass@1, pass@k (at least one of
k attempts passes) and pass^k (all k pass); incomplete attempts count neither way. Scenarios with a `gap` are known
gaps (something HeyGofer cannot do yet), scored apart. `diagnose` explains failures, `review` lets a person
judge attempts, `rejudge` re-grades them with another judge.

`models a b` runs the same suite on several models, `refs main my-branch` on several revisions of the app code (the
scenarios and harness stay this checkout's), and `compare` sets saved runs side by side. `gate --baseline main` runs
both sides and gives a GO, NO-GO or INCONCLUSIVE verdict from the proven gate scenarios in `gate.json`; a scenario
earns its place with `promote <label>...` after passing every one of at least five attempts, and loses it when it
fails or changes.

## CI

The **Evals** workflow (`.github/workflows/evals.yml`) runs the full tier nightly on `main` in four shards, and by
hand any tier, alone or against a baseline (a nightly run that scored the baseline commit is reused). It needs the
`EVALS_OPENAI_API_KEY` and `EVALS_ANTHROPIC_API_KEY` repository secrets (`EVALS_OPENROUTER_API_KEY` for OpenRouter
models). Its scores never fail CI; the reports are the `bots-evals` artifact, kept 14 days, and the run summary.

## Known gaps

A scenario that asks for something HeyGofer does not do yet sets `gap: '<the missing feature>'` instead of
`stance: 'regression'`. It is scored apart, `list` and the run report print the reason, and it passes once HeyGofer does
it. A reason that starts with `none known` has no recorded cause: HeyGofer seems to have the feature, and a run decides
whether the scenario can become a regression.

## Not running yet

`pending/` lists the scenarios that do not run against HeyGofer yet and what each needs.
