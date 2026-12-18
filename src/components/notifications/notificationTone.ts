import {
  BriefcaseBusiness,
  CalendarClock,
  FileCheck2,
  HeartHandshake,
  Megaphone,
  PartyPopper,
  Star,
  Undo2,
  type LucideIcon,
} from "lucide-react";
import type { StudentNotification } from "../../redux/api";

// How each kind of notification looks and speaks: icon, colours, motion and wording.
// Good news celebrates, a rejection is gentle, a withdrawal is plain. Used by the live
// popup (NotificationToast) and the bell list (NotificationIcon). Class names are written
// out in full so Tailwind keeps them.

export type NotificationTone = {
  icon: LucideIcon;
  /** Small label above the title. */
  eyebrow: string;
  /** One encouraging line under the message, or null. */
  note: string | null;
  /** A second, quieter action (e.g. "Browse jobs" after a rejection). */
  secondary: { label: string; to: string } | null;
  /** Bell list tile. */
  soft: string;
  /** Popup tile: gradient fill with a white icon. */
  solid: string;
  /** Pulsing ring around the popup tile, or null for none. */
  ring: string | null;
  /** Eyebrow gradient (shimmers for good news). */
  eyebrowGradient: string;
  shimmer: boolean;
  noteText: string;
  /** Icon entrance / idle motion. */
  iconMotion: string;
  /** Twinkling sparkles next to the tile. */
  sparkles: boolean;
  /** Confetti burst from the tile. */
  confetti: boolean;
};

const NEW_JOB: NotificationTone = {
  icon: BriefcaseBusiness,
  eyebrow: "New opportunity",
  note: null,
  secondary: null,
  soft: "bg-cyan-50 text-cyan-600",
  solid: "bg-gradient-to-br from-cyan-400 to-cyan-600 text-white shadow-cyan-500/40",
  ring: "border-cyan-400",
  eyebrowGradient: "from-cyan-600 via-sky-400 to-cyan-600",
  shimmer: true,
  noteText: "text-cyan-700",
  iconMotion: "motion-safe:animate-notif-wiggle",
  sparkles: true,
  confetti: false,
};

const ANNOUNCEMENT: NotificationTone = {
  icon: Megaphone,
  eyebrow: "From your placement cell",
  note: null,
  secondary: null,
  soft: "bg-indigo-50 text-indigo-600",
  solid: "bg-gradient-to-br from-indigo-400 to-indigo-600 text-white shadow-indigo-500/40",
  ring: "border-indigo-400",
  eyebrowGradient: "from-indigo-600 via-sky-400 to-indigo-600",
  shimmer: true,
  noteText: "text-indigo-700",
  iconMotion: "motion-safe:animate-notif-wiggle",
  sparkles: false,
  confetti: false,
};

const STATUS_TONES: Record<NonNullable<StudentNotification["applicationStatus"]>, NotificationTone> = {
  APPLIED: {
    icon: FileCheck2,
    eyebrow: "Application sent",
    note: "Good luck! We'll tell you the moment it moves forward.",
    secondary: null,
    soft: "bg-cyan-50 text-cyan-600",
    solid: "bg-gradient-to-br from-cyan-400 to-sky-600 text-white shadow-cyan-500/40",
    ring: null,
    eyebrowGradient: "from-cyan-700 via-sky-500 to-cyan-700",
    shimmer: false,
    noteText: "text-cyan-700",
    iconMotion: "motion-safe:animate-notif-pop",
    sparkles: false,
    confetti: false,
  },
  SHORTLISTED: {
    icon: Star,
    eyebrow: "You're moving ahead!",
    note: "Nice work. Get ready for the next round.",
    secondary: null,
    soft: "bg-violet-50 text-violet-600",
    solid: "bg-gradient-to-br from-violet-400 to-violet-600 text-white shadow-violet-500/40",
    ring: "border-violet-400",
    eyebrowGradient: "from-violet-600 via-fuchsia-400 to-violet-600",
    shimmer: true,
    noteText: "text-violet-700",
    iconMotion: "motion-safe:animate-notif-spin-pop",
    sparkles: true,
    confetti: false,
  },
  INTERVIEW: {
    icon: CalendarClock,
    eyebrow: "Get ready",
    note: "Revise the job's skills and selection rounds before the interview.",
    secondary: null,
    soft: "bg-amber-50 text-amber-600",
    solid: "bg-gradient-to-br from-amber-300 to-amber-500 text-white shadow-amber-500/40",
    ring: "border-amber-400",
    eyebrowGradient: "from-amber-600 via-orange-400 to-amber-600",
    shimmer: true,
    noteText: "text-amber-700",
    iconMotion: "motion-safe:animate-notif-tada",
    sparkles: false,
    confetti: false,
  },
  SELECTED: {
    icon: PartyPopper,
    eyebrow: "Big news!",
    note: "All your hard work paid off. Well done!",
    secondary: null,
    soft: "bg-emerald-50 text-emerald-600",
    solid: "bg-gradient-to-br from-emerald-400 to-emerald-600 text-white shadow-emerald-500/40",
    ring: "border-emerald-400",
    eyebrowGradient: "from-emerald-600 via-lime-400 to-emerald-600",
    shimmer: true,
    noteText: "text-emerald-700",
    iconMotion: "motion-safe:animate-notif-tada",
    sparkles: true,
    confetti: true,
  },
  REJECTED: {
    icon: HeartHandshake,
    eyebrow: "Not this time",
    note: "Every application is practice. New jobs that match you will show up here.",
    secondary: { label: "Browse jobs", to: "/jobs" },
    soft: "bg-rose-50 text-rose-500",
    solid: "bg-gradient-to-br from-rose-300 to-rose-500 text-white shadow-rose-400/40",
    ring: null,
    eyebrowGradient: "from-rose-500 via-rose-400 to-rose-500",
    shimmer: false,
    noteText: "text-slate-600",
    iconMotion: "motion-safe:animate-notif-sway",
    sparkles: false,
    confetti: false,
  },
  WITHDRAWN: {
    icon: Undo2,
    eyebrow: "Application update",
    note: null,
    secondary: null,
    soft: "bg-slate-100 text-slate-500",
    solid: "bg-gradient-to-br from-slate-400 to-slate-500 text-white shadow-slate-500/30",
    ring: null,
    eyebrowGradient: "from-slate-600 via-slate-400 to-slate-600",
    shimmer: false,
    noteText: "text-slate-600",
    iconMotion: "",
    sparkles: false,
    confetti: false,
  },
};

export function toneOf(notification: StudentNotification): NotificationTone {
  if (notification.type === "APPLICATION_STATUS" && notification.applicationStatus) {
    return STATUS_TONES[notification.applicationStatus];
  }
  return notification.type === "ANNOUNCEMENT" ? ANNOUNCEMENT : NEW_JOB;
}
