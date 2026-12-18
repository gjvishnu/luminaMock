import { Announcements } from "./announcements";
import { StudentAnnouncements } from "./student/misc/StudentAnnouncements";
import { HandCursorScreen } from "./HandCursorScreen";
import { useUserRole } from "../context/useUserRole";

export function AnnouncementsRoute() {
  const { role } = useUserRole();

  return role === "student" ? (
    <HandCursorScreen>
      <StudentAnnouncements />
    </HandCursorScreen>
  ) : (
    <Announcements />
  );
}
