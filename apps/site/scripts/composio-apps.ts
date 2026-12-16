import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

type Toolkit = {
  slug: string;
  name: string;
  auth_schemes?: string[];
  composio_managed_auth_schemes?: string[];
  meta?: { logo?: string; app_url?: string; categories?: { name: string }[] };
};

const GROUPS: Record<string, string> = {
  productivity: "Productivity",
  "project management": "Productivity",
  "task management": "Productivity",
  documents: "Productivity",
  "team collaboration": "Productivity",
  "scheduling & booking": "Productivity",
  "file management & storage": "Productivity",
  "content & files": "Productivity",
  "forms & surveys": "Productivity",
  signatures: "Productivity",
  "time tracking software": "Productivity",
  "product management": "Productivity",
  "event management": "Productivity",
  email: "Communication",
  communication: "Communication",
  "team chat": "Communication",
  "phone & sms": "Communication",
  notifications: "Communication",
  crm: "Sales and CRM",
  "sales & crm": "Sales and CRM",
  "contact management": "Sales and CRM",
  "ai sales tools": "Sales and CRM",
  ecommerce: "Sales and CRM",
  commerce: "Sales and CRM",
  "marketing automation": "Marketing",
  marketing: "Marketing",
  "social media marketing": "Marketing",
  "social media accounts": "Marketing",
  "ads & conversion": "Marketing",
  "email newsletters": "Marketing",
  "website builders": "Marketing",
  accounting: "Finance",
  "payment processing": "Finance",
  "proposal & invoice management": "Finance",
  "customer support": "Support",
  "human resources": "People",
  "hr talent & recruitment": "People",
  "images & design": "Design and media",
  "video & audio": "Design and media",
  "audio & speech": "Design and media",
  transcription: "Design and media",
  "developer tools": "Developer",
  databases: "Developer",
  "it operations": "Developer",
  "server monitoring": "Developer",
  "security & identity tools": "Developer",
  analytics: "Data and research",
  "business intelligence": "Data and research",
  "web scraping & browser": "Data and research",
  "ai web scraping": "Data and research",
  "web search & research": "Data and research",
  "ai document extraction": "Data and research",
  "artificial intelligence": "AI",
  "ai agents": "AI",
  "ai models": "AI",
  "ai chatbots": "AI",
  "ai content generation": "AI",
};

const key = process.env.COMPOSIO_API_KEY;
if (!key) throw new Error("Set COMPOSIO_API_KEY to refresh the app list.");

const toolkits: Toolkit[] = [];
let cursor: string | undefined;
do {
  const response = await fetch(`https://backend.composio.dev/api/v3/toolkits?limit=200${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ""}`, {
    headers: { "x-api-key": key },
  });
  if (!response.ok) throw new Error(`Composio answered ${response.status}`);
  const body = (await response.json()) as { items: Toolkit[]; next_cursor?: string | null };
  toolkits.push(...body.items);
  cursor = body.next_cursor ?? undefined;
} while (cursor);

const connectable = toolkits.filter((toolkit) => toolkit.composio_managed_auth_schemes?.length || toolkit.auth_schemes?.includes("API_KEY"));

const download = async (url: string) => {
  const response = await fetch(url, { signal: AbortSignal.timeout(15_000) }).catch(() => undefined);
  if (!response?.ok) return undefined;
  const bytes = Buffer.from(await response.arrayBuffer());
  return bytes.toString("latin1").includes("composio-fallback") ? undefined : bytes;
};

const largestIconImage = (ico: Buffer) => {
  if (ico.readUInt16LE(0) !== 0 || ico.readUInt16LE(2) !== 1) return ico;
  let best = { area: -1, bytes: ico };
  for (let at = 0; at < ico.readUInt16LE(4); at++) {
    const entry = 6 + at * 16;
    const area = (ico[entry] || 256) * (ico[entry + 1] || 256);
    if (area > best.area) best = { area, bytes: ico.subarray(ico.readUInt32LE(entry + 12), ico.readUInt32LE(entry + 12) + ico.readUInt32LE(entry + 8)) };
  }
  return best.bytes;
};

const decodeBitmap = (dib: Buffer) => {
  if (dib.readUInt32LE(0) !== 40 || dib.readUInt16LE(14) !== 32) return dib;
  const width = dib.readInt32LE(4);
  const height = dib.readInt32LE(8) / 2;
  const pixels = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const from = 40 + ((height - 1 - y) * width + x) * 4;
      pixels.set([dib[from + 2] ?? 0, dib[from + 1] ?? 0, dib[from] ?? 0, dib[from + 3] ?? 0], (y * width + x) * 4);
    }
  return sharp(pixels, { raw: { width, height, channels: 4 } });
};

const isWhiteOnClear = async (image: Buffer) => {
  const { data } = await sharp(image).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let seen = 0;
  let white = 0;
  for (let at = 0; at < data.length; at += 4) {
    if ((data[at + 3] ?? 0) <= 128) continue;
    seen++;
    if ((data[at] ?? 0) > 230 && (data[at + 1] ?? 0) > 230 && (data[at + 2] ?? 0) > 230) white++;
  }
  return seen > 0 && white / seen > 0.9;
};

const LOGO_DIR =fileURLToPath(new URL("../public/logos/apps/", import.meta.url));
rmSync(LOGO_DIR, { recursive: true, force: true });
mkdirSync(LOGO_DIR, { recursive: true });

const rasterize = async (toolkit: Toolkit) => {
  const sources = [toolkit.meta?.logo, toolkit.meta?.app_url && `https://www.google.com/s2/favicons?domain=${new URL(toolkit.meta.app_url).hostname}&sz=64`];
  for (const source of sources) {
    const bytes = source && (await download(source));
    if (!bytes) continue;
    const decoded = decodeBitmap(largestIconImage(bytes));
    const image = await (Buffer.isBuffer(decoded) ? sharp(decoded, { density: 300 }) : decoded)
      .resize(64, 64, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .webp({ quality: 90 })
      .toBuffer()
      .catch(() => undefined);
    if (image) return (await isWhiteOnClear(image)) ? sharp(image).flatten({ background: "#1b1b18" }).webp({ quality: 90 }).toBuffer() : image;
  }
  return undefined;
};

const apps: { id: string; name: string; group: string }[] = [];
const missing: string[] = [];
for (let at = 0; at < connectable.length; at += 16)
  await Promise.all(
    connectable.slice(at, at + 16).map(async (toolkit) => {
      const image = await rasterize(toolkit);
      if (!image) return missing.push(toolkit.slug);
      writeFileSync(`${LOGO_DIR}${toolkit.slug}.webp`, image);
      const group = toolkit.meta?.categories?.map((category) => GROUPS[category.name.toLowerCase()]).find(Boolean) ?? "Other";
      apps.push({ id: toolkit.slug, name: toolkit.name.trim(), group });
    }),
  );

apps.sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }) || a.id.localeCompare(b.id));
writeFileSync(fileURLToPath(new URL("../content/composio-apps.json", import.meta.url)), `${JSON.stringify(apps, null, 0).replaceAll("},{", "},\n{")}\n`);
console.log(`${apps.length} of ${connectable.length} connectable apps written; no logo for: ${missing.join(" ") || "none"}`);
