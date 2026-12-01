import {
  ArrowRight,
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Download,
  Eye,
  FileText,
  Home,
  LoaderCircle,
  Search,
  ShieldCheck,
  Users,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  type ApplicationStatusValue,
  type DriveApplicantRow,
  type DriveStatus,
  type DriveTrackerRow,
  useGetDriveApplicantsQuery,
  useGetDriveTrackerQuery,
  useUpdateApplicationStatusesMutation,
  useUpdateDriveStatusesMutation,
} from "../redux/api";
import { ErrorState, LoadingState } from "./feedback/DataStates";
import { getErrorMessage } from "./feedback/errorMessage";

export function StatusTracker() {
  const { driveId } = useParams();

  if (driveId) {
    return <DriveStatusDetail driveId={driveId} />;
  }

  return <DriveStatusList />;
}

const TRACKER_PAGE_SIZE = 10;
const TRACKER_SEARCH_DELAY_MS = 300;

const trackerStatusStyles: Record<DriveStatus, string> = {
  DRAFT: "text-slate-600",
  UPCOMING: "text-cyan-700",
  ONGOING: "text-amber-700",
  COMPLETED: "text-emerald-700",
  CANCELLED: "text-rose-600",
};

// "Today, 10:30 AM", "Yesterday, 04:15 PM" or "18 Sep 2026, 11:20 AM", in the user's time zone.
function formatLastUpdated(value: string) {
  const date = new Date(value);
  const time = new Intl.DateTimeFormat("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true }).format(date).toUpperCase();
  const startOfDay = (day: Date) => new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime();
  const days = Math.round((startOfDay(new Date()) - startOfDay(date)) / 86_400_000);
  if (days === 0) return `Today, ${time}`;
  if (days === 1) return `Yesterday, ${time}`;
  return `${new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" }).format(date)}, ${time}`;
}

type PendingStatusChange = { driveIds: string[]; status: DriveStatus; label: string; pendingApplications: number };

function DriveStatusList() {
  const navigate = useNavigate();
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<DriveStatus | "">("");
  const [page, setPage] = useState(1);
  // Selected drives, kept across pages, with what the completion warning needs.
  const [selected, setSelected] = useState<Record<string, { pendingApplications: number }>>({});
  const [pendingChange, setPendingChange] = useState<PendingStatusChange | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, TRACKER_SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data, isLoading, isFetching, error, refetch } = useGetDriveTrackerQuery({
    ...(search ? { search } : {}),
    ...(statusFilter ? { status: statusFilter } : {}),
    page,
    pageSize: TRACKER_PAGE_SIZE,
  });
  const [updateStatuses, { isLoading: saving, error: saveError, reset: resetSave }] = useUpdateDriveStatusesMutation();

  const rows = data?.data ?? [];
  const statusOptions = data?.statuses ?? [];
  const selectedIds = Object.keys(selected);
  const allVisibleSelected = rows.length > 0 && rows.every((row) => selected[row.id]);

  const toggleRow = (row: DriveTrackerRow) =>
    setSelected((current) => {
      const next = { ...current };
      if (next[row.id]) delete next[row.id];
      else next[row.id] = { pendingApplications: row.pendingApplications };
      return next;
    });

  const toggleAllVisible = () =>
    setSelected((current) => {
      const next = { ...current };
      rows.forEach((row) => {
        if (allVisibleSelected) delete next[row.id];
        else next[row.id] = { pendingApplications: row.pendingApplications };
      });
      return next;
    });

  const requestChange = (driveIds: string[], status: DriveStatus, pendingApplications: number) => {
    resetSave();
    setNotice(null);
    const label = statusOptions.find((option) => option.value === status)?.label ?? status;
    setPendingChange({ driveIds, status, label, pendingApplications });
  };

  const saveChange = async () => {
    if (!pendingChange) return;
    try {
      const result = await updateStatuses({ driveIds: pendingChange.driveIds, status: pendingChange.status }).unwrap();
      setNotice(result.message);
      setSelected((current) => {
        const next = { ...current };
        pendingChange.driveIds.forEach((id) => delete next[id]);
        return next;
      });
      setPendingChange(null);
    } catch {
      // The error is shown in the dialog.
    }
  };

  const summary = data?.summary;
  const pagination = data?.pagination;
  const totalPages = Math.max(1, pagination?.totalPages ?? 1);
  // Marking drives completed while students are still in progress gets the warning first.
  const showCompletionWarning = pendingChange?.status === "COMPLETED" && pendingChange.pendingApplications > 0;

  return (
    <div className="-m-3 min-h-full bg-slate-50/60 p-3 pb-5 text-slate-800 sm:p-4">
      <div className="mx-auto w-full max-w-[1500px] space-y-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">Drive Status Tracker</h1>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">Review applications and update each student&apos;s placement status by drive.</p>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
          <TrackerMetric label="Total Drives" value={summary ? summary.totalDrives.toLocaleString("en-IN") : "—"} icon={CalendarDays} tone="text-cyan-600" bg="bg-cyan-50" />
          <TrackerMetric label="Total Applicants" value={summary ? summary.totalApplicants.toLocaleString("en-IN") : "—"} icon={Users} tone="text-blue-600" bg="bg-blue-50" />
          <TrackerMetric label="Ongoing Drives" value={summary ? summary.ongoingDrives.toLocaleString("en-IN") : "—"} icon={FileText} tone="text-amber-600" bg="bg-amber-50" />
          <TrackerMetric label="Completed Drives" value={summary ? summary.completedDrives.toLocaleString("en-IN") : "—"} icon={CheckCircle2} tone="text-emerald-600" bg="bg-emerald-50" />
        </div>

        <section className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
            <label className="block min-w-0 flex-1">
              <span className="mb-1 block text-[10px] font-semibold text-slate-500">Search drives</span>
              <div className="relative">
                <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Search by company or role..."
                  className="h-9 w-full rounded-md border border-slate-200 pl-9 pr-3 text-xs text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-cyan-300 focus:ring-2 focus:ring-cyan-100"
                />
              </div>
            </label>
            <label className="block w-full sm:w-44">
              <span className="mb-1 block text-[10px] font-semibold text-slate-500">Drive status</span>
              <div className="relative">
                <select
                  value={statusFilter}
                  onChange={(event) => {
                    setStatusFilter(event.target.value as DriveStatus | "");
                    setPage(1);
                  }}
                  className="h-9 w-full appearance-none rounded-md border border-slate-200 bg-white px-3 pr-8 text-xs text-slate-700 outline-none focus:border-cyan-300 focus:ring-2 focus:ring-cyan-100"
                >
                  <option value="">All Status</option>
                  {statusOptions.map((option) => (
                    <option key={option.value} value={option.value}>{option.label} ({option.count})</option>
                  ))}
                </select>
                <ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
              </div>
            </label>
          </div>
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-3 py-3 sm:px-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900 sm:text-base">Campus Drives</h2>
              <p className="mt-0.5 text-[10px] text-slate-500">Select a drive to manage its applicant statuses.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-medium text-slate-500">{selectedIds.length} selected</span>
              <label className="relative block w-[132px]">
                <span className="sr-only">Apply status to selected drives</span>
                <select
                  value=""
                  disabled={selectedIds.length === 0 || saving}
                  onChange={(event) => {
                    const status = event.target.value as DriveStatus;
                    if (!status) return;
                    const pendingApplications = selectedIds.reduce((sum, id) => sum + selected[id].pendingApplications, 0);
                    requestChange(selectedIds, status, pendingApplications);
                  }}
                  className="h-8 w-full appearance-none rounded-md border border-slate-200 bg-white px-2.5 pr-7 text-[10px] font-medium text-slate-700 outline-none focus:border-cyan-300 focus:ring-2 focus:ring-cyan-100 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400"
                >
                  <option value="">Apply status</option>
                  {statusOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
                <ChevronDown size={13} className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
              </label>
              <span className="text-[10px] font-medium text-slate-500">{pagination?.total ?? 0} drives</span>
            </div>
          </div>

          {notice && <p className="border-b border-emerald-100 bg-emerald-50 px-4 py-2 text-[11px] font-medium text-emerald-700">{notice}</p>}

          {isLoading ? (
            <LoadingState label="Loading drives..." />
          ) : error ? (
            <ErrorState title="Couldn't load campus drives" message={getErrorMessage(error, "Try again in a moment.")} onRetry={() => void refetch()} />
          ) : (
            <div className={`overflow-x-auto transition-opacity ${isFetching ? "opacity-60" : ""}`} aria-busy={isFetching}>
              <table className="w-full min-w-[960px] border-collapse text-left">
                <thead>
                  <tr className="bg-slate-50 text-[10px] font-semibold text-slate-600 sm:text-xs">
                    <th className="w-10 px-3 py-3 sm:px-4"><input type="checkbox" aria-label="Select all visible drives" checked={allVisibleSelected} onChange={toggleAllVisible} className="h-3.5 w-3.5 accent-cyan-600" /></th>
                    <th className="px-3 py-3 sm:px-4">Company &amp; Role</th>
                    <th className="px-3 py-3 sm:px-4">Drive Date</th>
                    <th className="px-3 py-3 sm:px-4">Applicants</th>
                    <th className="px-3 py-3 sm:px-4">Status</th>
                    <th className="px-3 py-3 sm:px-4">Last Updated</th>
                    <th className="px-3 py-3 text-right sm:px-4">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id} className="border-t border-slate-100 text-[10px] transition hover:bg-cyan-50/30 sm:text-xs">
                      <td className="px-3 py-3 sm:px-4"><input type="checkbox" aria-label={`Select ${row.company.name} drive`} checked={Boolean(selected[row.id])} onChange={() => toggleRow(row)} className="h-3.5 w-3.5 accent-cyan-600" /></td>
                      <td className="px-3 py-3 sm:px-4">
                        <p className="font-bold text-slate-800">{row.company.name}</p>
                        <p className="mt-0.5 text-[10px] text-slate-500" title={row.roles.map((role) => role.jobRole).join(", ")}>{row.roleLabel}</p>
                      </td>
                      <td className="px-3 py-3 font-medium text-slate-600 sm:px-4">
                        <p>{row.driveDateLabel}</p>
                        <p className="mt-0.5 text-[10px] text-slate-400">{row.venue}</p>
                      </td>
                      <td className="px-3 py-3 font-semibold text-slate-700 sm:px-4">
                        {row.applicants}
                        {row.pendingApplications > 0 && <p className="mt-0.5 text-[10px] font-medium text-amber-600">{row.pendingApplications} in progress</p>}
                      </td>
                      <td className="px-3 py-3 sm:px-4">
                        <label className="relative block w-[125px]">
                          <span className="sr-only">Change status for {row.company.name} drive</span>
                          <select
                            value={row.status}
                            disabled={saving}
                            onChange={(event) => requestChange([row.id], event.target.value as DriveStatus, row.pendingApplications)}
                            className={`h-8 w-full appearance-none rounded-md border border-slate-200 bg-white px-2.5 pr-7 text-[10px] font-semibold outline-none focus:border-cyan-300 focus:ring-2 focus:ring-cyan-100 ${trackerStatusStyles[row.status]}`}
                          >
                            {statusOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                          </select>
                          <ChevronDown size={13} className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
                        </label>
                      </td>
                      <td className="px-3 py-3 text-slate-500 sm:px-4">{formatLastUpdated(row.lastUpdated)}</td>
                      <td className="px-3 py-3 text-right sm:px-4">
                        <button type="button" onClick={() => navigate(`/status-tracker/${row.id}`)} className="inline-flex h-8 items-center gap-1.5 rounded-md border border-cyan-200 px-2.5 text-[10px] font-semibold text-cyan-600 transition hover:bg-cyan-50">
                          <Eye size={14} />
                          View details
                          <ArrowRight size={13} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {rows.length === 0 && <p className="px-4 py-10 text-center text-xs text-slate-500">No drives match your search.</p>}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-3 py-3 text-[10px] text-slate-500 sm:px-4">
            <span>
              Showing {rows.length} of {pagination?.total ?? 0} drives
            </span>
            {totalPages > 1 && (
              <div className="flex items-center gap-1.5">
                <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage(page - 1)} className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 disabled:opacity-40">
                  <ChevronRight size={13} className="rotate-180" />
                </button>
                <span>Page {page} of {totalPages}</span>
                <button type="button" aria-label="Next page" disabled={page >= totalPages} onClick={() => setPage(page + 1)} className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 disabled:opacity-40">
                  <ChevronRight size={13} />
                </button>
              </div>
            )}
          </div>
        </section>
      </div>

      {pendingChange && !showCompletionWarning && (
        <StatusConfirmationDialog
          title="Confirm status change"
          message={`Save ${pendingChange.label} for ${pendingChange.driveIds.length === 1 ? "this drive" : `${pendingChange.driveIds.length} selected drives`}?`}
          error={saveError ? getErrorMessage(saveError, "Couldn't save the status. Try again.") : null}
          saving={saving}
          onCancel={() => setPendingChange(null)}
          onConfirm={() => void saveChange()}
        />
      )}
      {pendingChange && showCompletionWarning && (
        <StatusWarningDialog
          pendingApplications={pendingChange.pendingApplications}
          error={saveError ? getErrorMessage(saveError, "Couldn't save the status. Try again.") : null}
          saving={saving}
          onClose={() => setPendingChange(null)}
          onMarkAnyway={() => void saveChange()}
        />
      )}
    </div>
  );
}

function StatusConfirmationDialog({
  title,
  message,
  error = null,
  saving = false,
  onCancel,
  onConfirm,
  children,
}: {
  title: string;
  message: string;
  error?: string | null;
  saving?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  /** Extra fields shown under the message. */
  children?: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-950/35 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onCancel(); }}>
      <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-4 shadow-xl" role="dialog" aria-modal="true" aria-labelledby="status-confirmation-title" onMouseDown={(event) => event.stopPropagation()}>
        <h2 id="status-confirmation-title" className="text-sm font-bold text-slate-900">{title}</h2>
        <p className="mt-2 text-xs leading-5 text-slate-600">{message}</p>
        {children}
        {error && <p className="mt-2 text-[11px] font-medium text-rose-600">{error}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" disabled={saving} onClick={onCancel} className="h-8 rounded-md border border-slate-200 px-3 text-[10px] font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50">Cancel</button>
          <button type="button" disabled={saving} onClick={onConfirm} className="inline-flex h-8 items-center gap-1.5 rounded-md bg-cyan-500 px-3 text-[10px] font-semibold text-white transition hover:bg-cyan-600 disabled:opacity-60">
            {saving && <LoaderCircle size={12} className="animate-spin" />}
            Confirm &amp; Save
          </button>
        </div>
      </div>
    </div>
  );
}

function StatusWarningDialog({
  pendingApplications,
  error = null,
  saving = false,
  onClose,
  onMarkAnyway,
}: {
  pendingApplications: number;
  error?: string | null;
  saving?: boolean;
  onClose: () => void;
  onMarkAnyway: () => void;
}) {
  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-950/35 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onClose(); }}>
      <div className="w-full max-w-sm rounded-xl border border-amber-200 bg-white p-4 shadow-xl" role="dialog" aria-modal="true" aria-labelledby="status-warning-title" onMouseDown={(event) => event.stopPropagation()}>
        <div className="flex items-start gap-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-600"><AlertTriangle size={16} /></span>
          <div>
            <h2 id="status-warning-title" className="text-sm font-bold text-slate-900">Before marking this drive complete</h2>
            <p className="mt-2 text-xs leading-5 text-slate-600">
              {pendingApplications} application{pendingApplications === 1 ? " is" : "s are"} still Applied, Shortlisted or in Interview. Please update every student&apos;s status in the detail screen first.
            </p>
            {error && <p className="mt-2 text-[11px] font-medium text-rose-600">{error}</p>}
          </div>
        </div>
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" disabled={saving} onClick={onClose} className="h-8 rounded-md border border-slate-200 px-3 text-[10px] font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50">Cancel</button>
          <button type="button" disabled={saving} onClick={onMarkAnyway} className="inline-flex h-8 items-center gap-1.5 rounded-md bg-amber-500 px-3 text-[10px] font-semibold text-white transition hover:bg-amber-600 disabled:opacity-60">
            {saving && <LoaderCircle size={12} className="animate-spin" />}
            Mark anyway
          </button>
        </div>
      </div>
    </div>
  );
}

