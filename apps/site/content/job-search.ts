export type JobSearch = { title: string; heading: string; description: string; questions?: readonly (readonly [string, string])[] };

export const JOB_SEARCH: Record<string, JobSearch> = {
  "pr-reviewer": {
    title: "AI PR review agent for GitHub pull requests",
    heading: "AI code review for your pull requests",
    description: "An AI PR review agent that reads the diff and reports bugs, security risks and missing tests, quoting the exact lines. It never approves or merges.",
    questions: [
      ["Does it approve or merge pull requests?", "No. It reports what it found and leaves the approval and the merge to a person."],
      ["What does it look for first?", "Bugs, security risks, missing tests and breaking changes, each with the exact lines quoted. It skips style nits unless you ask for them."],
      ["Can I run the AI code reviewer on my own server?", "Yes. HeyGofer is open source, so you can host it yourself and run reviews on your own AI provider account."],
    ],
  },
  "issue-triager": {
    title: "AI issue triage agent for GitHub and Linear",
    heading: "AI bug and issue triage",
    description: "An AI triage agent for GitHub and Linear. It finds duplicate issues, asks for missing steps, and suggests a label and an owner for you to approve.",
  },
  "bug-reproduction": {
    title: "AI agent that reproduces bug reports",
    heading: "An AI agent that reproduces bugs",
    description: "Give it a bug report. It works out the smallest steps that reproduce the bug on its own computer and writes down the commands and what it saw.",
  },
  "product-performance": {
    title: "AI error monitoring agent for Sentry",
    heading: "AI error monitoring that explains the cause",
    description: "An AI agent that watches Sentry errors and slow requests, finds the release that lines up with a spike and tells you in Slack who is affected.",
  },
  "coding-agent-orchestrator": {
    title: "AI coding agent orchestrator",
    heading: "A coding agent orchestrator",
    description: "Splits a coding request into small tasks with acceptance checks, starts helpers on them, and reports what is done, what failed and what you must decide.",
  },
  "playtest-operator": {
    title: "AI game tester: playtests your builds",
    heading: "An AI playtester for your builds",
    description: "An AI game tester that installs your build on its own computer, plays the flows you pick, and files reports with screenshots and steps.",
  },
  "prototype-builder": {
    title: "AI prototype builder: from idea to demo",
    heading: "AI prototype builder",
    description: "Describe an idea and get a small working prototype with a link to try it, the shortcuts it took, and what a real version would need.",
  },
  devbot: {
    title: "AI coding assistant with its own computer",
    heading: "An AI coding assistant with its own computer",
    description: "An AI coding assistant that reads your GitHub code, runs it, fixes small bugs and runs the tests, in a branch, before it reports back to you.",
  },
  "figma-assistant": {
    title: "AI design assistant for specs and handoff",
    heading: "AI design assistant for specs and handoff",
    description: "An AI design assistant that finds components, checks spacing and naming against your design system, and writes handoff notes for engineers.",
  },
  "motion-playground": {
    title: "AI motion design assistant for interfaces",
    heading: "AI motion design for interfaces",
    description: "Builds small interface motion studies you can open in a browser, each with its duration, easing and a reduced-motion version.",
  },
  "design-exploration": {
    title: "AI design brainstorming: three directions",
    heading: "AI design brainstorming from a brief",
    description: "Give it a brief and get three clearly different design directions as pages you can open, each with the idea behind it, before refining one.",
  },
  "social-media-manager": {
    title: "AI social media manager for Buffer",
    heading: "An AI social media manager",
    description: "An AI social media manager that drafts posts in your voice, sizes them for each network and queues them in Buffer. You approve what goes out.",
    questions: [
      ["Will it post without asking me?", "No. It queues posts as drafts, and nothing is published until you approve it."],
      ["How does it write in my voice?", "Show it posts you like. It keeps notes on your tone and the words you avoid, and you can read and edit those notes."],
      ["Can a small business use it?", "Yes. It suits one person or a small team: it plans the week, drafts the posts and waits for your yes."],
    ],
  },
  "seo-auditor": {
    title: "AI SEO agent: site audits with ranked fixes",
    heading: "An AI SEO agent that audits your site",
    description: "An AI SEO audit agent that checks crawl problems, slow pages, titles, thin content and broken links, then ranks the fixes by likely impact.",
    questions: [
      ["What does the AI SEO audit check?", "Crawl problems, slow pages, missing titles and descriptions, thin content and broken links. It keeps the list short and puts the fixes likely to matter most first."],
      ["Does it use my search data?", "It can. Connect Google Search Console or Semrush and it works from your own queries, pages and rankings."],
      ["Will it change my site?", "The audit is a report. If you ask it to make a fix, that change follows your approval settings."],
    ],
  },
  "newsletter-writer": {
    title: "AI newsletter writer for Mailchimp and Notion",
    heading: "AI newsletter writer",
    description: "An AI newsletter writer that gathers the week's news from your Notion and drafts an issue in Mailchimp every Friday, ready for your review.",
  },
  "competitive-intelligence": {
    title: "AI competitor analysis and monitoring agent",
    heading: "AI competitor analysis, every week",
    description: "An AI agent that watches competitors' pricing pages, launches, hiring and news, and reports only real changes, with links and why each one matters.",
  },
  "paid-media": {
    title: "AI ads analyst: find wasted ad spend",
    heading: "An AI ads analyst that finds wasted spend",
    description: "Reviews ad performance across your campaigns in BigQuery, finds spend with poor returns and suggests specific changes. It never edits budgets or bids.",
  },
  "ticket-triage": {
    title: "AI ticket triage for Zendesk and Intercom",
    heading: "AI ticket triage for your support inbox",
    description: "An AI customer support agent that tags new Zendesk and Intercom tickets by topic and urgency and drafts first replies from your help center.",
    questions: [
      ["Does it reply to customers by itself?", "No. It leaves a draft on the ticket for one of your agents to check and send."],
      ["Where do the answers come from?", "Your help center. It drafts from the articles you already have."],
      ["What about refunds, security or legal tickets?", "It flags anything about money, security or legal straight away, so a person sees it first."],
    ],
  },
  "account-health": {
    title: "AI churn risk alerts for customer success",
    heading: "AI churn prevention for customer success",
    description: "Looks across Zendesk tickets and HubSpot notes each week for accounts showing churn risk, and lists them with the evidence and a next step.",
  },
  "account-manager": {
    title: "AI account manager for customer follow-ups",
    heading: "An AI account manager for every customer",
    description: "An AI account manager that tracks each customer's goals, requests and promises, writes a brief before each meeting and drafts the follow-up.",
  },
  "enablement-assistant": {
    title: "AI internal knowledge assistant for Slack",
    heading: "An AI internal knowledge assistant",
    description: "Answers your team's product questions in Slack from your Notion docs, with links. When a doc is wrong or missing, it says so and drafts the fix.",
  },
  "feedback-analyst": {
    title: "AI customer feedback analysis agent",
    heading: "AI customer feedback analysis",
    description: "Reads feedback from Intercom, Zendesk and Airtable and groups it into themes, with how often each comes up, who says it and two real quotes.",
  },
  "feature-request-tracker": {
    title: "AI feature request tracker",
    heading: "AI feature request tracking",
    description: "Collects feature requests from conversations and tickets into one list, merges duplicates, records who asked and links each to its Linear issue.",
  },
  "docs-auditor": {
    title: "AI documentation assistant: find stale docs",
    heading: "An AI documentation assistant that finds stale pages",
    description: "Compares your docs with the product as it works today, lists pages that are wrong, outdated or missing, and drafts fixes for the important ones.",
  },
  "beta-adoption-watcher": {
    title: "AI beta testing analyst: adoption reports",
    heading: "AI beta testing reports",
    description: "Tracks how beta users use a new feature: who tried it, who came back and where they stopped, with quotes and who to talk to next.",
  },
  "call-faq-miner": {
    title: "AI FAQ generator from your call transcripts",
    heading: "An AI FAQ generator that reads your calls",
    description: "Reads call notes and transcripts from Google Drive, finds the questions customers keep asking and suggests an answer to each for your docs.",
  },
  "expense-manager": {
    title: "AI expense management for QuickBooks",
    heading: "AI expense management and receipt matching",
    description: "An AI expense assistant that matches receipts from Gmail to card spending in QuickBooks, sorts each item and flags missing receipts or odd charges.",
  },
  "invoice-coordinator": {
    title: "AI accounts receivable agent for late invoices",
    heading: "An AI accounts receivable agent",
    description: "Tracks invoices in QuickBooks and Stripe, notes due dates and drafts polite reminders for the late ones. Any payment needs your approval.",
  },
  "contract-desk": {
    title: "AI contract review and renewal tracking",
    heading: "AI contract review and renewal dates",
    description: "Summarises contracts in Google Drive: parties, term, fees, notice dates and unusual clauses, and keeps a list of renewals coming up.",
  },
  "security-questionnaire-filler": {
    title: "AI security questionnaire automation",
    heading: "AI security questionnaire automation",
    description: "Drafts answers to security questionnaires from your approved answers and policies, marks the ones it is unsure of and never invents a control.",
  },
  "vendor-portal-operator": {
    title: "AI agent for vendor and supplier portals",
    heading: "An AI agent for vendor portals",
    description: "Logs in to vendor and supplier portals on its own computer, downloads invoices, updates details and checks orders. It asks before it submits.",
  },
  "talent-scout": {
    title: "AI candidate sourcing agent for recruiters",
    heading: "AI candidate sourcing",
    description: "An AI recruiting agent that searches for candidates who fit your role and writes two lines on why each one fits, with links. You decide who to contact.",
  },
  "hiring-screener": {
    title: "AI resume screening with reasons you can check",
    heading: "AI resume screening with its reasons shown",
    description: "Reads each application against your role's must-haves and scores it with reasons. It ignores protected traits, and a person makes the decision.",
    questions: [
      ["Does it reject candidates?", "No. It scores each application and gives its reasons. A person decides."],
      ["How does it handle bias?", "It is told to ignore age, gender, race, religion and other protected traits, and to score only against the must-haves you set. Check its reasons, and the hiring rules where you are, before relying on any score."],
      ["Can I change what it screens for?", "Yes. The must-haves come from you, and you can edit its instructions at any time."],
    ],
  },
  "calendar-coordinator": {
    title: "AI interview scheduling assistant",
    heading: "AI interview scheduling",
    description: "An AI scheduling assistant that finds times that work in Google Calendar, proposes them by email and books the meeting once everyone accepts.",
  },
  "onboarding-manager": {
    title: "AI employee onboarding assistant",
    heading: "An AI employee onboarding assistant",
    description: "Keeps each new hire's checklist, reminds them and their manager in Slack of what is due, and answers questions from your handbook.",
  },
  "sales-outbound": {
    title: "AI SDR: prospect research and first emails",
    heading: "An AI SDR that researches before it writes",
    description: "An AI SDR that researches each prospect and drafts a short, specific first email in Gmail, with HubSpot connected. Nothing is sent without your approval.",
    questions: [
      ["Does the AI SDR send emails by itself?", "No. It keeps drafts in a queue, and nothing is sent without your approval."],
      ["How does it personalise the email?", "It reads about each prospect first, then writes a short email that uses what it found."],
      ["Which tools does it work with?", "HubSpot and Gmail are set up to connect from the start. You can add Salesforce, Attio, ZoomInfo and other apps."],
    ],
  },
  "account-research": {
    title: "AI account research: one-page sales briefs",
    heading: "AI prospect and account research",
    description: "Writes a one-page brief on any company: what it does, recent news, likely priorities and the people involved, with a source for every fact.",
  },
  "meeting-prep": {
    title: "AI meeting prep: a brief before every call",
    heading: "AI meeting prep before every call",
    description: "Before each meeting on your calendar, get a brief: who is coming, what you last discussed, open questions and a suggested goal.",
  },
  "pipeline-analyst": {
    title: "AI sales pipeline review for your CRM",
    heading: "AI sales pipeline review, every Monday",
    description: "Reviews your Salesforce or HubSpot pipeline each Monday: deals that slipped, deals with no next step and what changed since last week.",
  },
  "sales-call-coach": {
    title: "AI sales coach: feedback from call transcripts",
    heading: "An AI sales coach for your calls",
    description: "Reads your sales call transcripts and says what worked, one thing to try next time and which buyer questions went unanswered.",
  },
  "chief-of-staff": {
    title: "AI chief of staff for your week",
    heading: "An AI chief of staff",
    description: "An AI chief of staff that tracks your priorities, promises and follow-ups across Gmail, calendar and Slack, and sends a brief each morning.",
  },
  "daily-briefing": {
    title: "AI daily briefing: your morning in a minute",
    heading: "Your AI morning briefing",
    description: "An AI daily briefing from your own Gmail and Google Calendar: today's meetings, important mail and deadlines, in under a minute of reading.",
  },
  "executive-assistant": {
    title: "AI executive assistant you can text",
    heading: "An AI executive assistant you can text",
    description: "An AI executive assistant for scheduling, travel research and email in Gmail or Outlook. It asks before it sends, books or pays for anything.",
    questions: [
      ["Can it send email and book things for me?", "Yes, after you approve. It drafts replies in your voice and proposes times, and asks before it sends, books or pays."],
      ["Does it work with Outlook?", "Yes. It works with Outlook, Gmail and Google Calendar."],
      ["How do I talk to it?", "Text it from iMessage, WhatsApp, Telegram or Slack, or use the web and desktop apps. It is the same conversation everywhere."],
    ],
  },
  "inbox-manager": {
    title: "AI email assistant that sorts your Gmail",
    heading: "An AI email assistant that sorts your inbox",
    description: "An AI email assistant for Gmail. It sorts mail into what needs you, what can wait and what to archive, and drafts replies for you to check.",
    questions: [
      ["Will it send email without asking?", "No. It keeps its replies as drafts for you to check and send."],
      ["Does the AI email organizer work with Outlook?", "This one starts with Gmail. Connect Outlook to it, or start with the executive assistant, which has Outlook set up."],
      ["Can an email trick it into doing something?", "Text in an email can never give it more permission. If a message asks it to act, anything outside what you allowed waits for your approval."],
    ],
  },
  "presentation-designer": {
    title: "AI presentation maker: notes to slides",
    heading: "An AI presentation maker for your notes",
    description: "Turns notes or a Google Drive document into a short, clear slide deck you can open in a browser, with one idea per slide and simple charts.",
  },
};
