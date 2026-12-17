"use client";

import { Download, Share, X } from "lucide-react";
import { useEffect, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

let deferredInstallPrompt: BeforeInstallPromptEvent | null = null;
const INSTALL_STATE_EVENT = "ems-pwa-install-state";

function notifyInstallStateChange() {
  window.dispatchEvent(new Event(INSTALL_STATE_EVENT));
}

function isStandaloneMode() {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    Boolean((window.navigator as { standalone?: boolean }).standalone)
  );
}

function isIosDevice() {
  if (typeof window === "undefined") return false;
  return (
    /iPad|iPhone|iPod/.test(window.navigator.userAgent) &&
    !(window as unknown as { MSStream?: unknown }).MSStream
  );
}

export function ServiceWorkerRegistrar() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .catch(() => {
          // Ignore registration errors in unsupported/insecure contexts
        });
    }

    const onBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      deferredInstallPrompt = event as BeforeInstallPromptEvent;
      notifyInstallStateChange();
    };

    const onAppInstalled = () => {
      deferredInstallPrompt = null;
      notifyInstallStateChange();
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstallPrompt);
    window.addEventListener("appinstalled", onAppInstalled);

    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstallPrompt);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  return null;
}

export function PwaInstallButton({
  variant = "header",
}: {
  variant?: "header" | "drawer" | "login";
}) {
  const [canInstall, setCanInstall] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [installed, setInstalled] = useState(true);
  const [showIosHelp, setShowIosHelp] = useState(false);

  useEffect(() => {
    const syncState = () => {
      const standalone = isStandaloneMode();
      setInstalled(standalone);
      setIsIOS(!standalone && isIosDevice());
      setCanInstall(!standalone && Boolean(deferredInstallPrompt));
    };

    syncState();
    window.addEventListener(INSTALL_STATE_EVENT, syncState);
    return () => window.removeEventListener(INSTALL_STATE_EVENT, syncState);
  }, []);

  if (installed || (!canInstall && !isIOS)) {
    return null;
  }

  async function handleInstallClick() {
    if (deferredInstallPrompt) {
      await deferredInstallPrompt.prompt();
      const choice = await deferredInstallPrompt.userChoice;
      if (choice.outcome === "accepted") {
        deferredInstallPrompt = null;
        notifyInstallStateChange();
      }
      return;
    }

    if (isIOS) {
      setShowIosHelp(true);
    }
  }

  const buttonClass =
    variant === "drawer"
      ? "flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
      : variant === "login"
        ? "mx-auto mt-4 flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/25 bg-white/15 px-4 py-2 text-xs font-semibold text-white backdrop-blur-xs transition hover:bg-white/25"
        : "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100";

  return (
    <>
      <button
        type="button"
        onClick={handleInstallClick}
        className={buttonClass}
        title="Install App"
      >
        <Download className="h-3.5 w-3.5 shrink-0" />
        <span>Install App</span>
      </button>

      {showIosHelp && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 text-slate-900 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Install Krishan Texstyle</h3>
              <button
                type="button"
                onClick={() => setShowIosHelp(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs leading-relaxed text-slate-600">
              To install this app on your iPhone or iPad, tap the{" "}
              <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                <Share className="inline h-3.5 w-3.5" /> Share
              </span>{" "}
              button in Safari and select{" "}
              <span className="font-semibold text-slate-800">Add to Home Screen</span>.
            </p>
            <button
              type="button"
              onClick={() => setShowIosHelp(false)}
              className="mt-4 w-full cursor-pointer rounded-xl bg-indigo-600 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
