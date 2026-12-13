import { useEffect, useRef, useState } from "react";
import { useUserRole } from "../../context/useUserRole";
import { authApi, useGetNotificationsQuery, useGetStudentProfileQuery, useMarkJobsSeenMutation } from "../../redux/api";
import { selectUser, useAppDispatch, useAppSelector } from "../../redux";
import { BELL_QUERY } from "./notificationHelpers";

// New jobs on the Jobs screen.
// - The "New update" badge on the sidebar's Jobs item: new matching jobs that arrived since the
//   student last opened the Jobs screen (unread.unseenJobs in the bell's cache entry, which the
//   socket keeps live, so a job that arrives later lights the badge again straight away).
// - Opening the Jobs screen clears the badge and the new jobs in the bell. Their NEW tags stay
//   for the rest of that visit, so the student can still tell which jobs are new.

/** The bell's cache entry, for students with a student record (same queries as the header). */
function useBell() {
  const { role } = useUserRole();
  const userId = useAppSelector(selectUser)?.userUuid ?? "";
  const isStudent = role === "student";
  const { data: profile } = useGetStudentProfileQuery(userId, { skip: !isStudent || !userId });
  const enabled = isStudent && Boolean(profile?.student?.id);
  const { data } = useGetNotificationsQuery(BELL_QUERY, { skip: !enabled });
  return { enabled, data: enabled ? data : undefined };
}

/** How many new jobs the student has not seen on the Jobs screen (0 for non-students). */
export function useUnseenJobs() {
  const { enabled, data } = useBell();
  return { enabled, count: data?.unread.unseenJobs ?? 0 };
}

/** Used by the Jobs screen: while it is open, new jobs are marked as seen and read, including
 * ones that arrive live, so neither the badge nor the bell shows jobs the student is looking at.
 * Returns the jobs that were new during this visit, to keep their NEW tags. */
export function useMarkJobsSeenOnView() {
  const dispatch = useAppDispatch();
  const { enabled, data } = useBell();
  const [markJobsSeen] = useMarkJobsSeenMutation();
  // Something to clear: the badge, or new jobs in the bell (which can include closed jobs).
  const waiting = (data?.unread.unseenJobs ?? 0) + (data?.unread.newJobs ?? 0);
  // Jobs that were new during this visit, remembered before they are marked, for their NEW
  // tags. Updated while rendering (React's pattern for state derived from changing data).
  const [newRoleIds, setNewRoleIds] = useState<ReadonlySet<string>>(() => new Set());
  const arrived = (data?.data ?? [])
    .filter((notification) => notification.type === "NEW_JOB" && !notification.read && notification.driveRoleId)
    .map((notification) => notification.driveRoleId as string);
  if (arrived.some((id) => !newRoleIds.has(id))) setNewRoleIds(new Set([...newRoleIds, ...arrived]));
  // A count not to retry for: the request failed, or the server answered twice in a row that
  // jobs are still waiting (for example an older server). Never loops; a new count retries.
  const stopAt = useRef<number | null>(null);
  const lastLeft = useRef<number | null>(null);
  // Also a ref: React's development mode runs effects twice on mount, before state updates.
  const inFlight = useRef(false);
  // State, not a ref: when a request ends the effect runs again, catching a job that
  // arrived while it was in flight.
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!enabled || !data || waiting === 0 || pending || inFlight.current || stopAt.current === waiting) return;
    inFlight.current = true;
    setPending(true);
    // Clear the badge and the bell at once; the server's counts replace this when it answers.
    const now = new Date().toISOString();
    const optimistic = dispatch(
      authApi.util.updateQueryData("getNotifications", BELL_QUERY, (draft) => {
        draft.unread.total -= draft.unread.newJobs;
        draft.unread.newJobs = 0;
        draft.unread.unseenJobs = 0;
        for (const notification of draft.data) {
          if (notification.type === "NEW_JOB" && !notification.read) {
            notification.read = true;
            notification.readAt = now;
          }
        }
      }),
    );
    markJobsSeen()
      .unwrap()
      .then(({ unread }) => {
        const left = unread.unseenJobs + unread.newJobs;
        stopAt.current = left > 0 && left === lastLeft.current ? left : null;
        lastLeft.current = left > 0 ? left : null;
        dispatch(
          authApi.util.updateQueryData("getNotifications", BELL_QUERY, (draft) => {
            draft.unread = unread;
          }),
        );
      })
      .catch(() => {
        stopAt.current = waiting;
        optimistic.undo();
      })
      .finally(() => {
        inFlight.current = false;
        setPending(false);
      });
  }, [enabled, data, waiting, pending, dispatch, markJobsSeen]);

  return newRoleIds;
}
