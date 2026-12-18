import { useEffect, useState } from "react";
import { LoaderCircle, Megaphone } from "lucide-react";
import { useGetNotificationsQuery, useMarkAllNotificationsReadMutation } from "../../../redux/api";
import { timeAgo } from "../../notifications/notificationHelpers";
import { getApiErrorMessage } from "../../formHelpers";
import { PageHeader } from "../shared/PageHeader";

const PAGE_SIZE = 50;

// Announcements the placement cell sent this student in the app. The socket refreshes the
// list, so a new one appears here live. Opening the screen marks them as read, which clears
// them from the bell; their "New" tags stay for the rest of the visit.
export function StudentAnnouncements() {
  const { data, isLoading, isError, error, refetch } = useGetNotificationsQuery({ type: "ANNOUNCEMENT", pageSize: PAGE_SIZE });
  const [markAllRead] = useMarkAllNotificationsReadMutation();
  const announcements = [...(data?.data ?? [])].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const unreadIds = announcements.filter(({ read }) => !read).map(({ id }) => id);
  const [newIds, setNewIds] = useState<ReadonlySet<string>>(() => new Set());
  if (unreadIds.some((id) => !newIds.has(id))) setNewIds(new Set([...newIds, ...unreadIds]));

  // Runs once per set of unread announcements, so a failed request is never retried in a loop.
  const unreadKey = unreadIds.join();
  useEffect(() => {
    if (unreadKey) void markAllRead("ANNOUNCEMENT");
  }, [unreadKey, markAllRead]);

  return (
    <div className="space-y-4 pb-5">
      <PageHeader title="Announcements" description="Important updates from your placement cell." />

      {isLoading ? (
        <p className="flex items-center justify-center gap-2 py-12 text-xs text-slate-500">
          <LoaderCircle size={15} className="animate-spin" /> Loading announcements…
        </p>
      ) : isError && !data ? (
        <div className="rounded-xl border border-slate-200 bg-white px-4 py-10 text-center shadow-sm">
          <p className="text-xs font-semibold text-slate-700">{getApiErrorMessage(error, "Couldn't load announcements.")}</p>
          <button type="button" onClick={() => void refetch()} className="mt-2 text-xs font-semibold text-cyan-600 hover:text-cyan-800">
            Try again
          </button>
        </div>
      ) : announcements.length === 0 ? (
        <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-white px-4 py-12 text-center shadow-sm">
          <span className="flex h-11 w-11 items-center justify-center rounded-full bg-slate-100 text-slate-400">
            <Megaphone size={19} />
          </span>
          <p className="mt-3 text-sm font-semibold text-slate-700">No announcements yet</p>
          <p className="mt-1 text-xs text-slate-500">Updates from your placement cell will show up here.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {announcements.map((announcement) => (
            <section key={announcement.id} className="flex gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cyan-50 text-cyan-500">
                <Megaphone size={18} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="min-w-0 break-words text-sm font-bold text-slate-800">
                    {announcement.title}
                    {newIds.has(announcement.id) && (
                      <span className="ml-2 rounded-full bg-red-50 px-1.5 py-0.5 align-middle text-[9px] font-semibold text-red-600 ring-1 ring-red-200">New</span>
                    )}
                  </h2>
                  <span className="text-[10px] text-slate-500" title={new Date(announcement.createdAt).toLocaleString()}>
                    {timeAgo(announcement.createdAt)}
                  </span>
                </div>
                <p className="mt-1 whitespace-pre-line break-words text-xs leading-5 text-slate-600">{announcement.message}</p>
              </div>
            </section>
          ))}
          {data && data.pagination.total > announcements.length && (
            <p className="text-center text-[11px] text-slate-400">Showing {announcements.length} of {data.pagination.total} announcements.</p>
          )}
        </div>
      )}
    </div>
  );
}
