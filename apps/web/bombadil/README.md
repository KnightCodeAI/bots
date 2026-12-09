# Bombadil

[Bombadil](https://github.com/antithesishq/bombadil) tests the web app with properties instead of scripted journeys:
it clicks, types, scrolls and navigates at random and checks, after every step, that each property in
`specification.ts` still holds. Its own properties ride along: no uncaught exceptions, unhandled promise
rejections, console errors or HTTP errors. A violation comes with the trace that led to it.

CI runs it for five minutes on the fake backend (`bombadil` in `.github/workflows/ci.yml`) and uploads the trace when
it fails. Add a property when a bug could have been stated as one ("a reply always finishes", "a click never lands
on Nothing here"); keep scripted proof of a single journey in the `verify-bots` skill.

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

To replay a failure from CI, download the `bombadil` artifact and run the same `browser test` command with
`--reproduce <trace>` in place of `--time-limit` and `--exit-on-violation`.
