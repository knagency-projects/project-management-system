"use client";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { Icon } from "./ui";
import { EASE } from "./motion";

type BIP = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

/** Registers the service worker once per visit. */
export function ServiceWorker() {
  useEffect(() => {
    if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);
  return null;
}

function useInstall() {
  const [prompt, setPrompt] = useState<BIP | null>(null);
  const [installed, setInstalled] = useState(false);
  const [ios, setIos] = useState(false);
  useEffect(() => {
    setInstalled(window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true);
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
    const onPrompt = (e: Event) => { e.preventDefault(); setPrompt(e as BIP); };
    const onInstalled = () => { setInstalled(true); setPrompt(null); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => { window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("appinstalled", onInstalled); };
  }, []);
  const install = async () => { if (!prompt) return; await prompt.prompt(); const r = await prompt.userChoice; if (r.outcome === "accepted") setInstalled(true); setPrompt(null); };
  return { prompt, installed, ios, install };
}

/** "Install the app" card for Settings: one-click install where the browser allows it, step-by-step otherwise. */
export function InstallCard() {
  const { prompt, installed, ios, install } = useInstall();
  const [help, setHelp] = useState(false);
  if (installed) {
    return <div className="flex items-center gap-3 rounded-2xl bg-forest-50 p-4 text-sm font-semibold text-forest-700"><Icon name="check" size={18} stroke={2.4} />The app is installed on this device.</div>;
  }
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icon-192.png" alt="" width={56} height={56} className="rounded-[16px]" />
        <div className="flex flex-1 flex-col"><span className="text-[15px] font-bold">KN Agency Workspace</span><span className="text-[13px] text-slate">Opens in its own window with its own icon, like any other app.</span></div>
      </div>
      {prompt ? (
        <button type="button" onClick={install} className="inline-flex h-11 w-fit items-center gap-2 rounded-full bg-forest-700 px-5 text-sm font-semibold text-white transition hover:bg-forest-900"><Icon name="plus" size={16} stroke={2.2} />Install the app</button>
      ) : (
        <button type="button" onClick={() => setHelp(!help)} className="inline-flex h-11 w-fit items-center gap-2 rounded-full bg-forest-50 px-5 text-sm font-semibold text-forest-700">{help ? "Hide steps" : "Show me how to install"}</button>
      )}
      <AnimatePresence initial={false}>
        {(help || (!prompt && ios)) && (
          <motion.ol initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease: EASE }} className="flex flex-col gap-2.5 overflow-hidden">
            {(ios
              ? ["Open this site in Safari.", "Tap the Share button (the square with an arrow).", "Choose \"Add to Home Screen\", then Add."]
              : ["Open this site in Chrome or Edge.", "Click the install icon at the right end of the address bar, or open the browser menu and choose \"Install KN Agency\".", "On Android: open the menu (three dots) and tap \"Install app\" or \"Add to Home screen\"."]
            ).map((s, i) => (
              <li key={i} className="flex gap-3 text-[13px] leading-relaxed"><span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-forest-50 text-xs font-extrabold text-forest-700">{i + 1}</span><span className="pt-0.5">{s}</span></li>
            ))}
          </motion.ol>
        )}
      </AnimatePresence>
    </div>
  );
}

/** Small "Install app" button for the sidebar; only shows when the browser can install right now. */
export function InstallButton({ className = "" }: { className?: string }) {
  const { prompt, installed, install } = useInstall();
  if (installed || !prompt) return null;
  return (
    <button type="button" onClick={install} className={`flex h-10 w-full items-center gap-3 rounded-full px-3.5 text-sm font-semibold text-forest-700 hover:bg-forest-50 ${className}`}>
      <Icon name="plus" size={19} />Install app
    </button>
  );
}
