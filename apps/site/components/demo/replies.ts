const REPLIES: [RegExp, string][] = [
  [/\b(hi|hey|hello|yo|sup)\b/i, "Hey! I'm Gofer. Give me an errand and I'll get it done on my own computer."],
  [/\b(thanks|thank you|thx|ty)\b/i, "Anytime. I'll be here when you need the next thing done."],
  [/\b(who|what) are you\b|\bwhat can you do\b|\bhelp\b/i, "I'm a gofer with my own computer. I book things, sort email, fill in forms, review code and ask you before I spend anything."],
  [/\b(table|restaurant|dinner|lunch|brunch|reservation)\b/i, "On it. I'll find a few places with a table free and check with you before I book."],
  [/\b(flight|flights|fly|trip|travel|hotel|airbnb|train)\b/i, "Looking now. I'll send you the three best options, and hold the one you pick."],
  [/\b(email|emails|inbox|mail|reply|replies)\b/i, "I'll go through your inbox, archive the noise and draft replies for you to check."],
  [/\b(pr|pull request|review|bug|bugs|code|deploy|ci|test|tests)\b/i, "Pulling the branch now. I'll run the tests and leave comments on anything risky."],
  [/\b(meeting|meetings|calendar|schedule|call|book a time)\b/i, "I'll find a time that works for everyone and send the invites once you say yes."],
  [/\b(buy|order|pay|purchase|groceries|gift|tickets?)\b/i, "I'll put the order together and ask you before I pay for anything."],
  [/\b(remind|reminder|every day|every week|daily|weekly)\b/i, "Done. I'll do it on that schedule and message you here each time."],
  [/\b(research|compare|find|look up|search)\b/i, "Digging in. I'll come back with a short summary and the sources."],
  [/\b(design|figma|slides|deck|video|image|logo)\b/i, "I'll open the files on my computer and send you a first draft to react to."],
  [/\?\s*$/, "Good question. Let me look into it and I'll message you here with what I find."],
];

export function replyTo(text: string): string {
  const found = REPLIES.find(([pattern]) => pattern.test(text));
  if (found) return found[1];
  const ask = text.trim().replace(/[.!]+$/, "");
  return `On it: “${ask.length > 48 ? `${ask.slice(0, 48)}…` : ask}”. I'll work on it on my computer and message you here when it's done.`;
}
