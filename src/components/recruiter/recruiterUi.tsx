import { useEffect, useState, type FormEvent } from "react";
import { Building2, CalendarDays, ChevronRight, Clock3, LoaderCircle, MapPin, Users, X, type LucideIcon } from "lucide-react";
import { toast } from "material-react-toastify";
import { Link } from "react-router-dom";
import {
  type DriveStatus,
  type RecruiterApplicationStatus,
  type RecruiterDrive,
  type RecruiterStatusCounts,
  type RecruiterStatusUpdate,
  useUpdateRecruiterApplicationMutation,
} from "../../redux/api";
import { EmptyState, ErrorState } from "../feedback/DataStates";
import { getApiErrorMessage } from "../formHelpers";
import {
  APPLICATION_STATUSES,
  APPLICATION_STATUS_BARS,
  APPLICATION_STATUS_LABELS,
  APPLICATION_STATUS_STYLES,
  DRIVE_STATUS_LABELS,
  DRIVE_STATUS_STYLES,
  RECRUITER_ACTIONS,
  formatDate,
  formatJobType,
  plural,
} from "./recruiterFormat";

// The API answers 403 with this message when the admin has not linked the recruiter
// account to a company yet. Retrying does not help until they do.
const isNotLinkedError = (error: unknown) =>
  typeof error === "object" && error !== null && "status" in error && error.status === 403 &&
  /not linked to a company/i.test(getApiErrorMessage(error, ""));

/** A recruiter page that could not load: "not linked to a company", or a normal error with Try again. */
export function RecruiterLoadError({ error, fallback, onRetry, retrying }: {
  error: unknown;
  fallback: string;
  onRetry: () => void;
  retrying: boolean;
}) {
  if (isNotLinkedError(error)) {
    return (
      <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
        <EmptyState
          icon={Building2}
          title="Your account isn't linked to a company yet"
          description="Recruiters see their own company's job drives and applicants. Ask the administrator to link your account to your company, then check again."
          action={{ label: retrying ? "Checking..." : "Check again", onClick: onRetry }}
        />
      </div>
    );
  }
  return <ErrorState message={getApiErrorMessage(error, fallback)} onRetry={onRetry} retrying={retrying} />;
}

export function ApplicationStatusBadge({ status }: { status: RecruiterApplicationStatus }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-semibold ${APPLICATION_STATUS_STYLES[status]}`}>
      {APPLICATION_STATUS_LABELS[status]}
    </span>
  );
}

export function DriveStatusBadge({ status }: { status: DriveStatus }) {
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-semibold ${DRIVE_STATUS_STYLES[status]}`}>
      {DRIVE_STATUS_LABELS[status]}
    </span>
  );
}

const METRIC_TONES = {
  cyan: "bg-cyan-50 text-cyan-600",
  blue: "bg-blue-50 text-blue-600",
  violet: "bg-violet-50 text-violet-600",
  emerald: "bg-emerald-50 text-emerald-600",
  amber: "bg-amber-50 text-amber-600",
};

