import { useCallback, useEffect, useRef, useState, type FormEvent, type KeyboardEvent as ReactKeyboardEvent, type RefObject } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, Building2, CalendarDays, Check, ChevronDown, ChevronRight, Clock3, LoaderCircle, MapPin, Users, X, type LucideIcon } from "lucide-react";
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
  RECRUITER_STATUS_OPTIONS,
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

const STATUS_MENU_WIDTH = 176;
const STATUS_MENU_HEIGHT = 150;

/**
 * An application's status as a coloured badge that opens a menu to change it (Shortlisted /
 * Selected / Rejected). Each change asks for confirmation, because the student is notified
 * straight away. Reject takes an optional reason.
 */
export function ApplicationStatusSelect({ applicationId, status, studentName, jobRole }: {
  applicationId: string;
  status: RecruiterApplicationStatus;
  studentName: string;
  jobRole: string;
}) {
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [menuPosition, setMenuPosition] = useState<{ top: number; left: number } | null>(null);
  const [pending, setPending] = useState<RecruiterStatusUpdate | null>(null);

  const closeMenu = useCallback(() => setMenuPosition(null), []);
  const closeDialog = useCallback(() => {
    setPending(null);
    triggerRef.current?.focus();
  }, []);

  // The menu is placed on the page itself, so the scrolling table cannot cut it off. It opens
  // upwards when there is no room below.
  const toggleMenu = () => {
    if (menuPosition || !triggerRef.current) return closeMenu();
    const rect = triggerRef.current.getBoundingClientRect();
    const below = rect.bottom + 4;
    setMenuPosition({
      top: below + STATUS_MENU_HEIGHT > window.innerHeight ? Math.max(8, rect.top - 4 - STATUS_MENU_HEIGHT) : below,
      left: Math.max(8, Math.min(rect.left, window.innerWidth - STATUS_MENU_WIDTH - 8)),
    });
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={menuPosition !== null}
        aria-label={`Status of ${studentName}: ${APPLICATION_STATUS_LABELS[status]}. Change status`}
        onClick={toggleMenu}
        className={`inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full py-1 pl-2.5 pr-2 text-[11px] font-semibold ring-1 ring-inset ring-current/20 transition hover:ring-current/50 ${APPLICATION_STATUS_STYLES[status]}`}
      >
        <span className={`h-1.5 w-1.5 rounded-full ${APPLICATION_STATUS_BARS[status]}`} />
        {APPLICATION_STATUS_LABELS[status]}
        <ChevronDown size={13} className={`transition-transform ${menuPosition ? "rotate-180" : ""}`} />
      </button>
      {menuPosition && (
        <StatusMenu
          position={menuPosition}
          current={status}
          studentName={studentName}
          triggerRef={triggerRef}
          onClose={closeMenu}
          onSelect={(next) => {
            closeMenu();
            setPending(next);
          }}
        />
      )}
      {pending && (
        <StatusChangeDialog
          applicationId={applicationId}
          currentStatus={status}
          status={pending}
          studentName={studentName}
          jobRole={jobRole}
          onClose={closeDialog}
        />
      )}
    </>
  );
}

function StatusMenu({ position, current, studentName, triggerRef, onClose, onSelect }: {
  position: { top: number; left: number };
  current: RecruiterApplicationStatus;
  studentName: string;
  triggerRef: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
  onSelect: (status: RecruiterStatusUpdate) => void;
}) {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    menuRef.current?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus({ preventScroll: true });
    const closeOnOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!menuRef.current?.contains(target) && !triggerRef.current?.contains(target)) onClose();
    };
    document.addEventListener("mousedown", closeOnOutsideClick);
    window.addEventListener("scroll", onClose, true);
    window.addEventListener("resize", onClose);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      window.removeEventListener("scroll", onClose, true);
      window.removeEventListener("resize", onClose);
    };
  }, [onClose, triggerRef]);

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape" || event.key === "Tab") {
      event.preventDefault();
      onClose();
      triggerRef.current?.focus();
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const items = [...(menuRef.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? [])];
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    items[(index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length]?.focus();
  };

  return createPortal(
    <div
      ref={menuRef}
      role="menu"
      aria-label={`Change status of ${studentName}`}
      onKeyDown={handleKeyDown}
      style={{ ...position, width: STATUS_MENU_WIDTH }}
      className="fixed z-[60] rounded-xl border border-gray-200 bg-white p-1.5 shadow-xl"
    >
      <p className="px-2 pb-1 pt-0.5 text-[10px] font-semibold text-gray-500">Change status to</p>
      {RECRUITER_STATUS_OPTIONS.map((option) => {
        const isCurrent = option === current;
        return (
          <button
            key={option}
            type="button"
            role="menuitemradio"
            aria-checked={isCurrent}
            disabled={isCurrent}
            onClick={() => onSelect(option)}
            className="flex w-full cursor-pointer items-center justify-between rounded-lg px-2 py-1.5 outline-none transition hover:bg-gray-50 focus-visible:bg-gray-100 disabled:cursor-default disabled:hover:bg-transparent"
          >
            <ApplicationStatusBadge status={option} />
            {isCurrent && <Check size={14} className="text-gray-500" />}
          </button>
        );
      })}
    </div>,
    document.body,
  );
}

const CONFIRM_BUTTON_STYLES: Record<RecruiterStatusUpdate, string> = {
  SHORTLISTED: "bg-cyan-600 hover:bg-cyan-700",
  SELECTED: "bg-emerald-600 hover:bg-emerald-700",
  REJECTED: "bg-rose-600 hover:bg-rose-700",
};

function StatusChangeDialog({ applicationId, currentStatus, status, studentName, jobRole, onClose }: {
  applicationId: string;
  currentStatus: RecruiterApplicationStatus;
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
              <span className="font-semibold text-slate-700">{studentName}</span> · {jobRole}
            </p>
          </div>
          <button type="button" onClick={onClose} disabled={isLoading} aria-label="Close" className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><X size={18} /></button>
        </div>

        <div className="mt-4 flex items-center gap-2.5 rounded-xl bg-slate-50 px-3.5 py-3">
          <ApplicationStatusBadge status={currentStatus} />
          <ArrowRight size={14} className="text-slate-400" aria-label="to" />
          <ApplicationStatusBadge status={status} />
        </div>
        <p className="mt-3 text-xs leading-5 text-slate-500">The student will see the new status on their dashboard and get a notification.</p>

        {status === "REJECTED" && (
          <label className="mt-4 block">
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
          <button type="button" autoFocus onClick={onClose} disabled={isLoading} className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60">Cancel</button>
          <button type="submit" disabled={isLoading} className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60 ${CONFIRM_BUTTON_STYLES[status]}`}>
            {isLoading && <LoaderCircle size={14} className="animate-spin" />}
            {isLoading ? "Saving..." : `Mark as ${label}`}
          </button>
        </div>
      </form>
    </div>
  );
}
