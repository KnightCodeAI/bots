import { BOTS } from "@/components/brand/crew";
import { CallToAction, Section, ToneCard } from "@/components/content/blocks";
import { ContentPage } from "@/components/content/content-page";
import { pageMetadata } from "@/seo/metadata";
import { PAGES } from "@/seo/pages";

export const metadata = pageMetadata(PAGES.voice);

const SERVICES = [
  { name: "OpenAI", speaks: true, hears: false, note: "Natural voices with adjustable speed." },
  { name: "ElevenLabs", speaks: true, hears: false, note: "Lifelike voices, including ones you cloned in your account." },
  { name: "Deepgram", speaks: true, hears: true, note: "Fast speech and transcription." },
  { name: "Cartesia", speaks: true, hears: true, note: "Low-latency voices and transcription." },
  { name: "Gemini", speaks: true, hears: false, note: "Google's voices." },
  { name: "Grok", speaks: true, hears: false, note: "xAI's voices." },
  { name: "Fish Audio", speaks: true, hears: true, note: "Your own trained voices, and transcription." },
] as const;

export default function VoicePage() {
  return (
    <ContentPage
      heading="An AI voice assistant you can call"
      lede="Send a voice note, have replies read aloud, or call your gofer and talk it through. Pick the voice, the speed and the language it listens for."
    >
      <div className="grid gap-4 lg:grid-cols-3">
        <ToneCard tone="lilac" bot={BOTS.gofer} title="Call it">
          Start a live call and talk the errand through. It listens, answers out loud and gets on with the work.
        </ToneCard>
        <ToneCard tone="butter" bot={BOTS.inbox} title="Voice notes">
          Send a voice note from the app or a chat app. Your gofer turns it into text and answers as if you had typed it.
        </ToneCard>
        <ToneCard tone="sky" bot={BOTS.researcher} title="Replies read aloud">
          Have replies spoken in the voice you choose. Each gofer can have a voice of its own.
        </ToneCard>
      </div>

      <Section
        id="services"
        title="Choose your speech service."
        lede="Your computer's own voice works with no key. For the rest, add a key for the service in Settings, Voice. It is checked with the service before it is kept, and the service bills you directly."
      >
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SERVICES.map((service) => (
            <li key={service.name} className="rounded-[24px] bg-white p-6 shadow-[0_0_0_1px_rgb(27_27_24/0.06)]">
              <p className="text-lg font-semibold text-ink">{service.name}</p>
              <p className="mt-1 text-[15px] leading-relaxed text-ink-soft">{service.note}</p>
              <p className="mt-4 flex flex-wrap gap-2 text-sm font-medium">
                <span className="rounded-full bg-[#c8f0d8] px-3 py-1 text-ink">Speaks</span>
                {service.hears && <span className="rounded-full bg-[#d4e6ff] px-3 py-1 text-ink">Transcribes</span>}
              </p>
            </li>
          ))}
        </ul>
      </Section>

      <CallToAction title="Give your gofer a voice." body="Try HeyGofer free, then pick a voice in Settings." />
    </ContentPage>
  );
}
