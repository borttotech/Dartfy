"use client";

import { useEffect, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

/**
 * Rotina oficial de instalação PWA (Diretriz 3):
 * - Registra /sw.js
 * - Captura `beforeinstallprompt` (Android Chrome, Edge, Desktop)
 * - Detecta iOS Safari e orienta "Adicionar à Tela de Início"
 */
export function PwaInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }

    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      // @ts-expect-error Safari iOS standalone flag
      Boolean(window.navigator.standalone);

    if (isStandalone) {
      setInstalled(true);
      return;
    }

    const wasDismissed = window.sessionStorage.getItem("dartfy_pwa_dismissed") === "1";
    if (wasDismissed) {
      setDismissed(true);
    }

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    window.addEventListener("appinstalled", handleAppInstalled);

    const ua = window.navigator.userAgent.toLowerCase();
    const isIos = /iphone|ipad|ipod/.test(ua);
    const isSafari = /safari/.test(ua) && !/crios|fxios|edgios/.test(ua);
    if (isIos && isSafari) {
      setShowIosGuide(true);
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  async function handleInstallClick() {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setInstalled(true);
    }
    setDeferredPrompt(null);
  }

  function handleDismiss() {
    setDismissed(true);
    window.sessionStorage.setItem("dartfy_pwa_dismissed", "1");
  }

  if (installed || dismissed || (!deferredPrompt && !showIosGuide)) {
    return null;
  }

  return (
    <div className="fixed bottom-20 left-1/2 z-50 w-full max-w-[var(--stage-max-w)] -translate-x-1/2 px-3">
      <div className="glass-card-neon flex items-center gap-3 rounded-2xl p-3.5">
        <img
          src="/brand/app-icon-192.png"
          alt="Dartfy"
          className="h-11 w-11 shrink-0 rounded-xl border border-white/15 object-cover"
        />
        <div className="min-w-0 flex-1">
          <p className="font-display text-sm font-bold text-white">Instalar o App Dartfy</p>
          {deferredPrompt ? (
            <p className="text-xs text-white/75">
              Adicione o ícone na tela inicial para abrir em 1 toque.
            </p>
          ) : (
            <p className="text-xs text-white/75">
              No Safari, toque em <strong>Compartilhar</strong> e depois em{" "}
              <strong>Adicionar à Tela de Início</strong>.
            </p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          {deferredPrompt && (
            <button
              type="button"
              onClick={handleInstallClick}
              className="btn-neon-cyan rounded-xl px-3 py-2 text-xs"
            >
              Instalar
            </button>
          )}
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Fechar aviso de instalação"
            className="rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white"
          >
            ✕
          </button>
        </div>
      </div>
    </div>
  );
}
