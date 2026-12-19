import { useState } from "react";
import { ArrowLeft, Building2, CalendarDays, Clock3, FileText, GraduationCap, MapPin, Search, SearchX, Users, X } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import {
  type RecruiterApplicant,
  type RecruiterApplicantGroup,
  type RecruiterApplicationStatus,
  useGetRecruiterRoleApplicantsQuery,
} from "../../redux/api";
import { EmptyState, LoadingState } from "../feedback/DataStates";
import { JdDocumentButton } from "../student/shared/JdDocumentButton";
import {
  APPLICATION_STATUSES,
  APPLICATION_STATUS_LABELS,
  formatDate,
  formatDay,
  formatJobType,
  initialsOf,
  plural,
} from "./recruiterFormat";
import { ApplicationStatusActions, ApplicationStatusBadge, DriveStatusBadge, RecruiterLoadError } from "./recruiterUi";

// Filter keys: a department id or batch year, or NONE for "No department" / "Not added".
const NONE = "none";
const departmentKey = (applicant: RecruiterApplicant) => applicant.student.department?.id ?? NONE;
const batchKey = (applicant: RecruiterApplicant) => (applicant.student.batch === null ? NONE : String(applicant.student.batch));

// One job role's applicants: counts by status, department and batch, and the list, where
// each application can be shortlisted, selected or rejected.
export function RecruiterApplicants() {
  const { roleId = "" } = useParams();
  const { data, isLoading, isFetching, error, refetch } = useGetRecruiterRoleApplicantsQuery(roleId, { skip: !roleId, refetchOnMountOrArgChange: true });
  const [status, setStatus] = useState<RecruiterApplicationStatus | "">("");
  const [department, setDepartment] = useState("");
  const [batch, setBatch] = useState("");
  const [search, setSearch] = useState("");

  if (isLoading) return <LoadingState label="Loading applicants..." />;
  if (!data) {
    const notFound = typeof error === "object" && error !== null && "status" in error && error.status === 404;
    return (
      <div className="space-y-4 pb-5">
        <BackLink />
        {notFound ? (
          <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
            <EmptyState icon={SearchX} title="Job role not found" description="This job role is not part of your company's drives, or it is no longer available." />
          </div>
        ) : (
          <RecruiterLoadError error={error} fallback="We couldn't load the applicants. Please try again." onRetry={() => void refetch()} retrying={isFetching} />
        )}
      </div>
    );
  }

  const { role, summary, byDepartment, byBatch } = data;
  const query = search.trim().toLowerCase();
  const applicants = data.applicants.filter((applicant) =>
    (!status || applicant.status === status) &&
    (!department || departmentKey(applicant) === department) &&
    (!batch || batchKey(applicant) === batch) &&
    (!query || [applicant.student.name ?? "", applicant.student.registrationNumber, applicant.student.email].some((text) => text.toLowerCase().includes(query))),
  );
  const hasFilters = Boolean(status || department || batch || query);
  const clearFilters = () => {
    setStatus("");
    setDepartment("");
    setBatch("");
    setSearch("");
  };

  return (
    <div className="space-y-5 pb-5 text-slate-800">
      <BackLink />

      <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">{role.jobRole}</h1>
              <DriveStatusBadge status={role.drive.status} />
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {[formatJobType(role.jobType), role.ctcPackage, role.jobLocation, plural(role.numberOfOpenings, "opening")].filter(Boolean).join(" · ")}
            </p>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-gray-600">
              <span className="inline-flex items-center gap-1.5"><CalendarDays size={14} className="text-cyan-600" />{formatDate(role.drive.driveDate)}</span>
              <span className="inline-flex items-center gap-1.5"><Clock3 size={14} className="text-gray-400" />{role.drive.driveTime}</span>
              <span className="inline-flex items-center gap-1.5"><MapPin size={14} className="text-gray-400" />{role.drive.venue}</span>
              {role.graduationYears.length > 0 && (
                <span className="inline-flex items-center gap-1.5"><GraduationCap size={14} className="text-gray-400" />Batch {role.graduationYears.join(", ")}</span>
              )}
            </div>
          </div>
          <JdDocumentButton jdPdfUrl={role.jdPdfUrl} jdFile={role.jdFile} className="shrink-0" />
        </div>

        <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Filter by application status">
          <StatusChip label="All" count={summary.total} active={status === ""} onClick={() => setStatus("")} />
          {APPLICATION_STATUSES.map((value) => (
            <StatusChip key={value} label={APPLICATION_STATUS_LABELS[value]} count={summary.statusCounts[value]} active={status === value} onClick={() => setStatus(status === value ? "" : value)} />
          ))}
        </div>
      </section>

      {summary.total === 0 ? (
        <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
          <EmptyState icon={Users} title="No applicants yet" description="Students who apply for this role will appear here." />
        </div>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <BreakdownCard
              title="By Department"
              icon={Building2}
              groups={byDepartment.map((group) => ({ ...group, key: group.departmentId ?? NONE }))}
              total={summary.total}
              selected={department}
              onSelect={(key) => setDepartment(department === key ? "" : key)}
            />
            <BreakdownCard
              title="By Batch (Graduation Year)"
              icon={GraduationCap}
              groups={byBatch.map((group) => ({ ...group, key: group.batch === null ? NONE : String(group.batch) }))}
              total={summary.total}
              selected={batch}
              onSelect={(key) => setBatch(batch === key ? "" : key)}
            />
          </div>

          <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
            <div className="flex flex-col gap-3 border-b border-gray-100 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-sm font-bold text-gray-900">Applicants</h2>
                <p className="mt-0.5 text-[11px] text-gray-500">
                  {hasFilters ? `${applicants.length} of ${summary.total} applicants` : plural(summary.total, "applicant")}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <label className="relative w-full sm:w-64">
                  <span className="sr-only">Search applicants</span>
                  <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search name, reg. no. or email"
                    className="h-9 w-full rounded-lg border border-gray-200 pl-9 pr-3 text-xs outline-none placeholder:text-gray-400 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-100"
                  />
                </label>
                {hasFilters && (
                  <button type="button" onClick={clearFilters} className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-gray-200 px-3 py-2 text-[11px] font-semibold text-gray-600 hover:bg-gray-50">
                    <X size={13} /> Clear
                  </button>
                )}
              </div>
            </div>
            <ApplicantTable applicants={applicants} jobRole={role.jobRole} onClear={clearFilters} />
          </section>
        </>
      )}
    </div>
  );
}

