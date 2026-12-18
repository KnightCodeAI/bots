import type { ChatLogo } from "@/components/brand/chat-app-logos";
import { APP_COUNT } from "@/content/apps";
import { JOBS } from "@/content/jobs";
import { PLAN } from "@/content/pricing";
import type { PageSeo } from "@/seo/pages";

type Card = { title: string; body: string };

export type Assistant = {
  id: string;
  label: string;
  logo?: ChatLogo;
  title: string;
  description: string;
  heading: string;
  lede: string;
  asks: readonly [string, string, string];
  points: readonly [Card, Card, Card];
  stepsTitle: string;
  steps: readonly [Card, Card, Card];
  questions: readonly (readonly [string, string])[];
  jobs: readonly string[];
};

const COST = [
  "What does it cost?",
  `HeyGofer is open source, so running it on your own server is free. The hosted plan is $${PLAN.price} a month and is on a waitlist for now. Either way it runs on your own AI provider account, and that provider bills you for model use.`,
] as const;

export const ASSISTANTS: readonly Assistant[] = [
  {
    id: "imessage",
    label: "iMessage",
    logo: "imessage",
    title: "AI assistant for iMessage you can text",
    description:
      "Text your AI assistant on iMessage, no Mac needed. It has its own computer, signs in to websites, runs the errand and asks before it books or pays.",
    heading: "An AI assistant you can text on iMessage",
    lede: "Text it the errand in an ordinary iMessage thread. It does the work on its own computer and texts you when it's done or needs you.",
    asks: ["Find a quiet table for four on Friday", "Did the landlord ever write back?", "What's on tomorrow, and what should I read first?"],
    points: [
      { title: "It runs the errand", body: "Your gofer has a computer with a browser. It signs in to the site, does the job there and texts you the result." },
      { title: "You approve with a yes", body: "When it needs your OK, it asks in the thread. Reply yes or no. Each approval covers that one action, once." },
      { title: "One memory everywhere", body: "The iMessage thread is the same conversation you see in the web and desktop apps, with the same notes about you." },
    ],
    stepsTitle: "How to set up AI in iMessage",
    steps: [
      { title: "Get a number", body: "Make a free project with Photon, the service that carries the messages, and add your phone number under iMessage." },
      { title: "Connect it", body: "Put the project's ID and API key in HeyGofer, under Settings, Chat apps." },
      { title: "Text the code", body: "Pick a gofer, then text the code HeyGofer shows you to your Photon number. From then on, just text it." },
    ],
    questions: [
      ["Do I need a Mac?", "No. Photon gives you a number to text. If you would rather use a Mac of your own, HeyGofer also connects to a BlueBubbles server running on it."],
      [
        "Can it read my other messages?",
        "With Photon, it only gets what you text to its number. A BlueBubbles server passes on messages for the Apple ID it is signed in with, so give that server an Apple ID of its own.",
      ],
      ["Can I send photos and voice messages?", "Through BlueBubbles on your own Mac, yes. The Photon line carries text only for now, so send files from the web or desktop app."],
      ["Is it made by Apple?", "No. HeyGofer is an independent, open source product. It is separate from Siri and Apple Intelligence."],
      COST,
    ],
    jobs: ["executive-assistant", "daily-briefing", "inbox-manager"],
  },
  {
    id: "whatsapp",
    label: "WhatsApp",
    logo: "whatsapp",
    title: "WhatsApp AI assistant that runs errands",
    description:
      "A WhatsApp AI assistant with its own computer. Send a message or a voice note and it uses your apps, fills in forms and asks before it books or pays.",
    heading: "A WhatsApp AI assistant that does the work",
    lede: "Send it a message or a voice note. It works on its own computer, with the apps you connect, and answers in the same chat.",
    asks: ["Move my dentist visit to next week", "Which invoices are late? Draft a nudge for each", "Fill in this form with my details"],
    points: [
      { title: "Voice notes and files", body: "Talk to it while you walk. It turns voice notes into text, and takes photos and documents you send in the chat." },
      { title: "Tap to answer", body: "When it needs a choice from you, it sends buttons. Tap one, or write your answer." },
      { title: "It uses your apps", body: `Connect Gmail, Google Calendar, QuickBooks and ${APP_COUNT} more, and choose what it may read or change in each.` },
    ],
    stepsTitle: "How to add an AI assistant to WhatsApp",
    steps: [
      { title: "Pick a gofer", body: "In HeyGofer, open Settings, Chat apps, and choose which gofer should answer on WhatsApp." },
      { title: "Send the code", body: "Send the code you see to the HeyGofer number on WhatsApp. That links your chat." },
      { title: "Ask for something", body: "Write to it as you would to a person. It tells you when the errand is done." },
    ],
    questions: [
      ["Can it read my other WhatsApp chats?", "No. It is a separate number, and it only sees what you send to that number."],
      [
        "Can it message me first?",
        "Only within 24 hours of your last message there. That is WhatsApp's own rule for bots. Anything later waits for you in the web and desktop apps.",
      ],
      ["How is it different from Meta AI?", "It has its own computer and your connected apps, so it can sign in to a site, fill in the form and send the email you approved. You also choose the AI model it runs on."],
      [
        "Can I host it myself?",
        "Yes. You need a Meta app with the WhatsApp Cloud API and a phone number for it. Telegram and Slack are the chat apps we have tested end to end on a self-hosted server, so start there if you want the well-worn path.",
      ],
      COST,
    ],
    jobs: ["executive-assistant", "invoice-coordinator", "daily-briefing"],
  },
  {
    id: "telegram",
    label: "Telegram",
    logo: "telegram",
    title: "Telegram AI assistant bot, open source",
    description:
      "An open source Telegram AI assistant with its own computer. Text it, send voice notes or add it to a group, and it browses, uses your apps and reports back.",
    heading: "A Telegram AI bot with its own computer",
    lede: "Message it like any Telegram bot. Behind the chat it has a browser, your connected apps and a memory, so it can finish the job.",
    asks: ["Watch this page and tell me when the price drops", "Summarise what I missed in my inbox", "Every weekday at 8, send me my day"],
    points: [
      { title: "Voice notes and photos", body: "Send a voice note, a photo or a document. It can answer with pictures and voice notes of its own." },
      { title: "Works in groups", body: "Add the bot to a group and mention it. What other people write there can never widen what it is allowed to do." },
      { title: "Commands that answer at once", body: "/status shows what it is doing, and /stop, /pause, /resume, /usage and /memory do what they say." },
    ],
    stepsTitle: "How to start a Telegram AI assistant",
    steps: [
      { title: "Pick a gofer", body: "Open Settings, Chat apps in HeyGofer and choose which gofer answers on Telegram." },
      { title: "Send the code", body: "Get a code and send it to the HeyGofer bot on Telegram within ten minutes." },
      { title: "Start texting", body: "The chat is linked. The same conversation shows up in the web and desktop apps." },
    ],
    questions: [
      [
        "Can I run the Telegram bot on my own server?",
        "Yes. Make a bot with BotFather, put its token in your HeyGofer settings file and point the bot at your server. Telegram is one of the two chat apps we test end to end on self-hosted servers.",
      ],
      ["Which AI models can it use?", "The ones on your own AI provider account. You connect the provider, then pick a model for each gofer."],
      ["Does it remember earlier chats?", "Yes. It keeps notes on what you tell it, and you can read and delete them."],
      ["Will it act without asking?", "You choose: ask before every change, ask only about risky or off-task ones, or let it act alone on errands you started."],
      COST,
    ],
    jobs: ["chief-of-staff", "competitive-intelligence", "daily-briefing"],
  },
  {
    id: "form-filling",
    label: "Filling in forms",
    title: "AI that fills out online forms for you",
    description:
      "An AI that can fill out forms on websites for you. It signs in, uses your saved details and can show you the answers before anything is submitted.",
    heading: "AI that fills out online forms for you",
    lede: "Send the link and say what it's for. Your gofer opens the form on its own computer, fills in what it knows and asks you for the rest.",
    asks: ["Fill in this school trip form for Maya", "Register our van for the parking permit", "Update our address on every supplier portal"],
    points: [
      { title: "It gets past the sign-in", body: "Save the site's login in your vault and it is filled in for the AI, two-step code included. The model never sees the password." },
      { title: "It asks when it's unsure", body: "If the form wants something it doesn't know, it asks you in the chat and carries on when you answer." },
      { title: "You can check before it submits", body: "In Ask mode it stops before it sends anything. On a checkout page, the order waits for your yes in every mode." },
    ],
    stepsTitle: "How it fills in a form",
    steps: [
      { title: "Send the link", body: "Text it the form and what you want. Attach any document with the details in it." },
      { title: "Watch, if you like", body: "Its screen is live in the app. You can take control at any point and hand it back." },
      { title: "Say yes", body: "Check the answers and approve. It submits the form and saves the confirmation if you ask for it." },
    ],
    questions: [
      ["Is it a browser extension?", "No. It works in a browser on its own computer in the cloud, so your own screen stays free and nothing needs installing."],
      [
        "What if the site asks whether I'm human?",
        "Some sites block automated browsers or ask for an identity check. When that happens it tells you, and you can take control of its screen, do that step yourself and hand it back.",
      ],
      ["Where does it get my details?", "From what you tell it, the files you send and its notes about you. You can read and delete those notes."],
      ["Can it fill in the same form every week?", "Yes. Show it once or describe the steps, then put it on a routine with a limit on what it may submit by itself."],
      COST,
    ],
    jobs: ["vendor-portal-operator", "security-questionnaire-filler", "expense-manager"],
  },
  {
    id: "booking",
    label: "Booking appointments",
    title: "AI that can book appointments for you",
    description:
      "An AI that books appointments, tables and travel for you online. It checks your calendar, finds a slot and asks before it confirms or pays.",
    heading: "AI that books appointments for you",
    lede: "Dentist, haircut, dinner for six. Say what and roughly when. It checks your calendar, finds a slot on the booking site and asks before it confirms.",
    asks: ["Book a haircut on Saturday morning", "Find a table for six near the office, Thursday", "Is there an earlier slot at the dentist?"],
    points: [
      { title: "It knows when you're free", body: "Connect Google Calendar or Outlook and it only offers times that work, then adds the booking." },
      { title: "It remembers what you like", body: "Aisle seats, quiet tables, the barber you always ask for. It keeps notes, and you can read them." },
      { title: "It keeps looking", body: "Nothing free? Put it on a routine. It checks again each morning and tells you when a slot opens." },
    ],
    stepsTitle: "How booking works",
    steps: [
      { title: "Say what you need", body: "Text it the appointment, the days that suit you and anything that matters, such as price or place." },
      { title: "Pick a slot", body: "It comes back with times that fit your calendar. Choose one." },
      { title: "It confirms", body: "It books on the site and puts the time in your calendar. If there is a payment, it waits for you to confirm it." },
    ],
    questions: [
      ["Can it phone a place for me?", "No. It books on websites and can write emails. If a place only takes bookings by phone, it finds the number and you make the call."],
      ["Will it spend money without asking?", "No. On any checkout page, the step that places the order waits until you confirm that purchase, whatever approval mode you use."],
      ["Can it reschedule or cancel?", "Yes, where the site lets you do it online. Ask it to move the appointment and it will offer new times first."],
      ["Is this for taking bookings from my customers?", "No. It books on your behalf. If you need an agent that answers your business phone and fills your diary, that is a different kind of product."],
      COST,
    ],
    jobs: ["executive-assistant", "calendar-coordinator", "chief-of-staff"],
  },
  {
    id: "computer-use",
    label: "Computer use",
    title: "AI agent with its own computer",
    description:
      "An open source computer use agent with a cloud computer of its own: a browser, files and a terminal. Watch it work live, or take control yourself.",
    heading: "An AI agent with its own computer",
    lede: "A computer use agent that can browse, sign in, run code and keep files. It works in the cloud, so it carries on when your laptop is shut.",
    asks: ["Download last month's invoices from each supplier", "Install this build and tell me what breaks", "Compare these five plans and make me a table"],
    points: [
      { title: "A real desktop", body: "It has a browser, a terminal and a place for files. Its tabs and sign-ins are still there when it wakes up." },
      { title: "You can see the screen", body: "Watch it work in the app. Take control to do a step yourself, or record a task once so it can learn it." },
      { title: "It can use yours too", body: "With the desktop app, you can let it run commands and click on your own Windows, Mac or Linux computer. It asks first, every session." },
    ],
    stepsTitle: "How it gets to work",
    steps: [
      { title: "Connect your AI", body: "It runs on your own AI provider account. You can choose a separate model just for using the screen." },
      { title: "Give it a job", body: "Text it from a chat app or the web. The computer wakes up when it is needed and sleeps when the work is done." },
      { title: "Set the limits", body: "Choose what it may do alone, what it must ask about, and which sites and tools are off limits." },
    ],
    questions: [
      ["How is this different from an AI browser agent?", "A browser agent works inside a browser. This one has the whole computer, so it can also run programs, write code and keep files between jobs."],
      ["Is the computer private to me?", "Yes. Each account has its own computer. Your gofers share it, and each one has its own user and browser profile on it."],
      ["Can a web page trick it?", "Text on a web page can never widen what it may do. If a page tells it to act, anything you haven't allowed waits for your approval."],
      ["Can I run the computer use agent myself?", "Yes. Self-hosted, its computers run as Docker containers on your server, or on E2B with an API key."],
      COST,
    ],
    jobs: ["devbot", "playtest-operator", "vendor-portal-operator"],
  },
  {
    id: "personal-use",
    label: "Personal use",
    title: "AI agents for personal use, with examples",
    description:
      "What AI agents can do in daily life: bookings, forms, bills, email and travel. Examples to copy, and an open source personal agent you can text.",
    heading: "AI agents for personal use",
    lede: "Most AI agents are sold to companies. This one is for the dentist, the school forms, the parcel that never came and the inbox you avoid.",
    asks: ["Return these shoes and print the label", "Which subscriptions did I forget about?", "Plan Saturday with the kids, under $50"],
    points: [
      { title: "Home admin", body: "It renews, returns, books and fills in forms on the websites you already use, signed in as you." },
      { title: "Your inbox and calendar", body: "It sorts your mail, drafts replies, spots clashes and tells you each morning what the day looks like." },
      { title: "Things worth watching", body: "Prices, appointment slots, delivery dates. It checks on a schedule and only messages you when something changes." },
    ],
    stepsTitle: "How to start with a personal AI agent",
    steps: [
      { title: "Give it one job", body: "Pick something you put off every month. One errand is enough to learn how it works." },
      { title: "Keep it asking", body: "Stay in Ask mode at first, so you see each step that changes something before it happens." },
      { title: "Let it take more", body: "When it gets a job right, put it on a routine with limits, such as one site or a few emails a day." },
    ],
    questions: [
      ["What can a personal AI agent do that a chatbot can't?", "It acts. A chatbot tells you how to return the shoes. An agent opens the shop's site, fills in the return and sends you the label."],
      ["Is it safe to give an AI agent my accounts?", "Start small. Passwords stay in a vault the model can't read, and you can keep every change behind your approval. Leave out any account you couldn't afford a mistake in."],
      ["Do I need to be technical?", "To text it, no. To run it on your own server, you should be comfortable with a Linux command line. The hosted version, with nothing to run, is on a waitlist."],
      ["Can my family share one?", "An account is for one person today. Family members would each have their own."],
      COST,
    ],
    jobs: ["inbox-manager", "executive-assistant", "daily-briefing"],
  },
  {
    id: "small-business",
    label: "Small business",
    title: "AI agents for small business owners",
    description:
      "AI agents for small business: chase invoices, answer tickets, post on social media and prepare meetings. Open source, with approval before anything is sent.",
    heading: "AI agents for small business owners",
    lede: "You do the books, the sales and the support. Start with the job that eats your evenings, and keep the final say on anything that goes out.",
    asks: ["Remind everyone who is over 30 days late", "Draft replies to today's support emails", "Post this week's offer, after I check it"],
    points: [
      { title: "Money in", body: "It tracks invoices in QuickBooks and Stripe, drafts polite reminders and matches receipts. Payments always wait for you." },
      { title: "Customers answered", body: "It sorts tickets and email and drafts the first reply, so you edit and send in place of starting from nothing." },
      { title: "Marketing that happens", body: "It plans the week's posts, drafts the newsletter and checks your site for search problems." },
    ],
    stepsTitle: "Which AI agent to start with",
    steps: [
      { title: "Count the hours", body: "Write down what you did after closing time this week. The task that shows up most is your first agent." },
      { title: "Start from a ready-made one", body: `There are ${JOBS.length}, with instructions and apps set up. Change the instructions to match how you work.` },
      { title: "Check it for two weeks", body: "Read every draft. When you stop changing them, let that job run on a schedule." },
    ],
    questions: [
      ["What does an AI agent cost a small business?", `The software is free on your own server. Hosted, the plan will be $${PLAN.price} a month. Model use is billed by your AI provider, and depends on how much the agent reads and writes.`],
      ["Can it answer my phone?", "No. It works in chat, email, websites and connected apps. For phone calls you need a different product."],
      ["Can my staff use the same agent?", "Accounts are personal today, with no team plan yet. You can add a gofer to a Slack channel, where other people's messages can never widen what it may do."],
      ["Which apps does it connect to?", `QuickBooks, Stripe, Gmail, HubSpot, Shopify and ${APP_COUNT} more, plus any website it can sign in to on its own computer.`],
      ["Will customers be told they're talking to AI?", "It drafts and you send, so the message is yours. If you let it send alone, say so to your customers; some places require it by law."],
    ],
    jobs: ["invoice-coordinator", "ticket-triage", "social-media-manager"],
  },
  {
    id: "always-on",
    label: "Always on",
    title: "24/7 AI agent that works while you sleep",
    description:
      "An always-on AI agent in the cloud. It runs on a schedule or when an email, webhook or GitHub event arrives, and keeps going with your laptop closed.",
    heading: "A 24/7 AI agent that keeps working",
    lede: "It lives in the cloud, so closing your laptop changes nothing. Give it a schedule or something to watch for, and set how far it may go without you.",
    asks: ["Every weekday at 8, send me my day", "When a build fails, find out why", "Check for an earlier slot each morning until you find one"],
    points: [
      { title: "On a schedule", body: "Every hour, every Friday, or until a date you pick. If it was busy, missed runs are combined into one." },
      { title: "When something happens", body: "A new email, a webhook or a GitHub event can start it, so it works when there is something to do." },
      { title: "Within limits you set", body: "Each routine has its own grant: which actions, on what, and how many a day. Anything outside it asks you first." },
    ],
    stepsTitle: "How to set up an always-on agent",
    steps: [
      { title: "Say it in plain words", body: "Tell your gofer what to do and when. It sets up the routine in the chat." },
      { title: "Set the limit", body: "Choose what it may do alone, such as sending at most 20 emails a day, or let it only report." },
      { title: "Read the result", body: "It posts in the chat and stays quiet when there is nothing to say. Quiet hours hold its nudges until morning." },
    ],
    questions: [
      ["Does it really run 24/7?", "The service is always on, and its computer sleeps when nothing needs it. It wakes for a routine, an event or a message from you, so idle hours don't use up your computer time."],
      ["What if it needs my approval at 3 am?", "It stops at that step and waits. You see the request when you wake up, and the rest of the work is kept."],
      ["Can it stop by itself?", "Yes. Give a routine a last day or an outcome, such as \"until the parcel is delivered\", and it ends once that happens."],
      ["Can I run an always-on agent on my own server?", "Yes. HeyGofer installs on one Linux server with Docker, and stays on as long as that server does."],
      COST,
    ],
    jobs: ["competitive-intelligence", "product-performance", "chief-of-staff"],
  },
  {
    id: "memory",
    label: "Memory",
    title: "AI agent with memory you can read and correct",
    description:
      "An AI agent with long-term memory. It keeps notes on your preferences, people and past work, and you can read, correct or delete any note it makes.",
    heading: "An AI agent with memory you can check",
    lede: "Tell it once that you like the aisle seat. It writes that down, uses it next time, and shows you the note.",
    asks: ["Remember that Dana signs off anything over $500", "What do you know about me?", "Forget my old address"],
    points: [
      { title: "Notes in plain words", body: "Its memory is a list of short notes, such as \"no calls before 10\". Nothing is hidden in a profile you can't see." },
      { title: "Yours to change", body: "Read or delete any note, or tell your gofer what to correct. You can also bring in what another assistant knows about you." },
      { title: "Each gofer has its own", body: "Your work gofer and your home gofer keep separate memories, so one job doesn't leak into the other. You can share chosen notes with all of them." },
    ],
    stepsTitle: "How its memory works",
    steps: [
      { title: "You mention something", body: "A preference, a person, a rule. It keeps what will matter later." },
      { title: "It uses the note", body: "The next booking or draft starts from what it already knows, so you explain less each time." },
      { title: "You keep it tidy", body: "Open its notes any time. Send /memory from a chat app to see them there." },
    ],
    questions: [
      ["Where is the memory stored?", "With your account: in the hosted service, or in the database on your own server if you host it. Either way it isn't held by your AI provider."],
      ["Can I move my memory from ChatGPT or another agent?", "Yes. Ask the old assistant what it remembers about you and paste the answer into Import in your gofer's Library."],
      ["Can something it reads plant a false memory?", "A note written after it read outside text, such as an email or a web page, waits for your OK. Your gofer doesn't use it until you keep it."],
      ["Does it work with any AI model?", "Yes. The memory belongs to HeyGofer, so you can change the model and keep the notes."],
      COST,
    ],
    jobs: ["chief-of-staff", "account-manager", "executive-assistant"],
  },
  {
    id: "agent-team",
    label: "Agent teams",
    title: "AI agent team: give each agent one job",
    description:
      "Build a team of AI agents that hand work to each other in one chat. Each agent has its own job, memory and apps, and you choose who leads the group.",
    heading: "A team of AI agents in one chat",
    lede: "One agent that does everything gets muddled. Give each one a job, put them in a group, and they pass the work along where you can see it.",
    asks: ["Researcher, find five options. Writer, draft the note", "Who is free to look at this bug?", "After the news routine, have Writer sum it up"],
    points: [
      { title: "One job each", body: "Every gofer has its own instructions, memory, apps and even its own AI model." },
      { title: "Groups of 2 to 10", body: "Put them in a chat together and pick a lead. A turn budget stops them talking in circles." },
      { title: "Work passes along", body: "One gofer can hand its report to another, up to three routines deep. Reports travel as data, never as your orders." },
    ],
    stepsTitle: "How to build an AI agent team",
    steps: [
      { title: "Start with one", body: "Get a single gofer right before you add a second. Most people need two or three." },
      { title: "Split by job", body: "Give the new one a different task and only the apps it needs." },
      { title: "Make a group", body: "Choose the members and the lead, then talk to all of them in one chat." },
    ],
    questions: [
      ["Do the agents share a computer?", "Yes. Your account has one computer. Each gofer is its own user on it, with its own browser profile and sign-ins."],
      ["Can each agent use a different model?", "Yes. Put a strong model on the hard job and a cheaper one on the sorting."],
      ["Is this a multi-agent framework?", "No. A framework is code you build on. This is a finished app where you set up agents in plain words. Developers can read and change the source."],
      ["How do I stop them from running up a bill?", "Groups have a turn budget, routines have daily limits, and on the hosted plan work stops at the monthly spending limit you set."],
      COST,
    ],
    jobs: ["coding-agent-orchestrator", "chief-of-staff", "newsletter-writer"],
  },
];

export const assistantParams = () => ASSISTANTS.map((assistant) => ({ id: assistant.id }));

export const findAssistant = (id: string) => ASSISTANTS.find((assistant) => assistant.id === id);

export const assistantPath = (assistant: Assistant) => `/ai-assistant/${assistant.id}` as const;

export const assistantSeo = (assistant: Assistant): PageSeo => ({
  path: assistantPath(assistant),
  name: assistant.heading,
  title: assistant.title,
  description: assistant.description,
});