export function MetricCard({ label, value, hint, icon: Icon, tone, loading }: {
  label: string;
  value: number | undefined;
  hint?: string;
  icon: LucideIcon;
  tone: keyof typeof METRIC_TONES;
  loading?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm transition hover:shadow-md" aria-busy={loading || undefined}>
      <div className="min-w-0">
        <p className="truncate text-xs font-medium text-gray-500">{label}</p>
        {loading ? (
          <span className="mt-2 block h-6 w-12 animate-pulse rounded bg-gray-100" />
        ) : (
          <p className="mt-1 text-xl font-bold text-gray-900">{value === undefined ? "—" : value.toLocaleString("en-IN")}</p>
        )}
        {hint && !loading && <p className="mt-0.5 truncate text-[10px] text-gray-400">{hint}</p>}
      </div>
      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${METRIC_TONES[tone]}`}><Icon size={20} /></div>
    </div>
  );
}

/** One bar split by application status, with a legend. */
export function StatusBreakdownBar({ counts, total }: { counts: RecruiterStatusCounts; total: number }) {
  return (
    <div>
      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100" role="img" aria-label={APPLICATION_STATUSES.map((status) => `${APPLICATION_STATUS_LABELS[status]} ${counts[status]}`).join(", ")}>
        {total > 0 && APPLICATION_STATUSES.map((status) => counts[status] > 0 && (
          <span key={status} className={APPLICATION_STATUS_BARS[status]} style={{ width: `${(counts[status] / total) * 100}%` }} />
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
        {APPLICATION_STATUSES.map((status) => (
          <span key={status} className="inline-flex items-center gap-1.5 text-[11px] text-gray-600">
            <span className={`h-2 w-2 rounded-full ${APPLICATION_STATUS_BARS[status]}`} />
            {APPLICATION_STATUS_LABELS[status]}
            <span className="font-semibold text-gray-900">{counts[status]}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/** A drive with its job roles and each role's applicants. */
export function DriveCard({ drive }: { drive: RecruiterDrive }) {
  return (
    <article className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
      <div className="flex flex-col gap-2 border-b border-gray-100 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-gray-600">
          <span className="inline-flex items-center gap-1.5 font-semibold text-gray-900"><CalendarDays size={14} className="text-cyan-600" />{formatDate(drive.driveDate)}</span>
          <span className="inline-flex items-center gap-1.5"><Clock3 size={14} className="text-gray-400" />{drive.driveTime}</span>
          <span className="inline-flex min-w-0 items-center gap-1.5"><MapPin size={14} className="shrink-0 text-gray-400" /><span className="truncate">{drive.venue}</span></span>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-gray-500"><Users size={13} />{plural(drive.applications, "application")}</span>
          <DriveStatusBadge status={drive.status} />
        </div>
      </div>

      {drive.roles.length === 0 ? (
        <p className="p-4 text-xs text-gray-500">No job roles in this drive.</p>
      ) : (
        <ul className="divide-y divide-gray-100">
          {drive.roles.map((role) => (
            <li key={role.id}>
              <Link
                to={`/recruiter/roles/${role.id}`}
                className="group flex flex-col gap-3 p-4 transition hover:bg-cyan-50/40 sm:flex-row sm:items-center sm:justify-between"
                aria-label={`View applicants for ${role.jobRole}`}
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-gray-900 group-hover:text-cyan-700">{role.jobRole}</p>
                  <p className="mt-0.5 truncate text-[11px] text-gray-500">
                    {[formatJobType(role.jobType), role.ctcPackage, role.jobLocation, plural(role.numberOfOpenings, "opening")].filter(Boolean).join(" · ")}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-4">
                  <RoleCount label="Applications" value={role.applications} />
                  <RoleCount label="Shortlisted" value={role.statusCounts.SHORTLISTED} tone="text-cyan-700" />
                  <RoleCount label="Selected" value={role.statusCounts.SELECTED} tone="text-emerald-600" />
                  <ChevronRight size={16} className="text-gray-300 group-hover:text-cyan-600" />
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

function RoleCount({ label, value, tone = "text-gray-900" }: { label: string; value: number; tone?: string }) {
  return (
    <div className="min-w-[64px] text-center">
      <p className={`text-sm font-bold ${tone}`}>{value}</p>
      <p className="text-[10px] text-gray-500">{label}</p>
    </div>
  );
}

/**
 * Shortlist / Select / Reject for one application. Each change asks for confirmation,
 * because the student is notified straight away. Reject takes an optional reason.
 */
export function ApplicationStatusActions({ applicationId, status, studentName, jobRole, compact = false }: {
  applicationId: string;
  status: RecruiterApplicationStatus;
  studentName: string;
  jobRole: string;
  compact?: boolean;
}) {
  const [pending, setPending] = useState<RecruiterStatusUpdate | null>(null);

  return (
    <>
      <div className="inline-flex overflow-hidden rounded-lg border border-gray-200 bg-white" role="group" aria-label={`Update status for ${studentName}`}>
        {RECRUITER_ACTIONS.map((action, index) => {
          const current = action.status === status;
          return (
            <button
              key={action.status}
              type="button"
              disabled={current}
              aria-pressed={current}
              onClick={() => setPending(action.status)}
              title={current ? `Already ${APPLICATION_STATUS_LABELS[action.status].toLowerCase()}` : `${action.label} ${studentName}`}
              className={`${compact ? "px-2 py-1 text-[10px]" : "px-3 py-1.5 text-[11px]"} font-semibold transition ${index > 0 ? "border-l border-gray-200" : ""} ${current ? `${APPLICATION_STATUS_STYLES[action.status]} cursor-default` : "text-gray-600 hover:bg-cyan-50 hover:text-cyan-700"}`}
            >
              {action.label}
            </button>
          );
        })}
      </div>
      {pending && (
        <StatusChangeDialog
          applicationId={applicationId}
          status={pending}
          studentName={studentName}
          jobRole={jobRole}
          onClose={() => setPending(null)}
        />
      )}
    </>
  );
}

function StatusChangeDialog({ applicationId, status, studentName, jobRole, onClose }: {
  applicationId: string;
  status: RecruiterStatusUpdate;
  studentName: string;
  jobRole: string;
  onClose: () => void;
}) {
  const [updateApplication, { isLoading }] = useUpdateRecruiterApplicationMutation();
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const label = APPLICATION_STATUS_LABELS[status];

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isLoading) onClose();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [isLoading, onClose]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    try {
      await updateApplication({
        id: applicationId,
        status,
        ...(status === "REJECTED" && reason.trim() ? { rejectionReason: reason.trim() } : {}),
      }).unwrap();
      toast.success(`${studentName} marked as ${label.toLowerCase()}. The student has been notified.`);
      onClose();
    } catch (updateError) {
      setError(getApiErrorMessage(updateError, "Could not update the status. Please try again."));
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/40 p-4" role="presentation">
      <form onSubmit={handleSubmit} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="status-change-title">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="status-change-title" className="text-base font-bold text-slate-900">Mark as {label}?</h2>
            <p className="mt-1 text-xs leading-5 text-slate-500">
              <span className="font-semibold text-slate-700">{studentName}</span> · {jobRole}. The student will see the new status on their dashboard and get a notification.
            </p>
          </div>
          <button type="button" onClick={onClose} disabled={isLoading} aria-label="Close" className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><X size={18} /></button>
        </div>

        {status === "REJECTED" && (
          <label className="mt-5 block">
            <span className="text-xs font-semibold text-slate-700">Reason <span className="font-normal text-slate-400">(optional, shown to the student)</span></span>
            <textarea
              value={reason}
              onChange={(event) => setReason(event.target.value.slice(0, 500))}
              rows={3}
              maxLength={500}
              placeholder="e.g. Looking for stronger backend experience"
              className="mt-1.5 w-full resize-none rounded-xl border border-gray-200 p-3 text-xs text-slate-800 outline-none placeholder:text-slate-400 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
            />
            <span className="mt-1 block text-right text-[10px] text-slate-400">{reason.length}/500</span>
          </label>
        )}

        {error && <p role="alert" className="mt-4 rounded-lg border border-rose-100 bg-rose-50 p-3 text-xs font-medium text-rose-600">{error}</p>}

        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={isLoading} className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60">Cancel</button>
          <button type="submit" disabled={isLoading} className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60 ${status === "REJECTED" ? "bg-rose-500 hover:bg-rose-600" : "bg-cyan-500 hover:bg-cyan-600"}`}>
            {isLoading && <LoaderCircle size={14} className="animate-spin" />}
            {isLoading ? "Saving..." : `Mark as ${label}`}
          </button>
        </div>
      </form>
    </div>
  );
}