function TrackerMetric({ label, value, icon: Icon, tone, bg }: { label: string; value: string; icon: typeof CalendarDays; tone: string; bg: string }) {
  return (
    <div className="flex min-w-0 items-center gap-2 rounded-xl border border-slate-200 bg-white p-2.5 shadow-sm sm:gap-3 sm:p-3">
      <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg sm:h-10 sm:w-10 ${bg} ${tone}`}><Icon size={17} /></span>
      <div className="min-w-0">
        <p className="truncate text-[9px] font-medium text-slate-500 sm:text-[11px]">{label}</p>
        <p className="mt-0.5 text-lg font-bold leading-none text-slate-800 sm:text-xl">{value}</p>
      </div>
    </div>
  );
}

const DETAIL_PAGE_SIZE = 20;

const driveBadgeStyles: Record<DriveStatus, string> = {
  DRAFT: "bg-slate-100 text-slate-600",
  UPCOMING: "bg-cyan-50 text-cyan-600",
  ONGOING: "bg-amber-50 text-amber-600",
  COMPLETED: "bg-emerald-50 text-emerald-600",
  CANCELLED: "bg-rose-50 text-rose-600",
};

const applicantStatusStyles: Record<ApplicationStatusValue, string> = {
  APPLIED: "bg-slate-100 text-slate-600",
  SHORTLISTED: "bg-cyan-50 text-cyan-700",
  INTERVIEW: "bg-blue-50 text-blue-600",
  SELECTED: "bg-emerald-50 text-emerald-600",
  REJECTED: "bg-rose-50 text-rose-600",
  WITHDRAWN: "bg-slate-100 text-slate-500",
};

type PendingApplicantChange = {
  applicationIds: string[];
  status: ApplicationStatusValue;
  label: string;
  /** Rejection reason being typed; only used for REJECTED. */
  reason: string;
  /** Only the reason of already rejected students is being edited. */
  reasonOnly: boolean;
};

const REJECTION_REASON_MAX = 500;

// "Export Excel": the selected students as a spreadsheet (an HTML table Excel opens).
function exportApplicants(driveCode: string, rows: DriveApplicantRow[]) {
  const cell = (value: string | number | null) =>
    String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const header = ["Drive ID", "Register No", "Student", "Email", "Department", "Batch", "Job Role", "Status", "Round", "Rejection Reason", "Applied On"];
  const body = rows
    .map((row) =>
      `<tr>${[
        driveCode,
        row.student.registrationNumber,
        row.student.name,
        row.student.email,
        row.student.department.name,
        row.student.batch,
        row.role.jobRole,
        row.statusLabel,
        row.currentRoundLabel,
        row.rejectionReason,
        row.appliedOnLabel,
      ].map((value) => `<td>${cell(value)}</td>`).join("")}</tr>`,
    )
    .join("");
  const workbook = `<html><head><meta charset="UTF-8"></head><body><table><tr>${header.map((title) => `<th>${title}</th>`).join("")}</tr>${body}</table></body></html>`;
  const url = URL.createObjectURL(new Blob([workbook], { type: "application/vnd.ms-excel" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${driveCode}-student-status.xls`;
  link.click();
  URL.revokeObjectURL(url);
}

function DriveStatusDetail({ driveId }: { driveId: string }) {
  const navigate = useNavigate();
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<ApplicationStatusValue | "">("");
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [page, setPage] = useState(1);
  // Selected applicants, kept across pages and filters, with their row for export.
  const [selected, setSelected] = useState<Record<string, DriveApplicantRow>>({});
  const [pendingChange, setPendingChange] = useState<PendingApplicantChange | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, TRACKER_SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data, isLoading, isFetching, error, refetch } = useGetDriveApplicantsQuery({
    driveId,
    ...(search ? { search } : {}),
    ...(statusFilter ? { status: statusFilter } : {}),
    ...(departmentFilter ? { departmentId: departmentFilter } : {}),
    ...(roleFilter ? { roleId: roleFilter } : {}),
    page,
    pageSize: DETAIL_PAGE_SIZE,
  });
  const [updateStatuses, { isLoading: saving, error: saveError, reset: resetSave }] = useUpdateApplicationStatusesMutation();

  const breadcrumb = (
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs">
      <button type="button" onClick={() => navigate("/dashboard")} className="text-cyan-600 transition hover:text-cyan-700" aria-label="Home">
        <Home size={16} />
      </button>
      <ChevronRight size={13} className="text-slate-400" />
      <button type="button" onClick={() => navigate("/status-tracker")} className="font-medium text-slate-500 transition hover:text-cyan-600">
        Track &amp; Update Status
      </button>
      <ChevronRight size={13} className="text-slate-400" />
      <span className="font-bold text-slate-900">Drive Status Tracker</span>
    </nav>
  );

  if (isLoading) {
    return (
      <div className="-m-3 min-h-full bg-slate-50/60 p-3 sm:p-4">
        <div className="mx-auto w-full max-w-[1500px] space-y-3">{breadcrumb}<LoadingState label="Loading applicants..." /></div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="-m-3 min-h-full bg-slate-50/60 p-3 sm:p-4">
        <div className="mx-auto w-full max-w-[1500px] space-y-3">
          {breadcrumb}
          <ErrorState
            title="Couldn't load this drive"
            message={getErrorMessage(error, "The drive may have been removed, or the server couldn't be reached.")}
            onRetry={() => void refetch()}
            secondaryAction={{ label: "Back to Track & Update Status", onClick: () => navigate("/status-tracker") }}
          />
        </div>
      </div>
    );
  }

  const { drive, statusCounts, filters, pagination } = data;
  const rows = data.data;
  const selectedIds = Object.keys(selected);
  const allVisibleSelected = rows.length > 0 && rows.every((row) => selected[row.applicationId]);
  const multipleRoles = filters.roles.length > 1;
  const totalPages = Math.max(1, pagination.totalPages);
  // Withdrawn is shown only when someone has withdrawn.
  const tiles = statusCounts.filter((entry) => entry.value !== "WITHDRAWN" || entry.count > 0);

  const toggleRow = (row: DriveApplicantRow) =>
    setSelected((current) => {
      const next = { ...current };
      if (next[row.applicationId]) delete next[row.applicationId];
      else next[row.applicationId] = row;
      return next;
    });

  const toggleAllVisible = () =>
    setSelected((current) => {
      const next = { ...current };
      rows.forEach((row) => {
        if (allVisibleSelected) delete next[row.applicationId];
        else next[row.applicationId] = row;
      });
      return next;
    });

  const requestChange = (applicationIds: string[], status: ApplicationStatusValue, reason = "", reasonOnly = false) => {
    resetSave();
    setNotice(null);
    const label = statusCounts.find((entry) => entry.value === status)?.label ?? status;
    setPendingChange({ applicationIds, status, label, reason, reasonOnly });
  };

  const saveChange = async () => {
    if (!pendingChange) return;
    try {
      const reason = pendingChange.reason.trim();
      const result = await updateStatuses(
        pendingChange.reasonOnly
          ? // Editing the reason only; an empty box removes it.
            { applicationIds: pendingChange.applicationIds, rejectionReason: reason || null }
          : {
              applicationIds: pendingChange.applicationIds,
              status: pendingChange.status,
              ...(pendingChange.status === "REJECTED" && reason ? { rejectionReason: reason } : {}),
            },
      ).unwrap();
      setNotice(pendingChange.reasonOnly ? `${result.message}: rejection reason saved.` : `${result.message} to ${pendingChange.label}.`);
      setSelected((current) => {
        const next = { ...current };
        pendingChange.applicationIds.forEach((id) => delete next[id]);
        return next;
      });
      setPendingChange(null);
    } catch {
      // The error is shown in the dialog.
    }
  };

  const resetPage = <T,>(setter: (value: T) => void) => (value: T) => {
    setter(value);
    setPage(1);
  };

  const selectClass = "h-8 w-full appearance-none rounded-md border border-slate-200 bg-white px-2.5 pr-7 text-[10px] text-slate-700 outline-none focus:border-cyan-300 focus:ring-2 focus:ring-cyan-100";

  return (
    <div className="-m-3 min-h-full bg-slate-50/60 p-3 pb-5 text-slate-800 sm:p-4">
      <div className="mx-auto w-full max-w-[1500px] space-y-3">
        {breadcrumb}

        <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-cyan-50 px-2 py-1 text-[10px] font-bold text-cyan-600">{drive.code}</span>
                <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-semibold ${driveBadgeStyles[drive.status]}`}>{drive.statusLabel}</span>
              </div>
              <h1 className="mt-2 text-lg font-bold tracking-tight text-slate-900 sm:text-2xl" title={drive.roles.map((role) => role.jobRole).join(", ")}>
                {drive.company.name} - {drive.roleLabel}
              </h1>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] font-medium text-slate-600 sm:text-xs">
                <span className="inline-flex items-center gap-1.5"><CalendarDays size={14} className="text-slate-400" />{drive.driveDateLabel}{drive.driveTime ? `, ${drive.driveTime}` : ""}</span>
                <span className="inline-flex items-center gap-1.5"><Users size={14} className="text-slate-400" />{drive.applicants} applicant{drive.applicants === 1 ? "" : "s"}</span>
                <span className="inline-flex items-center gap-1.5"><ShieldCheck size={14} className="text-slate-400" />{drive.venue}</span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:min-w-[420px] xl:grid-cols-6">
              {tiles.map((entry) => (
                <button
                  key={entry.value}
                  type="button"
                  title={`Show ${entry.label} students`}
                  onClick={() => resetPage(setStatusFilter)(statusFilter === entry.value ? "" : entry.value)}
                  className={`rounded-lg px-3 py-2 text-left transition ${statusFilter === entry.value ? "bg-cyan-50 ring-1 ring-cyan-300" : "bg-slate-50 hover:bg-slate-100"}`}
                >
                  <p className="text-lg font-bold leading-none text-slate-800">{entry.count}</p>
                  <p className="mt-1 truncate text-[9px] font-medium text-slate-500">{entry.label}</p>
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-col gap-3 border-b border-slate-200 px-3 py-3 sm:px-4 sm:py-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <h2 className="text-sm font-bold text-slate-900 sm:text-base">Applied Students</h2>
              <p className="mt-0.5 text-[10px] text-slate-500">Select students to update their status or export their results.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="relative block w-[200px]">
                <span className="sr-only">Search students</span>
                <Search size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="Search name, register no..." className="h-8 w-full rounded-md border border-slate-200 pl-8 pr-2 text-[10px] text-slate-700 outline-none focus:border-cyan-300 focus:ring-2 focus:ring-cyan-100" />
              </label>
              <label className="relative block w-[140px]">
                <span className="sr-only">Filter by student status</span>
                <select value={statusFilter} onChange={(event) => resetPage(setStatusFilter)(event.target.value as ApplicationStatusValue | "")} className={selectClass}>
                  <option value="">All Status</option>
                  {statusCounts.map((entry) => <option key={entry.value} value={entry.value}>{entry.label} ({entry.count})</option>)}
                </select>
                <ChevronDown size={13} className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
              </label>
              <label className="relative block w-[140px]">
                <span className="sr-only">Filter by department</span>
                <select value={departmentFilter} onChange={(event) => resetPage(setDepartmentFilter)(event.target.value)} className={selectClass}>
                  <option value="">All Departments</option>
                  {filters.departments.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
                <ChevronDown size={13} className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
              </label>
              {multipleRoles && (
                <label className="relative block w-[150px]">
                  <span className="sr-only">Filter by job role</span>
                  <select value={roleFilter} onChange={(event) => resetPage(setRoleFilter)(event.target.value)} className={selectClass}>
                    <option value="">All Roles</option>
                    {filters.roles.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                  </select>
                  <ChevronDown size={13} className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
                </label>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-cyan-50/40 px-3 py-2.5 sm:px-4">
            <p className="text-[10px] font-semibold text-slate-600">
              {selectedIds.length} student{selectedIds.length === 1 ? "" : "s"} selected
              {selectedIds.length > 0 && (
                <button type="button" onClick={() => setSelected({})} className="ml-2 font-semibold text-cyan-600 hover:underline">Clear</button>
              )}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <label className="relative block w-[140px]">
                <span className="sr-only">Status for selected students</span>
                <select
                  value=""
                  disabled={selectedIds.length === 0 || saving}
                  onChange={(event) => {
                    const status = event.target.value as ApplicationStatusValue;
                    if (status) requestChange(selectedIds, status);
                  }}
                  className={`${selectClass} font-medium disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400`}
                >
                  <option value="">Apply status</option>
                  {statusCounts.map((entry) => <option key={entry.value} value={entry.value}>{entry.label}</option>)}
                </select>
                <ChevronDown size={13} className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
              </label>
              <button
                type="button"
                disabled={selectedIds.length === 0}
                onClick={() => {
                  exportApplicants(drive.code, Object.values(selected));
                  setNotice(`Exported ${selectedIds.length} student record${selectedIds.length === 1 ? "" : "s"}.`);
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-cyan-300 bg-white px-3 text-[10px] font-semibold text-cyan-600 transition hover:bg-cyan-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400"
              >
                <Download size={14} />Export Excel
              </button>
            </div>
          </div>

          {notice && <p className="border-b border-emerald-100 bg-emerald-50 px-4 py-2 text-[11px] font-medium text-emerald-700">{notice}</p>}

          <div className={`overflow-x-auto transition-opacity ${isFetching ? "opacity-60" : ""}`} aria-busy={isFetching}>
            <table className="w-full min-w-[1080px] border-collapse text-left">
              <thead>
                <tr className="bg-slate-50 text-[10px] font-semibold text-slate-600 sm:text-xs">
                  <th className="w-10 px-3 py-3 sm:px-4"><input type="checkbox" aria-label="Select all visible students" checked={allVisibleSelected} onChange={toggleAllVisible} className="h-3.5 w-3.5 accent-cyan-600" /></th>
                  <th className="px-3 py-3 sm:px-4">Student</th>
                  <th className="px-3 py-3 sm:px-4">Student ID</th>
                  <th className="px-3 py-3 sm:px-4">Department</th>
                  <th className="px-3 py-3 sm:px-4">Batch</th>
                  {multipleRoles && <th className="px-3 py-3 sm:px-4">Job Role</th>}
                  <th className="px-3 py-3 sm:px-4">Applied On</th>
                  <th className="px-3 py-3 sm:px-4">Status</th>
                  <th className="px-3 py-3 sm:px-4">Update Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.applicationId} className="border-t border-slate-100 text-[10px] transition hover:bg-cyan-50/20 sm:text-xs">
                    <td className="px-3 py-3 sm:px-4"><input type="checkbox" aria-label={`Select ${row.student.name ?? row.student.email}`} checked={Boolean(selected[row.applicationId])} onChange={() => toggleRow(row)} className="h-3.5 w-3.5 accent-cyan-600" /></td>
                    <td className="px-3 py-3 sm:px-4"><p className="font-bold text-slate-800">{row.student.name || row.student.email}</p><p className="mt-0.5 text-[10px] text-slate-500">{row.student.department.name}</p></td>
                    <td className="px-3 py-3 font-semibold text-cyan-600 sm:px-4">{row.student.registrationNumber}</td>
                    <td className="px-3 py-3 font-medium text-slate-600 sm:px-4">{row.student.department.name}</td>
                    <td className="px-3 py-3 text-slate-600 sm:px-4">{row.student.batch ?? "—"}</td>
                    {multipleRoles && <td className="px-3 py-3 text-slate-600 sm:px-4">{row.role.jobRole}</td>}
                    <td className="px-3 py-3 text-slate-600 sm:px-4">{row.appliedOnLabel}</td>
                    <td className="px-3 py-3 sm:px-4">
                      <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-[10px] font-semibold ${applicantStatusStyles[row.status]}`}>{row.statusLabel}</span>
                      {row.currentRoundLabel && <p className="mt-1 text-[10px] text-slate-500">{row.currentRoundLabel}</p>}
                      {row.status === "REJECTED" && (
                        <div className="mt-1 max-w-[220px]">
                          {row.rejectionReason && (
                            <p className="truncate text-[10px] text-rose-600" title={row.rejectionReason}>Reason: {row.rejectionReason}</p>
                          )}
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => requestChange([row.applicationId], "REJECTED", row.rejectionReason ?? "", true)}
                            className="text-[10px] font-semibold text-cyan-600 hover:underline disabled:opacity-50"
                          >
                            {row.rejectionReason ? "Edit reason" : "Add reason"}
                          </button>
                        </div>
                      )}
                    </td>
                    <td className="px-3 py-3 sm:px-4">
                      <label className="relative block w-[140px]">
                        <span className="sr-only">Update status for {row.student.name ?? row.student.email}</span>
                        <select value={row.status} disabled={saving} onChange={(event) => requestChange([row.applicationId], event.target.value as ApplicationStatusValue)} className={`${selectClass} font-medium`}>
                          {statusCounts.map((entry) => <option key={entry.value} value={entry.value}>{entry.label}</option>)}
                        </select>
                        <ChevronDown size={13} className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-slate-400" />
                      </label>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {rows.length === 0 && (
              <p className="px-4 py-10 text-center text-xs text-slate-500">
                {drive.applicants === 0 && statusCounts.every((entry) => entry.count === 0) ? "No students have applied to this drive yet." : "No students match your filters."}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-3 py-3 text-[10px] text-slate-500 sm:px-4">
            <p>Showing {rows.length} of {pagination.total} applied students</p>
            {totalPages > 1 && (
              <div className="flex items-center gap-1.5">
                <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage(page - 1)} className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 disabled:opacity-40">
                  <ChevronRight size={13} className="rotate-180" />
                </button>
                <span>Page {page} of {totalPages}</span>
                <button type="button" aria-label="Next page" disabled={page >= totalPages} onClick={() => setPage(page + 1)} className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 disabled:opacity-40">
                  <ChevronRight size={13} />
                </button>
              </div>
            )}
          </div>
        </section>

        {pendingChange && (
          <StatusConfirmationDialog
            title={pendingChange.reasonOnly ? "Rejection reason" : "Confirm student status"}
            message={
              pendingChange.reasonOnly
                ? "Why was this student rejected? Leave it empty to remove the reason."
                : `Save ${pendingChange.label} for ${pendingChange.applicationIds.length === 1 ? "this student" : `${pendingChange.applicationIds.length} selected students`}?`
            }
            error={saveError ? getErrorMessage(saveError, "Couldn't save the status. Try again.") : null}
            saving={saving}
            onCancel={() => setPendingChange(null)}
            onConfirm={() => void saveChange()}
          >
            {pendingChange.status === "REJECTED" && (
              <RejectionReasonField
                value={pendingChange.reason}
                suggestions={data.rejectionReasonSuggestions}
                disabled={saving}
                onChange={(reason) => setPendingChange((current) => (current ? { ...current, reason } : current))}
              />
            )}
          </StatusConfirmationDialog>
        )}
      </div>
    </div>
  );
}

