"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw, WifiOff } from "lucide-react";
import { useResumeStore, type ThemePreference } from "@/store/useResumeStore";
import { Button } from "@/components/ui/primitives";
import { en } from "@/i18n/en";

export function SessionGuard() {
  const router = useRouter();
  const theme = useResumeStore((s) => s.theme);
  const setTheme = useResumeStore((s) => s.setTheme);
  const setLanguage = useResumeStore((s) => s.setLanguage);
  const setAiStatus = useResumeStore((s) => s.setAiStatus);
  const hasUnsavedSessionData = useResumeStore((s) => s.hasUnsavedSessionData);

  const [isOffline, setIsOffline] = useState(false);
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);
  const [showUpdate, setShowUpdate] = useState(false);

  // Load ONLY non-personal preferences (theme & language) from localStorage
  useEffect(() => {
    try {
      const savedTheme = window.localStorage.getItem("ara_theme") as ThemePreference | null;
      if (savedTheme === "light" || savedTheme === "dark" || savedTheme === "system") {
        setTheme(savedTheme);
      }
      const savedLang = window.localStorage.getItem("ara_lang");
      if (savedLang) setLanguage(savedLang);
    } catch {
      // Ignore storage access restrictions
    }
  }, [setTheme, setLanguage]);

  // Apply dark class based on theme preference
  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      const dark = theme === "dark" || (theme === "system" && media.matches);
      root.classList.toggle("dark", dark);
    };
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [theme]);

  // Fetch non-secret AI configuration status
  useEffect(() => {
    let active = true;
    fetch("/api/status", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data && typeof data.configured === "boolean") {
          setAiStatus({
            checked: true,
            configured: data.configured,
            provider: String(data.provider || "gemini"),
            model: String(data.model || ""),
          });
        }
      })
      .catch(() => {
        if (active) {
          setAiStatus({ checked: true, configured: false, provider: "gemini", model: "" });
        }
      });
    return () => {
      active = false;
    };
  }, [setAiStatus]);

  // Warn before refresh/close when session holds data
  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (hasUnsavedSessionData()) {
        event.preventDefault();
        event.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasUnsavedSessionData]);

  // Track online/offline state
  useEffect(() => {
    const update = () => setIsOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  // Register static-only Service Worker; NEVER auto-reload mid-session
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;

    navigator.serviceWorker
      .register("/sw.js")
      .then((reg) => {
        if (reg.waiting) {
          setWaitingWorker(reg.waiting);
          setShowUpdate(true);
        }
        reg.addEventListener("updatefound", () => {
          const newWorker = reg.installing;
          if (!newWorker) return;
          newWorker.addEventListener("statechange", () => {
            if (newWorker.state === "installed" && navigator.serviceWorker.controller) {
              setWaitingWorker(newWorker);
              setShowUpdate(true);
            }
          });
        });
      })
      .catch(() => {
        // Ignore SW errors in restricted browsers
      });
  }, []);

  // Keyboard shortcuts (Alt+1..6 for quick page switching)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey) return;
      const map: Record<string, string> = {
        "1": "/workspace",
        "2": "/editor",
        "3": "/templates",
        "4": "/ats",
        "5": "/dashboard",
        "6": "/settings",
      };
      const target = map[e.key];
      if (target) {
        e.preventDefault();
        router.push(target);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [router]);

  const applyUpdate = () => {
    if (!waitingWorker) return;
    waitingWorker.postMessage({ type: "SKIP_WAITING" });
    navigator.serviceWorker.addEventListener(
      "controllerchange",
      () => {
        window.location.reload();
      },
      { once: true }
    );
  };

  return (
    <>
      {isOffline && (
        <div
          role="status"
          className="no-print flex items-center justify-center gap-2 bg-amber-500/15 border-b border-amber-500/30 px-4 py-2 text-xs font-medium text-amber-900 dark:text-amber-200"
        >
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          <span>{en.app.offlineNotice}</span>
        </div>
      )}

      {showUpdate && (
        <div
          role="alert"
          className="no-print fixed bottom-20 md:bottom-5 left-4 right-4 md:left-auto md:right-5 md:max-w-sm z-40 rounded-2xl border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-zinc-900 p-4 shadow-lg"
        >
          <div className="flex items-start gap-3">
            <RefreshCw className="h-4 w-4 text-indigo-600 dark:text-indigo-400 mt-0.5 shrink-0" />
            <div className="text-xs space-y-1">
              <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                {en.pwa.updateAvailable}
              </p>
              <p className="text-zinc-600 dark:text-zinc-400">{en.pwa.updateWarning}</p>
              <div className="flex items-center gap-2 pt-2">
                <Button size="sm" variant="primary" onClick={applyUpdate}>
                  {en.pwa.reloadNow}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setShowUpdate(false)}>
                  {en.pwa.dismiss}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
