import { ArrowRight, Bird, Mail, Sparkle, X } from "lucide-react";
import type { StudentNotification } from "../../redux/api";
import { type NotificationTone, toneOf } from "./notificationTone";

// The live notification popup: a white card whose icon, colours, motion and wording follow
// the news (see notificationTone.ts). Rendered inside a toast whose own frame is removed
// (.lumina-notification-toast in index.css). Motion only runs for motion-safe users.

/** A sparrow carrying an envelope: swoops into the card's bottom-right corner, then hovers. */
function Messenger() {
  return (
    <span aria-hidden="true" className="pointer-events-none absolute bottom-3 right-3.5 motion-safe:animate-notif-fly-in">
      <span className="relative block h-10 w-11 motion-safe:animate-notif-float">
        <Bird size={26} strokeWidth={2} className="absolute left-0 top-0 origin-bottom text-cyan-500 motion-safe:animate-notif-flap" />
        <span className="absolute bottom-0 right-0 flex h-[18px] w-[22px] -rotate-12 items-center justify-center rounded-md bg-amber-50 text-amber-500 shadow-sm ring-1 ring-amber-200">
          <Mail size={13} strokeWidth={2.2} />
        </span>
      </span>
    </span>
  );
}

const ACTION_LABELS: Record<StudentNotification["type"], string> = {
  NEW_JOB: "View job",
  APPLICATION_STATUS: "View my applications",
  ANNOUNCEMENT: "Read announcement",
};

// Confetti pieces for "selected": direction, spin, colour and shape.
const CONFETTI = [
  { tx: "-34px", ty: "-30px", rot: "-140deg", color: "bg-emerald-400", shape: "h-1.5 w-1.5 rounded-full" },
  { tx: "30px", ty: "-34px", rot: "160deg", color: "bg-amber-400", shape: "h-2 w-1 rounded-sm" },
  { tx: "40px", ty: "-4px", rot: "220deg", color: "bg-cyan-400", shape: "h-1.5 w-1.5 rounded-full" },
  { tx: "-40px", ty: "2px", rot: "-200deg", color: "bg-violet-400", shape: "h-2 w-1 rounded-sm" },
  { tx: "-22px", ty: "34px", rot: "120deg", color: "bg-rose-400", shape: "h-1.5 w-1.5 rounded-full" },
  { tx: "26px", ty: "30px", rot: "-160deg", color: "bg-lime-400", shape: "h-2 w-1 rounded-sm" },
  { tx: "2px", ty: "-42px", rot: "90deg", color: "bg-sky-400", shape: "h-1.5 w-1.5 rounded-full" },
  { tx: "6px", ty: "40px", rot: "-90deg", color: "bg-emerald-300", shape: "h-2 w-1 rounded-sm" },
];

function ToneIcon({ tone }: { tone: NotificationTone }) {
  const Icon = tone.icon;
  return (
    <span className="relative flex h-11 w-11 shrink-0 items-center justify-center" aria-hidden="true">
      {tone.ring && <span className={`absolute inset-0 rounded-xl border-2 opacity-0 motion-safe:animate-notif-ring ${tone.ring}`} />}
      {tone.confetti &&
        CONFETTI.map((piece, index) => (
          <span
            key={index}
            className={`absolute left-1/2 top-1/2 -ml-0.5 -mt-0.5 opacity-0 motion-safe:animate-notif-burst ${piece.color} ${piece.shape}`}
            style={{ "--notif-tx": piece.tx, "--notif-ty": piece.ty, "--notif-rot": piece.rot } as React.CSSProperties}
          />
        ))}
      <span
        className={`relative flex h-11 w-11 items-center justify-center rounded-xl shadow-lg ring-1 ring-white/60 transition-transform duration-300 group-hover:scale-105 group-hover:-rotate-3 ${tone.solid}`}
      >
        <span className={`inline-flex ${tone.iconMotion}`}>
          <Icon size={21} strokeWidth={2.2} />
        </span>
      </span>
      {tone.sparkles && (
        <>
          <Sparkle size={11} className="absolute -right-1.5 -top-1.5 fill-amber-300 text-amber-400 motion-safe:animate-notif-twinkle" />
          <Sparkle size={8} className="absolute -bottom-1 -left-1.5 fill-white text-cyan-300 motion-safe:animate-notif-twinkle [animation-delay:0.6s]" />
        </>
      )}
    </span>
  );
}

export function NotificationToast({
  notification,
  onOpen,
  onNavigate,
  onClose,
}: {
  notification: StudentNotification;
  /** The main action: open the job, the applications list or the announcements. */
  onOpen: () => void;
  /** Go somewhere else (the tone's secondary action) and close the popup. */
  onNavigate: (to: string) => void;
  onClose: () => void;
}) {
  const tone = toneOf(notification);
  const actionLabel = ACTION_LABELS[notification.type];

  return (
    <div
      role="status"
      className="group relative w-full overflow-hidden rounded-2xl border border-slate-100 bg-white px-4 py-4 shadow-[0_12px_40px_-10px_rgba(14,116,144,0.38)] ring-1 ring-slate-900/5 transition duration-300 hover:-translate-y-0.5 hover:shadow-[0_18px_48px_-12px_rgba(14,116,144,0.45)]"
    >
      <Messenger />

      <button
        type="button"
        onClick={onClose}
        aria-label="Dismiss notification"
        className="absolute right-2.5 top-2.5 z-10 rounded-lg p-1 text-cyan-600/80 transition hover:rotate-90 hover:bg-slate-100 hover:text-cyan-700"
      >
        <X size={17} strokeWidth={2.5} />
      </button>

      <div className="relative flex items-start gap-3.5 pr-6">
        <ToneIcon tone={tone} />
        <div className="min-w-0 motion-safe:animate-notif-enter">
          <p
            className={`bg-gradient-to-r bg-[length:200%_100%] bg-clip-text text-[10px] font-extrabold uppercase tracking-[0.14em] text-transparent ${tone.eyebrowGradient} ${tone.shimmer ? "motion-safe:animate-notif-shimmer" : ""}`}
          >
            {tone.eyebrow}
          </p>
          <p className="mt-0.5 text-sm font-bold leading-5 text-slate-900">{notification.title}</p>
          <p className="mt-1 line-clamp-3 text-xs leading-5 text-slate-600">{notification.message}</p>
          {tone.note && <p className={`mt-1.5 text-[11px] font-medium leading-4 ${tone.noteText}`}>{tone.note}</p>}
          <div className="mt-3 flex flex-wrap items-center gap-2 pr-5">
            <button
              type="button"
              onClick={onOpen}
              className="group/btn inline-flex items-center whitespace-nowrap gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-white shadow-md shadow-cyan-500/30 transition hover:bg-cyan-600 hover:shadow-cyan-600/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 active:scale-[0.97]"
            >
              {actionLabel}
              <ArrowRight size={13} className="transition-transform group-hover/btn:translate-x-0.5" />
            </button>
            {tone.secondary && (
              <button
                type="button"
                onClick={() => onNavigate(tone.secondary!.to)}
                className="inline-flex items-center rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-cyan-700 transition hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 active:scale-[0.97]"
              >
                {tone.secondary.label}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
