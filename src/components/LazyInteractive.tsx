"use client";

import dynamic from "next/dynamic";
import { useDeferredMount } from "@/hooks/useDeferredMount";

// Lazy-load heavy interactive components — only hydrate after page is interactive.
// This prevents MatrixRain, CursorTrail, CyberTerminal, and ChatbotWidget
// from blocking FCP/LCP/TTI on every page. Mounting is additionally deferred
// to browser idle (or first interaction) via useDeferredMount so their
// chunks don't compete with the LCP window on slow devices.

const MatrixRain = dynamic(() => import("@/components/interactive/MatrixRain"), {
  ssr: false,
});

const CursorTrail = dynamic(() => import("@/components/interactive/CursorTrail"), {
  ssr: false,
});

const CyberTerminal = dynamic(
  () => import("@/components/interactive/CyberTerminal"),
  { ssr: false },
);

const ChatbotWidget = dynamic(() => import("@/components/ChatbotWidget"), {
  ssr: false,
});

const CommandPalette = dynamic(() => import("@/components/CommandPalette"), {
  ssr: false,
});

const KonamiEasterEgg = dynamic(
  () => import("@/components/interactive/KonamiEasterEgg"),
  { ssr: false },
);

export function LazyInteractive() {
  const ready = useDeferredMount();
  if (!ready) return null;

  return (
    <>
      <ChatbotWidget />
      <CyberTerminal />
      <MatrixRain />
      <CursorTrail />
      <CommandPalette />
      <KonamiEasterEgg />
    </>
  );
}
