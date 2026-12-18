import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "material-react-toastify";
import { io } from "socket.io-client";
import { API_BASE_URL, authApi, type NotificationUnread, type StudentNotification } from "../../redux/api";
import { selectAccessToken } from "../../redux/authSlice";
import { useAppDispatch, useAppSelector } from "../../redux";
import { BELL_QUERY, notificationLink } from "./notificationHelpers";
import { NotificationToast } from "./NotificationToast";

// Live student notifications over Socket.IO (backend: realtime/socket.js).
//   notification:new     a new notification: show a toast and refresh the bell, jobs and applications
//   notification:changed some were marked as read (e.g. in another tab): refresh the bell and jobs
// Everything is also saved on the server, so a missed event is caught up on the next fetch.

type NewEvent = { notification: StudentNotification; unread: NotificationUnread };

export function useNotificationSocket(enabled: boolean) {
  const token = useAppSelector(selectAccessToken);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  useEffect(() => {
    if (!enabled || !token) return;

    const socket = io(API_BASE_URL || window.location.origin, { auth: { token } });
    const refresh = (withApplications: boolean) =>
      dispatch(
        authApi.util.invalidateTags([
          { type: "Notifications", id: "LIST" },
          { type: "Jobs", id: "LIST" },
          ...(withApplications ? [{ type: "Applications" as const, id: "LIST" }] : []),
        ]),
      );

    // The event carries the new unread counts: show them on the badge (and the new item in
    // the list) at once, then refetch in the background to be exact.
    const patchBell = (unread: NotificationUnread, added?: StudentNotification) =>
      dispatch(
        authApi.util.updateQueryData("getNotifications", BELL_QUERY, (draft) => {
          draft.unread = unread;
          if (added && !draft.data.some(({ id }) => id === added.id)) draft.data.unshift(added);
        }),
      );

    socket.on("notification:new", ({ notification, unread }: NewEvent) => {
      patchBell(unread, notification);
      refresh(notification.type === "APPLICATION_STATUS");
      toast(
        ({ closeToast }) => (
          <NotificationToast
            notification={notification}
            onClose={closeToast}
            onOpen={() => {
              closeToast();
              // A job is cleared by opening it, and an announcement by the Announcements screen;
              // an application update by opening it here.
              if (notification.type === "APPLICATION_STATUS") {
                void dispatch(authApi.endpoints.markNotificationRead.initiate(notification.id));
              }
              navigate(notificationLink(notification));
            }}
            onNavigate={(to) => {
              closeToast();
              navigate(to);
            }}
          />
        ),
        {
          className: "lumina-notification-toast",
          autoClose: 8000,
          icon: false,
          closeButton: false,
          hideProgressBar: true,
          // Only the card's own buttons act: clicking its text neither opens nor dismisses it.
          closeOnClick: false,
        },
      );
    });
    socket.on("notification:changed", ({ unread }: { unread: NotificationUnread }) => {
      patchBell(unread);
      refresh(false);
    });
    // After a reconnect, catch up on anything sent while the connection was down.
    socket.io.on("reconnect", () => refresh(true));

    return () => {
      socket.disconnect();
    };
  }, [enabled, token, dispatch, navigate]);
}
