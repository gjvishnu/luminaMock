import { CalendarDays, Lock, UploadCloud, UsersRound } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { useUserRole } from "../context/useUserRole";
import { BulkDrivesPanel } from "./bulkUpdate/BulkDrivesPanel";
import { BulkUsersPanel } from "./bulkUpdate/BulkUsersPanel";

const TABS = [
  { key: "users", label: "Users", icon: UsersRound, description: "Create many logins at once." },
  { key: "drives", label: "Drives", icon: CalendarDays, description: "Create campus drives with their job roles." },
] as const;

type TabKey = (typeof TABS)[number]["key"];

/** Bulk Update (admin only): load users or drives from an Excel sheet. The tab is kept in the URL (?tab=drives). */
export const BulkUpdate = () => {
  const { role } = useUserRole();
  const [searchParams, setSearchParams] = useSearchParams();
  const tab: TabKey = searchParams.get("tab") === "drives" ? "drives" : "users";

  if (role !== "admin") {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center p-6 text-center">
        <Lock size={28} className="text-slate-400" />
        <p className="mt-3 text-sm font-semibold text-slate-700">Only admins can use Bulk Update.</p>
      </div>
    );
  }

  return (
    <div className="w-full space-y-4 text-slate-800">
      <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex items-center gap-3 p-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cyan-50 text-cyan-600">
            <UploadCloud size={22} strokeWidth={2} />
          </div>
          <div className="min-w-0">
            <h1 className="text-base font-bold text-gray-900 sm:text-lg">Bulk Update</h1>
            <p className="text-xs text-gray-500">Upload an Excel sheet, check and edit what was read, then load it all at once.</p>
          </div>
        </div>
        <div role="tablist" aria-label="What to upload" className="flex gap-1 border-t border-gray-100 px-3">
          {TABS.map(({ key, label, icon: Icon, description }) => {
            const selected = key === tab;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={selected}
                title={description}
                onClick={() => setSearchParams(key === "users" ? {} : { tab: key }, { replace: true })}
                className={`-mb-px flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-xs font-bold transition ${selected ? "border-cyan-500 text-cyan-600" : "border-transparent text-gray-500 hover:text-gray-700"}`}
              >
                <Icon size={15} /> {label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Both stay mounted, so switching tabs keeps an upload in progress on the other tab. */}
      <div role="tabpanel" hidden={tab !== "users"}><BulkUsersPanel /></div>
      <div role="tabpanel" hidden={tab !== "drives"}><BulkDrivesPanel /></div>
    </div>
  );
};
