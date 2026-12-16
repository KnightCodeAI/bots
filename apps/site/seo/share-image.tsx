import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { SITE } from "@/lib/site";

export const shareImageSize = { width: 1200, height: 630 };

async function asset(path: string) {
  "use cache";
  return (await readFile(join(process.cwd(), "assets", path))).toString("base64");
}

const font = async (name: string) => Buffer.from(await asset(`fonts/${name}.ttf`), "base64");

const avatar = async (name: string) => `data:image/png;base64,${await asset(`avatars/${name}.png`)}`;

const EYED_O = `data:image/svg+xml;base64,${Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="#00ba69"/><rect x="27" y="22" width="13" height="27" rx="6.5" fill="#fafaf7" transform="rotate(-10 33.5 35.5)"/><rect x="50" y="22" width="13" height="27" rx="6.5" fill="#fafaf7" transform="rotate(-10 56.5 35.5)"/></svg>',
).toString("base64")}`;

const CREW = [
  { name: "inbox", size: 150, left: 18, top: 40, tilt: -10 },
  { name: "researcher", size: 136, left: 196, top: 10, tilt: 8 },
  { name: "gofer", size: 210, left: 70, top: 170, tilt: -4 },
  { name: "designer", size: 132, left: 236, top: 210, tilt: 12 },
  { name: "reviewer", size: 128, left: 30, top: 380, tilt: 6 },
  { name: "analyst", size: 120, left: 218, top: 384, tilt: -9 },
];

export async function shareImage({ title, kicker }: { title: string; kicker?: string }) {
  const [display, hand, body, faces] = await Promise.all([
    font("bricolage-grotesque-extrabold"),
    font("caveat-semibold"),
    font("libre-franklin-medium"),
    Promise.all(CREW.map((bot) => avatar(bot.name))),
  ]);
  const titleSize = title.length > 48 ? 64 : title.length > 30 ? 76 : 88;

  return new ImageResponse(
    <div style={{ display: "flex", width: "100%", height: "100%", background: "#fafaf7", color: "#1b1b18", fontFamily: "Franklin" }}>
      <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 760, padding: "64px 0 60px 72px" }}>
        <div style={{ display: "flex", alignItems: "center" }}>
          <span style={{ fontFamily: "Caveat", fontSize: 46, color: "#5d5d55", transform: "rotate(-8deg)", marginRight: 6 }}>hey</span>
          <span style={{ display: "flex", alignItems: "baseline", fontFamily: "Bricolage", fontSize: 56, letterSpacing: "-0.03em" }}>
            g
            <img src={EYED_O} width={31} height={31} alt="" style={{ margin: "0 1px", position: "relative", top: -13 }} />
            fer
          </span>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          {kicker && <span style={{ fontSize: 28, color: "#5d5d55" }}>{kicker}</span>}
          <span style={{ fontFamily: "Bricolage", fontSize: titleSize, lineHeight: 1.02, letterSpacing: "-0.035em", textWrap: "balance" }}>{title}</span>
        </div>
        <span style={{ fontSize: 26, color: "#5d5d55" }}>{SITE.url.replace("https://", "")}</span>
      </div>
      <div style={{ display: "flex", position: "relative", flex: 1, background: "#ffcf2e", borderTopLeftRadius: 56, borderBottomLeftRadius: 56, margin: "28px 0" }}>
        {CREW.map((bot, index) => (
          <img
            key={bot.name}
            src={faces[index]}
            width={bot.size}
            height={bot.size}
            alt=""
            style={{ position: "absolute", left: bot.left, top: bot.top, transform: `rotate(${bot.tilt}deg)` }}
          />
        ))}
      </div>
    </div>,
    {
      ...shareImageSize,
      fonts: [
        { name: "Bricolage", data: display, weight: 800 },
        { name: "Caveat", data: hand, weight: 600 },
        { name: "Franklin", data: body, weight: 500 },
      ],
    },
  );
}
