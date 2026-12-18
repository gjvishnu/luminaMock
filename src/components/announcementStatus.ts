import type { AnnouncementStatus } from "../redux/api";

/** Tag label and colors for an announcement's status, shared by the Announcements screen and the dashboard. */
export const ANNOUNCEMENT_STATUS_STYLES: Record<AnnouncementStatus, { label: string; className: string }> = {
  DRAFT: { label: "Draft", className: "bg-slate-100 text-slate-600 ring-slate-200" },
  SENT: { label: "Sent", className: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  PARTIAL: { label: "Partly sent", className: "bg-amber-50 text-amber-700 ring-amber-200" },
  FAILED: { label: "Failed", className: "bg-rose-50 text-rose-700 ring-rose-200" },
};
