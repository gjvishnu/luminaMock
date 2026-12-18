import { Bell, BellOff, CheckCheck, LoaderCircle } from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  type StudentNotification,
  useGetNotificationsQuery,
  useMarkAllNotificationsReadMutation,
  useMarkNotificationReadMutation,
} from "../../redux/api";
import { BELL_QUERY, notificationLink, timeAgo } from "./notificationHelpers";
import { NotificationIcon } from "./notificationUi";

// The student's bell: unread badge and dropdown, in three sections.
// - Announcements: read when the student opens the Announcements screen, or with "Mark all as read".
// - New jobs for you: read when the student opens the Jobs screen or the job.
// - Application updates: read when clicked, or with "Mark all as read".

export function NotificationBell({ open, onToggle, onClose }: { open: boolean; onToggle: () => void; onClose: () => void }) {
  const navigate = useNavigate();
  const { data, isLoading, isError, refetch } = useGetNotificationsQuery(BELL_QUERY);
  const [markRead] = useMarkNotificationReadMutation();
  const [markAllRead, { isLoading: markingAll }] = useMarkAllNotificationsReadMutation();

  const unread = data?.unread.total ?? 0;
  const jobs = data?.data.filter((notification) => notification.type === "NEW_JOB") ?? [];
  const announcements = data?.data.filter((notification) => notification.type === "ANNOUNCEMENT") ?? [];
  const updates = data?.data.filter((notification) => notification.type === "APPLICATION_STATUS") ?? [];

  const openNotification = (notification: StudentNotification) => {
    onClose();
    if (notification.type === "APPLICATION_STATUS" && !notification.read) void markRead(notification.id);
    navigate(notificationLink(notification));
  };

  return (
    <div className="relative">
      <button
        type="button"
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={onToggle}
        className="relative rounded-full p-2 text-gray-600 transition hover:bg-gray-100"
      >
        <Bell size={21} strokeWidth={1.8} />
        {unread > 0 && (
          <span className="absolute right-0.5 top-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          // Phones: pinned to the screen edges (the avatar sits right of the bell, so a panel
          // anchored to the bell would run off the left edge). Larger screens: under the bell.
          className="fixed inset-x-3 top-[4.5rem] z-50 flex max-h-[min(32rem,calc(100dvh-6rem))] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[23rem]"
          role="dialog"
          aria-label="Notifications"
        >
          <div className="flex items-center justify-between border-b border-slate-100 px-3 py-2.5">
            <p className="text-xs font-semibold text-gray-900">Notifications</p>
            {unread > 0 && <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-semibold text-rose-600">{unread} unread</span>}
          </div>

          <div className="overflow-y-auto">
            {isLoading ? (
              <p className="flex items-center justify-center gap-2 px-4 py-8 text-xs text-gray-500">
                <LoaderCircle size={14} className="animate-spin" /> Loading notifications…
              </p>
            ) : isError || !data ? (
              <div className="px-4 py-6 text-center">
                <p className="text-xs font-semibold text-gray-700">Couldn't load notifications</p>
                <button type="button" onClick={() => void refetch()} className="mt-2 text-[11px] font-semibold text-cyan-600 hover:text-cyan-800">
                  Try again
                </button>
              </div>
            ) : data.data.length === 0 ? (
              <div className="flex flex-col items-center px-4 py-6 text-center">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                  <BellOff size={18} />
                </span>
                <p className="mt-2 text-xs font-semibold text-gray-700">No notifications yet</p>
                <p className="mt-1 text-[11px] text-gray-500">Announcements, new jobs that match your profile and updates on your applications will show up here.</p>
              </div>
            ) : (
              <>
                {announcements.length > 0 && (
                  <Section
                    title="Announcements"
                    action={<MarkAllRead disabled={markingAll || data.unread.announcements === 0} onClick={() => void markAllRead("ANNOUNCEMENT")} />}
                  >
                    {announcements.map((notification) => (
                      <Item key={notification.id} notification={notification} onOpen={() => openNotification(notification)} />
                    ))}
                  </Section>
                )}
                {jobs.length > 0 && (
                  <Section title="New jobs for you" hint={data.unread.newJobs > 0 ? "Opening Jobs clears these" : undefined}>
                    {jobs.map((notification) => (
                      <Item key={notification.id} notification={notification} onOpen={() => openNotification(notification)} />
                    ))}
                  </Section>
                )}
                {updates.length > 0 && (
                  <Section
                    title="Application updates"
                    action={<MarkAllRead disabled={markingAll || data.unread.updates === 0} onClick={() => void markAllRead("APPLICATION_STATUS")} />}
                  >
                    {updates.map((notification) => (
                      <Item key={notification.id} notification={notification} onOpen={() => openNotification(notification)} />
                    ))}
                  </Section>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function MarkAllRead({ disabled, onClick }: { disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex items-center gap-1 text-[10px] font-semibold text-cyan-600 transition hover:text-cyan-800 disabled:cursor-not-allowed disabled:text-gray-300"
    >
      <CheckCheck size={12} /> Mark all as read
    </button>
  );
}

function Section({ title, hint, action, children }: { title: string; hint?: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="border-b border-slate-100 last:border-0">
      <div className="flex items-center justify-between gap-2 bg-slate-50/70 px-3 py-1.5">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
          {title}
          {hint && <span className="ml-1.5 font-medium normal-case tracking-normal text-slate-400">· {hint}</span>}
        </p>
        {action}
      </div>
      <ul>{children}</ul>
    </section>
  );
}

function Item({ notification, onOpen }: { notification: StudentNotification; onOpen: () => void }) {
  return (
    <li>
      <button
        type="button"
        onClick={onOpen}
        className={`flex w-full items-start gap-2.5 px-3 py-2.5 text-left transition hover:bg-slate-50 ${notification.read ? "" : "bg-cyan-50/40"}`}
      >
        <NotificationIcon notification={notification} />
        <span className="min-w-0 flex-1">
          <span className="flex items-start justify-between gap-2">
            <span className={`text-xs leading-4 ${notification.read ? "font-medium text-slate-700" : "font-semibold text-slate-900"}`}>{notification.title}</span>
            {!notification.read && <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-cyan-500" aria-label="Unread" />}
          </span>
          <span className="mt-0.5 line-clamp-2 text-[11px] leading-4 text-slate-500">{notification.message}</span>
          <span className="mt-1 block text-[10px] text-slate-400">{timeAgo(notification.createdAt)}</span>
        </span>
      </button>
    </li>
  );
}
