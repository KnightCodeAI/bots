# Running Bots yourself

One Linux server with Docker runs everything: Postgres, an S3-compatible bucket (SeaweedFS), `migrate`, `api` and
`worker` from one image, and with Docker computers the `supervisor`. Railway is in `railway/README.md`.

## Install

On the server, with Docker installed:

```sh
curl -fsSL https://raw.githubusercontent.com/KnightCodeAI/bots/main/infra/install.sh | sh -s -- \
  --origin https://bots.example.com --owner you@example.com
```

It needs no clone: it fetches the compose files of the newest release into `./knightcode-bots` (or `$BOTS_DIR`),
writes `knightcode-bots/compose/.env` with random secrets, pulls the published images (`ghcr.io/knightcodeai/bots`, for
amd64 and arm64) and starts the stack. Sign-ups are closed: only the owner's address can make an account. Copy
`ENCRYPTION_KEY` from the `.env` somewhere other than this server. To change settings before the first start, add
`--prepare-only`: it writes the `.env` and stops; edit it, then run `knightcode-bots/install.sh`.

Images and their tags:

| Tag | What it runs |
| --- | --- |
| `latest` (the default) | The newest release; `CHANGELOG.md` says what each one changed |
| `v0.1.0` | That release, and nothing newer |
| `edge` | `main`, rebuilt on every merge: newest, least tested |
| `<commit>` | One build of `main` |

To upgrade, run `knightcode-bots/install.sh` again: it keeps the `.env`, fetches the compose files of the release the
image runs, pulls the image and restarts. Read the release's upgrade notes in `CHANGELOG.md` first. To stay on one
release, set `BOTS_IMAGE=ghcr.io/knightcodeai/bots:v0.1.0` in the `.env` (and `BOTS_COMPUTER_IMAGE` likewise with
Docker computers). `curl 127.0.0.1:8080/healthz` names the release that runs.

From a clone, run `infra/install.sh` with the same options; it keeps its files in `infra/compose`, the paths the rest
of this page uses (without a clone, read `knightcode-bots/compose`). `--build` builds the images from the clone instead
of pulling them, as it also does when the pull fails.

Every server setting lives in that `.env`, never in the app. `compose/.env.example` lists them all by area (the
site, database, storage, computers, email, chat apps, connectors, search, notifications, billing), each with a note;
an area that can use more than one service has a `*_PROVIDER` switch. Leave a setting empty and its feature is off.
After changing one, run `install.sh` again. It names any setting in the `.env` that no service receives, such as a
misspelled one.

The owner signs in with no further setup: open the site, enter the owner's address, and press "Get a code". With no
mail service set up, the code goes to the API's log instead of an inbox:

```sh
docker compose -f infra/compose/docker-compose.yml logs api | grep "sign-in code"
```

Once in, add a passkey under Settings, Account to skip the code next time. Other ways in, set in the `.env`:

- GitHub: an OAuth app with the callback `<APP_ORIGIN>/auth/github/callback`, as `GITHUB_CLIENT_ID` and
  `GITHUB_CLIENT_SECRET`. Google likewise (`GOOGLE_*`, callback `/auth/google/callback`). The sign-in page shows only
  the ones that are set.
- Email codes by mail: `CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_EMAIL_API_TOKEN` (an account token scoped to Email
  Sending), with `MAIL_DOMAIN` a domain on that account.

`api` listens on `127.0.0.1:8080`. Put a TLS proxy in front of it; with Caddy, `/etc/caddy/Caddyfile`:

```
bots.example.com {
	reverse_proxy 127.0.0.1:8080
}
```

MCP App panels are served from a second name, `sandbox-bots.example.com` by default (`SANDBOX_ORIGIN`): give it a DNS
record and the same `reverse_proxy` block.

## Computers

E2B by default (`E2B_API_KEY`). To run them on this server instead, install with `--docker-computers`: it pulls the
computer image (`ghcr.io/knightcodeai/bots-computer`, amd64 only), starts the supervisor (the only service with the Docker socket) and runs `computer-firewall.sh` as root.
Each computer is a container on a network of its own; the firewall drops its new connections to private and link-local
addresses, to this host and to mail ports. Run `computer-firewall.sh` again after a reboot, or save its rules with the
distribution's iptables persistence. Docker's default address pools hold about 30 networks; for more computers, widen
`default-address-pools` in `/etc/docker/daemon.json`.

## Backup

Three things, all needed for a restore: the database, the bucket, and `infra/compose/.env` (its `ENCRYPTION_KEY`
wraps every account's key; the database and files are unreadable without it). From the repository root:

```sh
compose="docker compose -f infra/compose/docker-compose.yml --env-file infra/compose/.env"
$compose exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" -d bots -Fc' > bots-$(date +%F).dump
$compose stop storage
docker run --rm -v knightcode-bots_storage-data:/data -v "$PWD":/backup alpine tar czf /backup/storage-$(date +%F).tgz -C /data .
$compose start storage
```

The database dump is consistent while Bots runs. The bucket copy stops `storage` for a moment, so file reads and
computer saves fail meanwhile: run it at a quiet time.

## Restore

On a fresh server with the same `.env`:

```sh
$compose up -d postgres storage
$compose run --rm migrate
$compose exec -T postgres sh -c 'pg_restore -U "$POSTGRES_USER" -d bots --clean --if-exists --no-owner' < bots-<date>.dump
$compose stop storage
docker run --rm -v knightcode-bots_storage-data:/data -v "$PWD":/backup alpine sh -c 'tar xzf /backup/storage-<date>.tgz -C /data'
$compose up -d
```

`migrate` runs first so the runtime login exists for the dump's grants.
