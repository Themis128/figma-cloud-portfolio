"use client";

import { useEffect, useState } from "react";

const IDLE_FALLBACK_MS = 2500;
const IDLE_EVENTS = [
  "pointerdown",
  "keydown",
  "touchstart",
  "scroll",
] as const;

/**
 * Defers mounting of non-critical client components until the main thread is
 * idle — or the user's first interaction, whichever comes first. Keeps heavy
 * widgets (chatbot, terminal, effects) from competing with LCP/TTI on slow
 * devices. Falls back to a timer where requestIdleCallback is unavailable
 * (e.g. Safari).
 */
export function useDeferredMount(): boolean {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    let done = false;
    const mount = () => {
      if (done) return;
      done = true;
      setMounted(true);
    };

    for (const event of IDLE_EVENTS) {
      window.addEventListener(event, mount, { once: true, passive: true });
    }

    let idleId: number | undefined;
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    if (typeof window.requestIdleCallback === "function") {
      idleId = window.requestIdleCallback(mount, { timeout: IDLE_FALLBACK_MS });
    } else {
      timeoutId = setTimeout(mount, IDLE_FALLBACK_MS);
    }

    return () => {
      done = true;
      for (const event of IDLE_EVENTS) {
        window.removeEventListener(event, mount);
      }
      if (idleId !== undefined) window.cancelIdleCallback?.(idleId);
      if (timeoutId !== undefined) clearTimeout(timeoutId);
    };
  }, []);

  return mounted;
}