function RejectionReasonField({
  value,
  suggestions,
  disabled,
  onChange,
}: {
  value: string;
  suggestions: string[];
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <div className="mt-3">
      <label htmlFor="rejection-reason" className="block text-[10px] font-semibold text-slate-600">
        Rejection reason <span className="font-normal text-slate-400">(optional)</span>
      </label>
      <textarea
        id="rejection-reason"
        value={value}
        disabled={disabled}
        maxLength={REJECTION_REASON_MAX}
        rows={3}
        onChange={(event) => onChange(event.target.value)}
        placeholder="e.g. Did not clear technical round"
        className="mt-1 w-full resize-none rounded-md border border-slate-200 px-2.5 py-2 text-xs text-slate-700 outline-none focus:border-cyan-300 focus:ring-2 focus:ring-cyan-100"
      />
      <div className="mt-1 flex items-start justify-between gap-2">
        <div className="flex flex-wrap gap-1">
          {suggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              disabled={disabled}
              onClick={() => onChange(suggestion)}
              className={`rounded-full border px-2 py-0.5 text-[10px] font-medium transition ${value.trim() === suggestion ? "border-rose-300 bg-rose-50 text-rose-700" : "border-slate-200 text-slate-600 hover:border-rose-200 hover:bg-rose-50/50"}`}
            >
              {suggestion}
            </button>
          ))}
        </div>
        <span className="shrink-0 text-[9px] text-slate-400">{value.length}/{REJECTION_REASON_MAX}</span>
      </div>
    </div>
  );
}
