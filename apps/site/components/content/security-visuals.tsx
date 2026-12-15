import { Face } from "@/components/brand/bots";
import { BOTS } from "@/components/brand/crew";
import { Icon } from "@/components/brand/icons";
import { Art, type ArtName } from "@/components/brand/illustrations";

const card = "rounded-[24px] bg-white shadow-[0_0_0_1px_rgb(27_27_24/0.06),0_24px_48px_-24px_rgb(27_27_24/0.35)]";

export function ApprovalMock() {
  return (
    <figure className="relative mx-auto w-full max-w-md">
      <div aria-hidden="true" className="space-y-3">
        <div className="flex items-end gap-2.5">
          <Face bot={BOTS.inbox} size={40} state="idle" className="shrink-0" />
          <p className="max-w-[17rem] rounded-[22px] rounded-bl-md bg-white px-4 py-3 text-[15px] leading-snug text-ink shadow-[0_0_0_1px_rgb(27_27_24/0.06)]">
            I drafted the reply to Sam about Friday. Okay to send?
          </p>
        </div>
        <div className={`${card} -rotate-1 p-5`}>
          <div className="flex items-center gap-2 text-sm font-semibold text-ink-soft">
            <Icon name="envelope" className="size-4" />
            Send email
          </div>
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-[15px]">
            <dt className="text-ink-mute">To</dt>
            <dd className="text-ink">sam@example.com</dd>
            <dt className="text-ink-mute">Subject</dt>
            <dd className="text-ink">Re: Dinner on Friday</dd>
          </dl>
          <div className="mt-5 flex flex-wrap gap-2">
            <span className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-paper">Allow once</span>
            <span className="rounded-full bg-paper-deep px-4 py-2 text-sm font-semibold text-ink">Always allow for Sam</span>
            <span className="rounded-full px-3 py-2 text-sm font-semibold text-ink-soft">Deny</span>
          </div>
        </div>
      </div>
      <figcaption className="hand mt-4 rotate-[-2deg] text-center text-[1.5rem] leading-tight text-ink-soft">
        one exact action, once
      </figcaption>
    </figure>
  );
}

export function PaymentMock() {
  return (
    <div aria-hidden="true" className="relative mx-auto w-full max-w-sm">
      <div className="relative ml-auto w-[86%] rotate-[3deg] rounded-[20px] bg-white/95 p-5 opacity-90 shadow-[0_24px_48px_-20px_rgb(0_0_0/0.6)]">
        <p className="text-xs font-semibold tracking-wide text-ink-mute uppercase">Checkout</p>
        <p className="mt-2 text-[15px] text-ink-soft">2 tickets, Saturday 7:30 pm</p>
        <span className="mt-4 flex min-h-11 items-center justify-center gap-2 rounded-full bg-paper-deep text-[15px] font-semibold text-ink-mute">
          <Icon name="key" className="size-4" />
          Place order, on hold
        </span>
      </div>
      <div className={`${card} relative z-10 -mt-8 w-[92%] -rotate-[1.5deg] p-5`}>
        <div className="flex items-center justify-between text-sm font-semibold text-ink-soft">
          <span className="flex items-center gap-2">
            <Icon name="card" className="size-4" />
            Confirm purchase
          </span>
          <Face bot={BOTS.gofer} size={32} state="idle" />
        </div>
        <p className="display mt-3 text-4xl text-ink tabular-nums">$42.80</p>
        <p className="mt-1 text-[15px] text-ink-soft">Two tickets, Saturday 7:30 pm, at the Grand Cinema</p>
        <div className="mt-5 flex gap-2">
          <span className="flex min-h-11 flex-1 items-center justify-center rounded-full bg-ink text-[15px] font-semibold text-paper">Confirm</span>
          <span className="flex min-h-11 items-center justify-center rounded-full px-4 text-[15px] font-semibold text-ink-soft">Not now</span>
        </div>
      </div>
    </div>
  );
}

function Layer({ art, title, body, tone }: { art: ArtName; title: string; body: string; tone: string }) {
  return (
    <li className="flex flex-1 flex-col items-center rounded-[28px] p-6 text-center" style={{ background: tone }}>
      <Art name={art} className="h-24 w-auto" />
      <p className="mt-3 font-semibold text-ink">{title}</p>
      <p className="mt-1 text-sm leading-relaxed text-ink/65">{body}</p>
    </li>
  );
}

export function VaultDiagram() {
  return (
    <ol aria-label="How the vault is encrypted" className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center">
      <Layer art="key" tone="#fff1b8" title="Master key" body="Kept in the server's settings, never in the database." />
      <li aria-hidden="true" className="display text-center text-3xl text-ink-mute sm:rotate-0">
        <span className="inline-block rotate-90 sm:rotate-0">&rarr;</span>
      </li>
      <Layer art="padlock" tone="#e4dbff" title="Your account's key" body="One per account, stored only in encrypted form." />
      <li aria-hidden="true" className="display text-center text-3xl text-ink-mute">
        <span className="inline-block rotate-90 sm:rotate-0">&rarr;</span>
      </li>
      <Layer art="login" tone="#c8f0d8" title="Your logins and keys" body="Encrypted with AES-256-GCM, filled in only where they belong." />
    </ol>
  );
}
