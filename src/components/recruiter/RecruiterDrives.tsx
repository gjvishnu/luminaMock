import { useState } from "react";
import { CalendarDays, Search, SearchX } from "lucide-react";
import { type DriveStatus, useGetRecruiterDashboardQuery } from "../../redux/api";
import { EmptyState, LoadingState } from "../feedback/DataStates";
import { PageHeader } from "../student/shared/PageHeader";
import { DRIVE_STATUS_LABELS, formatDate, plural } from "./recruiterFormat";
import { DriveCard, RecruiterLoadError } from "./recruiterUi";

const STATUS_FILTERS: DriveStatus[] = ["UPCOMING", "ONGOING", "COMPLETED", "CANCELLED"];

// Every job drive the company has posted, with search and a status filter.
export function RecruiterDrives() {
  const { data, isLoading, isFetching, error, refetch } = useGetRecruiterDashboardQuery(undefined, { refetchOnMountOrArgChange: true });
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<DriveStatus | "">("");

  const query = search.trim().toLowerCase();
  const drives = (data?.drives ?? []).filter((drive) =>
    (!status || drive.status === status) &&
    (!query || [drive.venue, formatDate(drive.driveDate), ...drive.roles.map((role) => role.jobRole)].some((text) => text.toLowerCase().includes(query))),
  );
  const hasFilters = Boolean(query || status);

  return (
    <div className="space-y-5 pb-5 text-slate-800">
      <PageHeader
        title="Job Drives"
        description={data ? `All job drives posted for ${data.company.name}, with the applicants for each role.` : "All job drives posted for your company."}
      />

      <div className="flex flex-col gap-3 rounded-xl border border-gray-200 bg-white p-3 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <label className="relative w-full sm:max-w-xs">
          <span className="sr-only">Search job drives</span>
          <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by role, venue or date"
            className="h-9 w-full rounded-lg border border-gray-200 pl-9 pr-3 text-xs outline-none placeholder:text-gray-400 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-100"
          />
        </label>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by drive status">
          {[{ value: "" as const, label: "All" }, ...STATUS_FILTERS.map((value) => ({ value, label: DRIVE_STATUS_LABELS[value] }))].map((option) => (
            <button
              key={option.value || "all"}
              type="button"
              aria-pressed={status === option.value}
              onClick={() => setStatus(option.value)}
              className={`rounded-lg px-3 py-1.5 text-[11px] font-semibold transition ${status === option.value ? "bg-cyan-500 text-white shadow-sm" : "border border-gray-200 text-gray-600 hover:bg-gray-50"}`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <LoadingState label="Loading job drives..." />
      ) : error && !data ? (
        <RecruiterLoadError error={error} fallback="We couldn't load your job drives. Please try again." onRetry={() => void refetch()} retrying={isFetching} />
      ) : drives.length === 0 ? (
        <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
          {hasFilters ? (
            <EmptyState
              icon={SearchX}
              title="No job drives match"
              description="Try a different search or status."
              action={{ label: "Clear filters", onClick: () => { setSearch(""); setStatus(""); } }}
            />
          ) : (
            <EmptyState
              icon={CalendarDays}
              title="No job drives yet"
              description={`Job drives the placement team posts for ${data?.company.name ?? "your company"} will appear here.`}
            />
          )}
        </div>
      ) : (
        <>
          <p className="text-[11px] text-gray-500">{plural(drives.length, "job drive")}{hasFilters && data ? ` of ${data.drives.length}` : ""}</p>
          <div className="space-y-4">
            {drives.map((drive) => <DriveCard key={drive.id} drive={drive} />)}
          </div>
        </>
      )}
    </div>
  );
}
