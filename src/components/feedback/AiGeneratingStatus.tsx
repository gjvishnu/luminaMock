import { aiStatusWord, useElapsedSeconds } from "./aiStatusWords";
import { LoaderCircle, Sparkles } from "lucide-react";

/**
 * Shown while the local AI model writes something. The API only says "generating", so the
 * status words, the timer and the bar move by time:
 * - a playful word that changes every few seconds (Thinking, Generating, Shaping, Booping…)
 * - how long it has been working (m:ss), against a typical time
 * - a bar that fills quickly at first and slows down, never reaching the end until the answer
 *   arrives (the component is then removed)
 */

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

// 0 to 95: about 80% at the typical time, then creeping towards 95.
const progressAt = (seconds: number, expectedSeconds: number) => Math.min(95, 95 * (1 - Math.exp((-2 * seconds) / expectedSeconds)));

const typical = (expectedSeconds: number) =>
  expectedSeconds >= 90 ? `~${Math.round(expectedSeconds / 60)} min` : `~${expectedSeconds}s`;

export function AiGeneratingStatus({
  title,
  detail,
  expectedSeconds = 90,
  seconds: secondsProp,
  variant = "full",
}: {
  /** e.g. "Lumina is reading 3 reviews". */
  title: string;
  /** What it is doing right now, under the status word. */
  detail?: string;
  /** A typical time for this answer, for the bar and the "~2 min" hint. */
  expectedSeconds?: number;
  /** Elapsed seconds, when the parent already counts them (so both stay in step). */
  seconds?: number;
  /** full: a block with icon, word, detail and bar. compact: one line and a thin bar. */
  variant?: "full" | "compact";
}) {
  const ownSeconds = useElapsedSeconds();
  const seconds = secondsProp ?? ownSeconds;
  const word = aiStatusWord(seconds);
  const progress = progressAt(seconds, expectedSeconds);
  const slow = seconds > expectedSeconds * 1.25;
  const dots = ".".repeat((seconds % 3) + 1);

  const bar = (
    <div
      className={`relative overflow-hidden rounded-full bg-violet-100/70 ${variant === "full" ? "h-2" : "h-1"}`}
      role="progressbar"
      aria-label={title}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(progress)}
    >
      <div
        className="relative h-full overflow-hidden rounded-full bg-gradient-to-r from-cyan-400 via-violet-500 to-fuchsia-500 transition-[width] duration-1000 ease-out"
        style={{ width: `${progress}%` }}
      >
        <span className="absolute inset-y-0 -left-1/2 w-1/2 bg-gradient-to-r from-transparent via-white/60 to-transparent motion-safe:animate-ai-shimmer" />
      </div>
    </div>
  );

  if (variant === "compact") {
    return (
      <div className="space-y-1.5" role="status" aria-live="polite" aria-label={`${title}: ${word}`}>
        <div className="flex items-center justify-between gap-2 text-[10px]">
          <span className="inline-flex min-w-0 items-center gap-1.5 font-semibold text-violet-600">
            <LoaderCircle size={11} className="shrink-0 motion-safe:animate-spin" />
            <span key={word} className="motion-safe:animate-ai-word-in">
              {word}
            </span>
            <span className="truncate font-medium text-slate-500">{title}</span>
          </span>
          <span className="shrink-0 font-mono tabular-nums text-slate-400">{clock(seconds)}</span>
        </div>
        {bar}
      </div>
    );
  }

  return (
    <div
      className="rounded-xl bg-gradient-to-r from-cyan-50 via-white to-violet-50 p-4 ring-1 ring-violet-100"
      role="status"
      aria-live="polite"
      aria-label={`${title}: ${word}`}
    >
      <div className="flex items-start gap-3">
        <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-violet-600 shadow-sm">
          <span className="absolute inset-0 rounded-full bg-violet-200/60 motion-safe:animate-ping" />
          <Sparkles size={16} className="relative" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-[10px] font-bold uppercase tracking-wide text-violet-600">{title}</p>
            <span className="shrink-0 rounded-md bg-white px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-slate-500 shadow-xs ring-1 ring-slate-100">
              {clock(seconds)}
            </span>
          </div>
          <p className="mt-1 text-sm font-bold text-slate-900">
            <span key={word} className="inline-block motion-safe:animate-ai-word-in">
              {word}
            </span>
            <span className="inline-block w-5 text-violet-500" aria-hidden="true">
              {dots}
            </span>
          </p>
          {detail && <p className="mt-0.5 text-[11px] leading-4 text-slate-600">{detail}</p>}
        </div>
      </div>

      <div className="mt-3">{bar}</div>
      <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] text-slate-400">
        <span>{slow ? "Taking a little longer than usual, still on it…" : `Usually takes ${typical(expectedSeconds)}`}</span>
        <span className="font-mono tabular-nums">{Math.round(progress)}%</span>
      </div>
    </div>
  );
}
