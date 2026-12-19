import { useEffect, useState } from "react";

// The playful status words and timer behind AiGeneratingStatus, also used on their own
// (for example the "Lumina is booping…" chip in Lumina's AI Placement Insights).

export const AI_STATUS_WORDS = [
  "Thinking",
  "Generating",
  "Shaping",
  "Booping",
  "Pondering",
  "Brewing",
  "Weaving",
  "Polishing",
  "Noodling",
  "Sparkling",
];
const WORD_SECONDS = 3;

/** Whole seconds since the component using it mounted, updated every second. */
export function useElapsedSeconds() {
  const [start] = useState(() => Date.now());
  const [now, setNow] = useState(start);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return Math.floor((now - start) / 1000);
}

export const aiStatusWord = (seconds: number) => AI_STATUS_WORDS[Math.floor(seconds / WORD_SECONDS) % AI_STATUS_WORDS.length];
