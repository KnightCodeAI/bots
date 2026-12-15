import { Art, type ArtName } from "@/components/brand/illustrations";
import { type Tone, TONES } from "@/components/content/blocks";

const STEPS: { art: ArtName; tone: Tone; title: string; body: string }[] = [
  {
    art: "padlock",
    tone: "butter",
    title: "Sign in yourself",
    body: "Connect the app from the Connect apps screen. You finish its sign-in, and the connection belongs to you.",
  },
  {
    art: "toggles",
    tone: "lilac",
    title: "Turn it on per gofer",
    body: "Enable the app for the gofers that need it. Turning it on for one doesn't turn it on for the others.",
  },
  {
    art: "limits",
    tone: "mint",
    title: "Choose what it may do",
    body: "Reading and changing things each run on their own, need your approval, or stay off. Deleting asks first.",
  },
];

export function ConnectSteps() {
  return (
    <ol className="grid gap-4 lg:grid-cols-3">
      {STEPS.map((step, i) => (
        <li key={step.title} className="relative flex flex-col rounded-[32px] p-7 sm:p-8" style={{ background: TONES[step.tone] }}>
          <span className="display absolute top-6 right-7 text-5xl leading-none text-ink/15">{i + 1}</span>
          <Art name={step.art} className="-ml-2 h-24 w-auto self-start" />
          <h3 className="display mt-4 text-[clamp(1.35rem,2.1vw,1.7rem)] leading-[1.08] text-ink">{step.title}</h3>
          <p className="mt-2.5 text-[15px] leading-relaxed text-ink/70">{step.body}</p>
        </li>
      ))}
    </ol>
  );
}
