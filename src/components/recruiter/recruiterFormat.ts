import type { DriveStatus, RecruiterApplicationStatus, RecruiterStatusUpdate } from "../../redux/api";

// Labels and colours shared by the recruiter screens. They match the placement officer
// screens (Track & Update Status), so a status looks the same everywhere.

export const APPLICATION_STATUSES: RecruiterApplicationStatus[] = ["APPLIED", "SHORTLISTED", "INTERVIEW", "SELECTED", "REJECTED"];

export const APPLICATION_STATUS_LABELS: Record<RecruiterApplicationStatus, string> = {
  APPLIED: "Applied",
  SHORTLISTED: "Shortlisted",
  INTERVIEW: "Interview",
  SELECTED: "Selected",
  REJECTED: "Rejected",
};

export const APPLICATION_STATUS_STYLES: Record<RecruiterApplicationStatus, string> = {
  APPLIED: "bg-slate-100 text-slate-600",
  SHORTLISTED: "bg-cyan-50 text-cyan-700",
  INTERVIEW: "bg-blue-50 text-blue-600",
  SELECTED: "bg-emerald-50 text-emerald-600",
  REJECTED: "bg-rose-50 text-rose-600",
};

/** Bar colours for the status breakdowns. */
export const APPLICATION_STATUS_BARS: Record<RecruiterApplicationStatus, string> = {
  APPLIED: "bg-slate-300",
  SHORTLISTED: "bg-cyan-500",
  INTERVIEW: "bg-blue-500",
  SELECTED: "bg-emerald-500",
  REJECTED: "bg-rose-400",
};

/** What a recruiter can set, with the action wording. */
export const RECRUITER_ACTIONS: { status: RecruiterStatusUpdate; label: string }[] = [
  { status: "SHORTLISTED", label: "Shortlist" },
  { status: "SELECTED", label: "Select" },
  { status: "REJECTED", label: "Reject" },
];

export const DRIVE_STATUS_LABELS: Record<DriveStatus, string> = {
  DRAFT: "Draft",
  UPCOMING: "Upcoming",
  ONGOING: "Ongoing",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

export const DRIVE_STATUS_STYLES: Record<DriveStatus, string> = {
  DRAFT: "bg-slate-100 text-slate-600",
  UPCOMING: "bg-cyan-50 text-cyan-600",
  ONGOING: "bg-amber-50 text-amber-600",
  COMPLETED: "bg-emerald-50 text-emerald-600",
  CANCELLED: "bg-rose-50 text-rose-600",
};

const dateFormat = new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
const dateTimeFormat = new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" });

/** A date-only value (drive date, internship dates): shown as saved, in UTC. */
export const formatDate = (value: string | null | undefined) => (value ? dateFormat.format(new Date(value)) : "—");

/** A moment in time (applied on, updated): shown in the viewer's time zone. */
export const formatDay = (value: string | null | undefined) => (value ? dateTimeFormat.format(new Date(value)) : "—");

/** "FULL_TIME" -> "Full Time" */
export const formatJobType = (value: string) =>
  value.toLowerCase().split("_").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");

/** "Priya Nair" -> "PN" */
export const initialsOf = (name: string | null | undefined) => {
  const words = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  return (words.length === 1 ? words[0].slice(0, 2) : words[0][0] + words[1][0]).toUpperCase();
};

export const plural = (count: number, word: string) => `${count.toLocaleString("en-IN")} ${word}${count === 1 ? "" : "s"}`;