function BackLink() {
  return (
    <Link to="/recruiter/drives" className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-600 hover:text-cyan-700">
      <ArrowLeft size={15} /> Back to Job Drives
    </Link>
  );
}

function StatusChip({ label, count, active, onClick }: { label: string; count: number; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold transition ${active ? "bg-cyan-500 text-white shadow-sm" : "border border-gray-200 text-gray-600 hover:bg-gray-50"}`}
    >
      {label}
      <span className={`rounded-full px-1.5 text-[10px] ${active ? "bg-white/20" : "bg-gray-100 text-gray-500"}`}>{count}</span>
    </button>
  );
}

// Applicants grouped by department or batch. A row filters the list below.
function BreakdownCard({ title, icon: Icon, groups, total, selected, onSelect }: {
  title: string;
  icon: typeof Building2;
  groups: (RecruiterApplicantGroup & { key: string })[];
  total: number;
  selected: string;
  onSelect: (key: string) => void;
}) {
  return (
    <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
      <div className="mb-3 flex items-center gap-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyan-50 text-cyan-600"><Icon size={15} /></span>
        <h2 className="text-sm font-bold text-gray-900">{title}</h2>
      </div>
      <ul className="space-y-1">
        {groups.map((group) => {
          const active = selected === group.key;
          return (
            <li key={group.key}>
              <button
                type="button"
                aria-pressed={active}
                onClick={() => onSelect(group.key)}
                className={`w-full rounded-lg px-2.5 py-2 text-left transition ${active ? "bg-cyan-50 ring-1 ring-cyan-200" : "hover:bg-gray-50"}`}
              >
                <div className="flex items-center justify-between gap-3 text-xs">
                  <span className={`truncate font-medium ${active ? "text-cyan-700" : "text-gray-700"}`}>{group.label}</span>
                  <span className="shrink-0 text-[11px] text-gray-500">
                    <span className="font-semibold text-gray-900">{group.total}</span>
                    {group.statusCounts.SHORTLISTED > 0 && <> · {group.statusCounts.SHORTLISTED} shortlisted</>}
                    {group.statusCounts.SELECTED > 0 && <> · {group.statusCounts.SELECTED} selected</>}
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-gray-100">
                  <span className="block h-full rounded-full bg-cyan-500" style={{ width: `${(group.total / total) * 100}%` }} />
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function ApplicantTable({ applicants, jobRole, onClear }: { applicants: RecruiterApplicant[]; jobRole: string; onClear: () => void }) {
  if (applicants.length === 0) {
    return <EmptyState icon={SearchX} title="No applicants match" description="Try a different search or filter." action={{ label: "Clear filters", onClick: onClear }} size="sm" />;
  }

  return (
    <div className="w-full overflow-x-auto">
      <table className="w-full min-w-[960px] text-left text-xs text-gray-600">
        <thead className="border-b border-gray-200 bg-gray-50 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
          <tr>
            <th className="p-3 pl-4">Student</th>
            <th className="p-3">Department</th>
            <th className="p-3">Batch</th>
            <th className="p-3">CGPA</th>
            <th className="p-3">Backlogs</th>
            <th className="p-3">Applied On</th>
            <th className="p-3">Status</th>
            <th className="p-3">Update Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {applicants.map((applicant) => {
            const { student } = applicant;
            const name = student.name || student.registrationNumber;
            return (
              <tr key={applicant.id} className="align-middle hover:bg-gray-50/70">
                <td className="p-3 pl-4">
                  <Link to={`/recruiter/students/${student.id}`} className="group flex items-center gap-2.5" aria-label={`View profile of ${name}`}>
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-cyan-100 text-[10px] font-bold text-cyan-700">{initialsOf(student.name)}</span>
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-gray-900 group-hover:text-cyan-700">{student.name || "Name not added"}</span>
                      <span className="block truncate text-[10px] text-gray-500">{student.registrationNumber}</span>
                    </span>
                  </Link>
                </td>
                <td className="p-3">{student.department?.name ?? "—"}</td>
                <td className="p-3">{student.batch ?? "—"}</td>
                <td className="p-3 font-semibold text-gray-900">{student.cgpa ?? "—"}</td>
                <td className="p-3">{student.backlogs ?? "—"}</td>
                <td className="p-3 whitespace-nowrap">{formatDay(applicant.appliedAt)}</td>
                <td className="p-3">
                  <ApplicationStatusBadge status={applicant.status} />
                  {applicant.status === "REJECTED" && applicant.rejectionReason && (
                    <p className="mt-1 max-w-[180px] truncate text-[10px] text-gray-500" title={applicant.rejectionReason}>{applicant.rejectionReason}</p>
                  )}
                </td>
                <td className="p-3">
                  <div className="flex items-center gap-2">
                    <ApplicationStatusActions applicationId={applicant.id} status={applicant.status} studentName={name} jobRole={jobRole} compact />
                    <Link to={`/recruiter/students/${student.id}`} title="View profile" aria-label={`Open profile of ${name}`} className="flex h-7 w-7 items-center justify-center rounded-lg border border-gray-200 text-gray-500 hover:bg-cyan-50 hover:text-cyan-700">
                      <FileText size={14} />
                    </Link>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
