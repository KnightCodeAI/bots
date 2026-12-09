# Bombadil

[Bombadil](https://github.com/antithesishq/bombadil) tests the web app with properties instead of scripted journeys:
it clicks, types, scrolls and navigates at random and checks, after every step, that each property in
`specification.ts` still holds. Its own properties ride along: no uncaught exceptions, unhandled promise
rejections, console errors or HTTP errors. A violation comes with the trace that led to it.

Random exploration takes a different path every run, so a failure is rarely about the pull request in front of it.
It never gates one: `.github/workflows/bombadil.yml` runs it nightly for 20 minutes on the fake backend and files one
issue per broken property (label `bombadil`), or comments on the open one, with the run's trace attached. A pull
request that changes this folder or that workflow runs it for five minutes, so a new property is seen working before
it merges. Run it by hand from the Actions tab (`workflow_dispatch`, up to 60 minutes).

Add a property when a bug could have been stated as one ("a reply always finishes", "a click never takes a real page
to Nothing here"). State what a step must not cause, not what a screen must never show: a reload resets the fake
backend, so a screen can be right to show Nothing here. Keep scripted proof of a single journey in the `verify-bots`
skill, which is deterministic and does gate pull requests.

## Running it yourself

Bombadil runs on Linux and macOS. Build and serve the app on the fake backend, then point Bombadil at it:

```sh
cd apps/web
VITE_FAKE=1 bunx vite build --outDir /tmp/bots-fake
bunx vite preview --outDir /tmp/bots-fake --port 4173 --strictPort &
npx @antithesishq/bombadil@0.8.1 browser test --headless --time-limit 5m --exit-on-violation \
  --width 1440 --height 900 --output-path /tmp/bombadil-run http://localhost:4173/ bombadil/specification.ts
npx @antithesishq/bombadil@0.8.1 browser inspect /tmp/bombadil-run
```

On Windows, run the Linux binary in a container that has Chrome, with the app reached as `localhost` inside it: the
app needs a secure context, which `host.docker.internal` is not.

To replay a failure, download the run's `bombadil` artifact and run the same `browser test` command with
`--reproduce <trace>` in place of `--time-limit` and `--exit-on-violation`. A replay only matches on the same build,
browser and fonts as the run (the Linux runner); elsewhere it reports that the runs diverged, and the actions listed in
the artifact's `bombadil.log` are the way to reach the state by hand.
