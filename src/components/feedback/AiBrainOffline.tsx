import { Brain, RefreshCw, ZapOff } from "lucide-react";

/**
 * Animated "AI out of service" brain: it flickers like a faulty bulb, dozes, lets out a
 * "z", and a signal ring fades out around it. Animations are skipped for users who prefer
 * reduced motion (keyframes live in index.css).
 *
 * - `xs`: inline, for status chips
 * - `sm`: for banners
 * - `md`: for full fallbacks (same size as the ErrorState icon)
 */
const SIZES = {
  xs: { box: "h-3.5 w-3.5", icon: 13, badge: 0, zzz: "" },
  sm: { box: "h-9 w-9", icon: 18, badge: 9, zzz: "-top-1.5 right-0 text-[9px]" },
  md: { box: "h-14 w-14", icon: 26, badge: 11, zzz: "-top-2 right-0.5 text-[11px]" },
} as const;

export function AiBrainOffline({
  size = "md",
  className = "",
}: {
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const s = SIZES[size];

  if (size === "xs") {
    return (
      <span className={`inline-flex shrink-0 text-violet-400 ${s.box} ${className}`} aria-hidden="true">
        <Brain size={s.icon} className="motion-safe:animate-ai-flicker" />
      </span>
    );
  }

  return (
    <span className={`relative inline-flex shrink-0 items-center justify-center ${s.box} ${className}`} aria-hidden="true">
      <span className="absolute inset-0 rounded-full border-2 border-violet-200 opacity-0 motion-safe:animate-ai-signal" />
      <span className="relative flex h-full w-full items-center justify-center rounded-full bg-violet-50 text-violet-400 ring-4 ring-violet-50/60">
        <span className="inline-flex motion-safe:animate-ai-doze">
          <Brain size={s.icon} className="motion-safe:animate-ai-flicker" />
        </span>
      </span>
      <span className={`absolute font-bold text-violet-300 opacity-0 motion-safe:animate-ai-zzz motion-reduce:opacity-100 ${s.zzz}`}>z</span>
      <span className="absolute -bottom-0.5 -right-0.5 flex items-center justify-center rounded-full bg-white p-0.5 text-rose-500 shadow-sm ring-1 ring-rose-100">
        <ZapOff size={s.badge} strokeWidth={2.5} />
      </span>
    </span>
  );
}

const timeOf = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit", hour12: true });

/** Banner for when the AI model is out of service but the page can still show facts. */
export function AiOfflineBanner({
  title = "Lumina AI is out of service",
  message,
  retryAt,
  error,
  onRetry,
  retrying,
  compact = false,
}: {
  title?: string;
  message: string;
  retryAt: string | null;
  error?: string | null;
  onRetry: () => void;
  retrying: boolean;
  compact?: boolean;
}) {
  return (
    <div role="status" className={`flex items-center gap-3 rounded-lg border border-violet-100 bg-gradient-to-r from-violet-50/80 to-white ${compact ? "px-3 py-2" : "p-3"}`} title={error ?? undefined}>
      <AiBrainOffline size="sm" />
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-semibold text-slate-800 sm:text-xs">{title}</p>
        <p className="mt-0.5 text-[10px] leading-4 text-slate-500 sm:text-[11px]">
          {message}
          {retryAt && ` Retrying automatically at ${timeOf(retryAt)}.`}
        </p>
      </div>
      <button
        type="button"
        onClick={onRetry}
        disabled={retrying}
        className="inline-flex shrink-0 items-center gap-1 rounded-md border border-violet-200 bg-white px-2 py-1 text-[10px] font-semibold text-violet-700 transition hover:bg-violet-50 disabled:cursor-wait disabled:opacity-60"
      >
        <RefreshCw size={11} className={retrying ? "animate-spin" : ""} />
        {retrying ? "Trying…" : "Try now"}
      </button>
    </div>
  );
}

/** Small "Offline" chip for card headers. */
export function AiOfflineChip({ title }: { title?: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-1.5 py-0.5 text-[9px] font-semibold text-rose-600 sm:text-[10px]" title={title}>
      <AiBrainOffline size="xs" className="text-rose-400" /> Offline
    </span>
  );
}
