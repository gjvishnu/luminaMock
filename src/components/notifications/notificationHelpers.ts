import type { StudentNotification } from "../../redux/api";

/** The bell's list query. The socket patches this cache entry, so both must use the same args. */
export const BELL_QUERY = { pageSize: 30 } as const;

/** Where a notification leads: the job, the Announcements screen, or the student's
 * applications list (which shows the live status). The single-application route still reads mock data, so it is not used. */
export function notificationLink(notification: StudentNotification) {
  if (notification.type === "APPLICATION_STATUS") return "/applications";
  if (notification.type === "ANNOUNCEMENT") return "/announcements";
  return notification.driveRoleId ? `/jobs/${notification.driveRoleId}` : "/jobs";
}

/** "just now", "5m ago", "3h ago", "2d ago", or the date. */
export function timeAgo(iso: string) {
  const seconds = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (seconds < 60) return "just now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  if (seconds < 7 * 86400) return `${Math.floor(seconds / 86400)}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: "2-digit", month: "short", year: "numeric" });
}
