import type { StudentNotification } from "../../redux/api";
import { toneOf } from "./notificationTone";

// The tinted icon tile for the bell list. The live popup draws its own animated tile.
export function NotificationIcon({ notification }: { notification: StudentNotification }) {
  const tone = toneOf(notification);
  const Icon = tone.icon;
  return (
    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${tone.soft}`}>
      <Icon size={16} />
    </span>
  );
}
