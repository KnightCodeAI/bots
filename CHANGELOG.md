# Changelog

What each release changed, for the people who run it. Releases are tagged `v<version>` on GitHub and published as
`ghcr.io/knightcodeai/bots:v<version>`; `docs/DEPLOYING.md` says how one is made. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- The desktop app can use any HeyGofer server: Account > Change server..., checked before it switches.
- The Windows desktop app updates itself from the latest release (Account > Check for Updates...). macOS and Linux
  updates wait for signed builds.
- `infra/compose/docker-compose.standalone.yml` for server panels (Coolify, Dokploy, Portainer and the like): one
  file, secrets made on first start, any of them overridable from the panel.
- `infra/cloud-init/user-data.yaml` for a new server with no SSH: it installs HeyGofer and Caddy on first boot.
- `infra/kubernetes`, a kustomize example for a cluster.
- Computers on E2B work with your own E2B key, in every setup: the worker builds the release's computer template
  (`heygofer-computer-<version>`) in your E2B team in the background when it is missing, and again for each new
  version. Setting `E2B_TEMPLATE` starts computers from your own template and builds nothing.
- `install.sh` and the panel Compose file make a Web Push key pair, so notifications work with no setup. Push names the
  owner as its contact unless `VAPID_SUBJECT` is set.
- `infra/slack-app.yml`, a Slack app manifest, and setup steps for every chat app, email and the GitHub App in
  `infra/README.md`.

### Changed

- `MAIL_DOMAIN` has no default. Left empty, bots have no email address, where they showed one on `bots.knightcode.dev`
  that never reached your server. Upgrade note: a server that sends mail must set it; it stops at start if mail
  credentials are set without it.

## [0.1.0] - 2026-12-15

The first release.

### Added

- Bots with their own chat, memory, files, skills and a computer with a browser, from a blank start, a template or an
  assistant you import.
- Group chats of 2 to 10 bots with a lead.
- Routines on a schedule, an email, a webhook or an app event, with a standing grant of what each may do on its own.
- Approvals: Never ask, Auto (a reviewer model) or Ask, with Always allow, Always ask and Block lists.
- Connected apps: the makers' MCP servers, a catalog of other apps, and your own MCP servers, OpenAPI and GraphQL APIs.
- Chat apps: Telegram, Slack, Discord, WhatsApp, Microsoft Teams, Google Chat and iMessage, and an email address per bot.
- Pages: documents and live dashboards bots build.
- Nudges: bots prepare work from your apps and message you when something needs you.
- The vault for API keys, logins (with two-step codes) and shell variables, which bots use without seeing them.
- Voice: dictation, calls, and live calls with your own OpenAI key.
- The desktop app: local models, bots on your own computer and screen, and home connection routing. Installers for
  Windows, macOS and Linux are attached to each release, unsigned for now.
- API keys, an MCP server at `/v1/mcp` and an HTTP API for other agents and scripts.
- Self-hosting: one install command, every server setting in one `.env`, Docker or E2B computers, a Railway template.
- The product is HeyGofer, with a new icon, and the code is open source under the GNU AGPL, version 3. The repository
  is `KnightCodeAI/heygofer`; the old address redirects.

### Self-host upgrade notes

- `latest` now follows releases; `edge` follows `main`. An install made before this release that should keep taking
  every merge sets `BOTS_IMAGE=ghcr.io/knightcodeai/bots:edge` in its `.env`.
- The compose project and install folder are now `heygofer`. An install made before this release, in
  `./knightcode-bots`, keeps its database and files by adding `COMPOSE_PROJECT_NAME=knightcode-bots` to its `.env`
  before running `install.sh` again; without it, compose starts new, empty volumes.
- The desktop app is now HeyGofer, with the sign-in link `heygofer://`. An earlier "KnightCode Bots" app is a separate
  install: uninstall it, then sign in again in HeyGofer.
