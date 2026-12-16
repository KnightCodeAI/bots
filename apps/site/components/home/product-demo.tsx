"use client";

import Image from "next/image";
import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import macbook from "@/assets/macbook.webp";
import poster from "@/assets/shots/app-poster.webp";

const WIDE = "(min-width: 768px)";

function useWide() {
  return useSyncExternalStore(
    (change) => {
      const query = window.matchMedia(WIDE);
      query.addEventListener("change", change);
      return () => query.removeEventListener("change", change);
    },
    () => window.matchMedia(WIDE).matches,
    () => true,
  );
}

const APP_WIDTH = 1280;
const APP_HEIGHT = 826;

export function ProductDemo() {
  const screen = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  const wide = useWide();
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  useLayoutEffect(() => {
    const element = screen.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setScale(entry.contentRect.width / APP_WIDTH));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <figure className="mx-auto mt-16 w-full max-w-[1180px]">
      <div className="relative">
        <Image
          src={macbook}
          alt=""
          loading="eager"
          sizes="(min-width: 1220px) 1180px, 100vw"
          draggable={false}
          className="pointer-events-none h-auto w-full select-none"
        />
        <div
          ref={screen}
          className="absolute top-[2.548%] left-[9.227%] h-[86.907%] w-[81.631%] overflow-hidden rounded-t-[2%_3.1%] bg-black"
        >
          {!wide && (
            <>
              <Image src={poster} alt="The HeyGofer desktop app after booking a table" sizes="90vw" className="block h-full w-full object-cover object-left-top" />
              <button
                type="button"
                onClick={() => {
                  setOpen(true);
                  dialog.current?.showModal();
                }}
                className="sticker-edge absolute top-1/2 left-1/2 inline-flex min-h-11 -translate-x-1/2 -translate-y-1/2 items-center rounded-full bg-marker px-5 text-[15px] font-semibold whitespace-nowrap text-ink active:scale-[0.98] focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-marker"
              >
                Try the app
              </button>
            </>
          )}
          {wide && scale > 0 && (
            <iframe
              src="/demo"
              title="The HeyGofer desktop app, running with sample data"
              loading="lazy"
              width={APP_WIDTH}
              height={APP_HEIGHT}
              className="block origin-top-left border-0 bg-[#fcfcfc]"
              style={{ transform: `scale(${scale})` }}
            />
          )}
        </div>
      </div>
      <figcaption className="mt-4 text-center text-sm text-ink-mute">
        The real app with sample data. {wide ? "Click around, open a bot, send it a message." : "Tap to open it full screen."}
      </figcaption>
      <dialog
        ref={dialog}
        onClose={() => setOpen(false)}
        aria-label="HeyGofer app demo"
        className="m-0 h-dvh max-h-none w-screen max-w-none bg-[#fcfcfc] p-0 backdrop:bg-ink/60"
      >
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between border-b border-ink/10 px-4 py-1">
            <span className="text-sm font-medium text-ink-soft">Sample data</span>
            <button
              type="button"
              onClick={() => dialog.current?.close()}
              className="inline-flex min-h-11 items-center rounded-full px-4 text-[15px] font-semibold text-ink focus-visible:outline-[3px] focus-visible:outline-ink"
            >
              Close
            </button>
          </div>
          {open && <iframe src="/demo" title="The HeyGofer app, running with sample data" className="block w-full flex-1 border-0" />}
        </div>
      </dialog>
    </figure>
  );
}
