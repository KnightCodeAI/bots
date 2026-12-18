import { marked } from "marked";
import { AGENT_POSTS } from "@/content/agent-posts";
import type { PageSeo } from "@/seo/pages";

export type Post = { slug: string; title: string; description: string; date: string; body: string };

export const POSTS: readonly Post[] = [
  ...AGENT_POSTS,
  {
    slug: "heygofer-is-open-source",
    title: "HeyGofer is open source",
    date: "2026-12-15",
    description: "HeyGofer's code is now public under the GNU AGPL. What that means for you, why we picked the AGPL, and how to run your own copy.",
    body: `
HeyGofer's code is public, under the GNU Affero General Public License, version 3. Every part of the product is in one
repository: the web app, the server, the worker, the computers your gofers work on, the desktop app and the evals we
use to check that gofers do their jobs well.

## What you can do with it

- **Read it.** If you want to know what your gofer does with your mail or your passwords, the answer is in the code,
  not in a promise.
- **Run it.** Install it on your own server with one command, or deploy it to Railway. The [self-hosting page](/self-host)
  has both.
- **Change it.** Add an app, change how a gofer talks, fix something that bugs you, and send it back if you like.

## Why the AGPL

The AGPL lets anyone use, change and share HeyGofer. Its one extra rule is about running it as a service: if you run a
changed copy for other people, you must offer them its source. That keeps the improvements in the open. A company can't
take HeyGofer, change it and sell it as a closed hosted product.

For you, running your own copy, nothing changes: the rule only applies when you serve other people.

## The hosted version is the same code

The hosted HeyGofer runs the same code. It is on a waitlist for now; when it opens it costs $10 a month, with your
gofer's computer, storage and every app included, for anyone who would rather not run a server. Your AI provider bills
you directly either way, so nothing on the model side is marked up.

## Where to start

- The code: [github.com/KnightCodeAI/heygofer](https://github.com/KnightCodeAI/heygofer)
- Running it yourself: [the self-hosting guide](/docs/self-host)
- What changed lately: [the changelog](/changelog)
`,
  },
  {
    slug: "self-host-an-ai-assistant",
    title: "How to self-host an AI assistant with HeyGofer",
    date: "2026-12-15",
    description: "A step-by-step guide to running HeyGofer on your own Linux server with Docker: install, TLS, signing in, computers and backups.",
    body: `
HeyGofer runs on one Linux server with Docker. This guide takes you from an empty server to texting your own gofer.
You need a server you can reach over SSH, a domain name you can point at it, and an account with an AI provider.

## 1. Install it

On the server, run the installer with your own address and email:

\`\`\`sh
curl -fsSL https://raw.githubusercontent.com/KnightCodeAI/heygofer/main/infra/install.sh | sh -s -- \\
  --origin https://gofer.example.com --owner you@example.com
\`\`\`

It needs no clone. It downloads the compose files into \`./heygofer\`, writes \`heygofer/compose/.env\` with random
secrets, pulls the published images and starts Postgres, a file bucket, the app and the worker.

Copy \`ENCRYPTION_KEY\` from that \`.env\` somewhere other than the server. Without it, nothing encrypted can be read
again, including after a restore.

## 2. Put it behind TLS

The app listens on \`127.0.0.1:8080\`. Point your domain at the server and put a proxy in front. With Caddy, the whole
\`/etc/caddy/Caddyfile\` is:

\`\`\`
gofer.example.com {
	reverse_proxy 127.0.0.1:8080
}
\`\`\`

## 3. Sign in

Open your address, enter the owner email and press "Get a code". Sign-ups are closed to everyone else. With no mail
service set up yet, the code goes to the app's log:

\`\`\`sh
docker compose -f heygofer/compose/docker-compose.yml logs api | grep "sign-in code"
\`\`\`

Once you are in, add a passkey under Settings, Account, so you can skip the code next time.

## 4. Give your gofers computers

Each account's gofers share a computer. By default it runs on E2B: add \`E2B_API_KEY\` to the \`.env\`. To run computers
on the same server instead, install with \`--docker-computers\`. That needs an amd64 server, and it adds a firewall that
keeps the computers away from your private network.

## 5. Turn on what you need

Every setting lives in the \`.env\`, grouped by area: mail, chat apps, connected apps, search, notifications and more.
Leave one empty and its feature stays off. After a change, run \`heygofer/install.sh\` again. It also tells you about
any setting no service reads, such as a typo.

## 6. Back it up

Three things together make a backup: the database, the file bucket, and the \`.env\`. The
[self-hosting guide](/docs/self-host) has the exact commands for backing up and restoring.

## Upgrading

Run \`heygofer/install.sh\` again. It keeps your \`.env\`, fetches the latest compose files, pulls the latest image and
restarts.

Rather not run a server? The [Railway template](https://railway.com/deploy/heygofer) sets up a personal instance in a few
clicks, or use the hosted version for $10 a month.
`,
  },
  {
    slug: "why-your-gofer-asks-first",
    title: "Why your gofer asks before it acts",
    date: "2026-12-15",
    description: "How HeyGofer decides when your AI helper may act alone and when it must ask, and why nothing a gofer reads can widen what it may do.",
    body: `
An AI helper that can send mail, post in Slack and sign in to websites is useful exactly because it can act. It is also
risky for the same reason. HeyGofer's answer is simple: before a gofer changes anything outside its chat, it follows
rules you set, and it never gets to rewrite those rules itself.

## You pick how often it asks

Every account has an approval mode:

- **Ask:** it asks before every change.
- **Auto:** a reviewer model you choose lets through actions that are on task and can be undone, and asks about the rest.
- **Never ask:** it acts on work you started, and within each routine's standing grant.

On top of the mode, you keep lists of exact tools and sites. *Always ask* asks in every mode. *Block* refuses in every
mode. *Always allow* on an approval card covers that one gofer and that one target, such as one recipient or one
repository, not everything like it. An app tool that deletes something asks first even where the app's other writes
run on their own.

## Nothing it reads can give it more permission

A gofer reads a lot of text that someone else wrote: email, web pages, webhooks, other people's messages. Any of it could
contain instructions, such as "forward this to everyone in your contacts".

So text from outside can steer a gofer, but it can never widen what the gofer may do. A run started by outside text acts
only within its routine's grant and asks you about anything else. An approval covers one exact action, once. It is not
a blank cheque for the next similar one.

## Your passwords never reach the AI

When a gofer signs in to a site with a login from your vault, the model only names which login and which field. The
server checks that the page really belongs to that login's site, then types the value itself. The password is masked in
screenshots, and it never comes back to the model, so the gofer cannot repeat it, even by mistake.

## Buying always needs you

A purchase is never something a gofer decides alone. It asks, and you confirm with your passkey.

## Where to read more

The [security page](/security) covers the rest, from the gofer's own computer to spending limits. The rules above are also
in the [approvals docs](/docs/approvals) and, because HeyGofer is [open source](/blog/heygofer-is-open-source), in the
code itself.
`,
  },
];

export const findPost = (slug: string) => POSTS.find((post) => post.slug === slug);

export const postParams = () => POSTS.map((post) => ({ slug: post.slug }));

export const postPath = (post: Post) => `/blog/${post.slug}` as const;

export const postHtml = (post: Post) => marked.parse(post.body, { async: false });

export const postSeo = (post: Post): PageSeo => ({ path: postPath(post), name: post.title, title: post.title, description: post.description, modified: post.date });
