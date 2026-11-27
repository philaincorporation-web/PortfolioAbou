"use client";

import { useEffect, useState } from "react";

/** Registers the service worker (production only, so dev is never served stale files). */
export function PwaRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {});
  }, []);
  return null;
}

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const DISMISS_KEY = "pwa-install-dismissed";

/**
 * "Installer l'app" button where the browser supports it (Chrome, Edge, Android),
 * and a short how-to on iPhone/iPad, where installing goes through the Share menu.
 */
export function PwaInstall({ visible = true }: { visible?: boolean }) {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [dismissed, setDismissed] = useState(true);

  useEffect(() => {
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (standalone) return; // already installed
    setDismissed(localStorage.getItem(DISMISS_KEY) === "1");
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => setDeferred(null);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, "1");
    setDismissed(true);
  };

  if (dismissed || (!deferred && !ios)) return null;

  return (
    <div
      className={`absolute bottom-20 left-1/2 z-10 flex -translate-x-1/2 items-center gap-3 rounded-md border border-[#111315]/15 bg-[#F3F2EE]/90 py-2 pl-4 pr-2 font-mono text-[11px] uppercase tracking-[0.1em] text-[#111315] shadow-sm backdrop-blur transition-opacity duration-500 md:bottom-8 ${
        visible ? "opacity-100" : "pointer-events-none opacity-0"
      }`}
    >
      {deferred ? (
        <button
          onClick={async () => {
            await deferred.prompt();
            await deferred.userChoice;
            setDeferred(null);
          }}
          className="whitespace-nowrap"
        >
          ↓ Installer l&apos;app
        </button>
      ) : (
        <span className="max-w-[16rem] normal-case tracking-normal">
          Installer : touchez <b>Partager</b> puis <b>« Sur l&apos;écran d&apos;accueil »</b>
        </span>
      )}
      <button onClick={dismiss} aria-label="Masquer" className="px-2 text-[#111315]/50 hover:text-[#111315]">
        ✕
      </button>
    </div>
  );
}
