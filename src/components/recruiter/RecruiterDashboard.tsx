import { BriefcaseBusiness, CalendarDays, ClipboardList, ShieldCheck, UserCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { useGetRecruiterDashboardQuery } from "../../redux/api";
import { EmptyState, LoadingState } from "../feedback/DataStates";
import { PageHeader } from "../student/shared/PageHeader";
import { DriveCard, MetricCard, StatusBreakdownBar, RecruiterLoadError } from "./recruiterUi";
import { plural } from "./recruiterFormat";

const RECENT_DRIVES = 3;

export function RecruiterDashboard() {
  const { data, isLoading, isFetching, error, refetch } = useGetRecruiterDashboardQuery(undefined, { refetchOnMountOrArgChange: true });
  const summary = data?.summary;

  if (error && !data) {
    return (
      <div className="space-y-5 pb-5">
        <PageHeader title="Recruiter Dashboard" description="Your company's job drives and applicants." />
        <RecruiterLoadError error={error} fallback="We couldn't load your dashboard. Please try again." onRetry={() => void refetch()} retrying={isFetching} />
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-5 text-slate-800">
      <PageHeader
        title="Recruiter Dashboard"
        description={data ? `Job drives and applicants for ${data.company.name}.` : "Your company's job drives and applicants."}
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        <MetricCard label="Job Drives" value={summary?.drives} hint={summary ? `${summary.activeDrives} upcoming or ongoing` : undefined} icon={CalendarDays} tone="cyan" loading={isLoading} />
        <MetricCard label="Job Roles" value={summary?.roles} icon={BriefcaseBusiness} tone="blue" loading={isLoading} />
        <MetricCard label="Applications" value={summary?.applications} icon={ClipboardList} tone="violet" loading={isLoading} />
        <MetricCard label="Shortlisted" value={summary?.statusCounts.SHORTLISTED} icon={UserCheck} tone="amber" loading={isLoading} />
        <MetricCard label="Selected" value={summary?.statusCounts.SELECTED} icon={ShieldCheck} tone="emerald" loading={isLoading} />
      </div>

      <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-gray-900">Application Status</h2>
            <p className="mt-0.5 text-[11px] text-gray-500">Every application to your company's job roles.</p>
          </div>
          {summary && <span className="text-xs font-semibold text-gray-500">{plural(summary.applications, "application")}</span>}
        </div>
        {isLoading || !summary ? (
          <span className="block h-2.5 w-full animate-pulse rounded-full bg-gray-100" />
        ) : (
          <StatusBreakdownBar counts={summary.statusCounts} total={summary.applications} />
        )}
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-gray-900">Recent Job Drives</h2>
            <p className="mt-0.5 text-[11px] text-gray-500">Open a job role to see its applicants.</p>
          </div>
          {data && data.drives.length > RECENT_DRIVES && (
            <Link to="/recruiter/drives" className="text-xs font-semibold text-cyan-600 hover:text-cyan-700">View all ({data.drives.length})</Link>
          )}
        </div>

        {isLoading ? (
          <LoadingState label="Loading job drives..." />
        ) : !data || data.drives.length === 0 ? (
          <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
            <EmptyState
              icon={CalendarDays}
              title="No job drives yet"
              description={`Job drives the placement team posts for ${data?.company.name ?? "your company"} will appear here.`}
            />
          </div>
        ) : (
          <div className="space-y-4">
            {data.drives.slice(0, RECENT_DRIVES).map((drive) => <DriveCard key={drive.id} drive={drive} />)}
          </div>
        )}
      </section>
    </div>
  );
}
