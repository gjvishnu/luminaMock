import {
  ArrowRight,
  Building2,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Download,
  FileText,
  Home,
  ListChecks,
  MapPin,
  Pencil,
  Search,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";
import { PieChart } from "@mui/x-charts/PieChart";
import { type ReactNode, useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  type ApplicationStatusValue,
  type DriveDepartmentRow,
  type DriveOverview,
  type DriveStudentGroup,
  type DriveStudentRow,
  useGetDriveOverviewQuery,
  useGetDriveQuery,
  useGetDriveStudentsQuery,
} from "../redux/api";
import { getCatalogRecordId } from "./formHelpers";
import { JdDocumentButton } from "./student/shared/JdDocumentButton";
import { ErrorState, LoadingState } from "./feedback/DataStates";
import { getErrorMessage } from "./feedback/errorMessage";
import { downloadExcel, type ExcelRow } from "./exportExcel";
import { SelectPageCheckbox, SelectRowCheckbox, SelectionSummary } from "./selection/SelectionControls";
import { useRowSelection, type RowSelection } from "./selection/useRowSelection";

// Every number and label on this screen comes from GET /api/drives/:id/overview
// and GET /api/drives/:id/students; only icons, colors and layout live here.

const SUMMARY_TAB = "SUMMARY";
const STUDENTS_PAGE_SIZE = 10;
const SEARCH_DELAY_MS = 300;

const STEP_STYLES = [
  { color: "text-blue-600", border: "border-blue-500" },
  { color: "text-emerald-600", border: "border-emerald-500" },
  { color: "text-cyan-500", border: "border-cyan-500" },
  { color: "text-orange-500", border: "border-orange-400" },
  { color: "text-violet-600", border: "border-violet-500" },
  { color: "text-amber-600", border: "border-amber-500" },
];

function getStepIcon(key: string, index: number) {
  if (key === "ELIGIBLE") return Users;
  if (key === "APPLIED") return FileText;
  if (key === "SHORTLISTED") return ListChecks;
  if (key === "SELECTED") return ShieldCheck;
  return index % 2 === 0 ? UserCheck : ClipboardCheck;
}

const STATUS_TONES: Record<ApplicationStatusValue, string> = {
  APPLIED: "bg-slate-100 text-slate-600",
  SHORTLISTED: "bg-cyan-50 text-cyan-700",
  INTERVIEW: "bg-orange-50 text-orange-600",
  SELECTED: "bg-emerald-50 text-emerald-700",
  REJECTED: "bg-rose-50 text-rose-600",
  WITHDRAWN: "bg-slate-100 text-slate-500",
};

const formatRate = (rate: number | null) => (rate === null ? "—" : `${rate.toFixed(1)}%`);

const formatShortDate = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(value))
    : "—";

// Departments are ticked in the Applications Summary; "No department" has no id.
const getDepartmentRowId = (row: DriveDepartmentRow) => row.department.id ?? "none";

// "Download Report": the drive's title and schedule, then only the ticked department rows.
async function downloadReport(overview: DriveOverview, rows: DriveDepartmentRow[]) {
  const lines: ExcelRow[] = [
    [overview.header.title],
    ...overview.schedule.map((line) => [line.label, line.value]),
    [],
    ["Department", "Eligible", "Applied", "Not Applied", "Shortlisted", "Interview In Progress", "Selected", "Rejected", "Application Rate"],
    ...rows.map((row) => [
      row.department.name || "No department",
      row.eligible,
      row.applied,
      row.notApplied,
      row.shortlisted,
      row.interviewInProgress,
      row.selected,
      row.rejected,
      formatRate(row.appliedRate),
    ]),
  ];
  // Bold: the drive title and the table header.
  await downloadExcel(`${overview.header.title}_report`, lines, {
    sheetName: "Drive Report",
    boldRows: [0, overview.schedule.length + 2],
    freezeRows: 0,
  });
}

export const DriveDetails = () => {
  const navigate = useNavigate();
  const { driveId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const roleId = searchParams.get("roleId") ?? undefined;
  const [activeTab, setActiveTab] = useState<string>(SUMMARY_TAB);

  const { data, error, isLoading, isFetching, refetch } = useGetDriveOverviewQuery(
    { driveId: driveId ?? "", roleId },
    { skip: !driveId, refetchOnMountOrArgChange: true },
  );
  // Ticks belong to one job role: switching roles starts with none ticked.
  const selection = useRowSelection(data?.departments.rows ?? [], getDepartmentRowId, data?.roleId ?? "");

  if (isLoading || (!data && isFetching)) {
    return <LoadingState label="Loading drive details..." />;
  }

  if (error || !data) {
    return (
      <ErrorState
        title="Couldn't load this campus drive"
        message={getErrorMessage(
          error,
          "The drive may have been removed, or the server couldn't be reached. Try again in a moment.",
        )}
        onRetry={() => void refetch()}
        secondaryAction={{ label: "Back to Campus Drives", onClick: () => navigate("/campusdrive") }}
      />
    );
  }

  const { header } = data;
  const selectRole = (nextRoleId: string) => {
    setSearchParams({ roleId: nextRoleId }, { replace: true });
    setActiveTab(SUMMARY_TAB);
  };

  return (
    <div className="min-h-screen bg-slate-50/50 p-3 text-slate-800 sm:p-4">
      <div className={`mx-auto w-full max-w-[1500px] space-y-3 pb-5 transition-opacity ${isFetching ? "opacity-70" : ""}`}>
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs">
          <button type="button" onClick={() => navigate("/dashboard")} className="text-cyan-600 transition hover:text-cyan-700" aria-label="Home">
            <Home size={16} />
          </button>
          <ChevronRight size={13} className="text-slate-400" />
          <button type="button" onClick={() => navigate("/campusdrive")} className="font-medium text-slate-500 transition hover:text-cyan-600">
            Campus Drives
          </button>
          <ChevronRight size={13} className="text-slate-400" />
          <span className="font-bold text-slate-900">Drive Details</span>
        </nav>

        <section className="rounded-xl border border-gray-200 bg-white px-3 py-3 shadow-sm sm:px-5 sm:py-4">
          <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-start">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-slate-900 sm:text-2xl">{header.title?.trim() || "Untitled drive"}</h1>
                {header.statusLabel && (
                  <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${header.status === "COMPLETED" ? "bg-emerald-50 text-emerald-700" : header.status === "CANCELLED" ? "bg-rose-50 text-rose-600" : header.status === "DRAFT" ? "bg-slate-100 text-slate-600" : "bg-cyan-50 text-cyan-500"}`}>
                    {header.statusLabel}
                  </span>
                )}
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] font-medium text-slate-600 sm:text-xs">
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays size={14} className="text-slate-400" />
                  {header.driveDate && header.driveDateLabel ? header.driveDateLabel : <span className="text-slate-400">Date not scheduled</span>}
                  {header.driveTime ? `, ${header.driveTime}` : ""}
                </span>
                {header.venue && (
                  <span className="inline-flex items-center gap-1.5"><MapPin size={14} className="text-slate-400" />{header.venue}</span>
                )}
                {header.ctcPackage && (
                  <span className="inline-flex items-center gap-1.5"><span className="text-base leading-none text-slate-400">₹</span>{header.ctcPackage}</span>
                )}
                {header.company?.name && (
                  <span className="inline-flex items-center gap-1.5"><Building2 size={14} className="text-slate-400" />{header.company.name}</span>
                )}
              </div>
              {data.roles.length > 1 && (
                <label className="mt-3 flex items-center gap-2 text-[11px] font-semibold text-slate-600 sm:text-xs">
                  Job role
                  <select
                    value={data.roleId}
                    onChange={(event) => selectRole(event.target.value)}
                    className="h-8 rounded-md border border-slate-300 bg-white px-2 text-xs font-medium text-slate-700 outline-none focus:border-cyan-400"
                  >
                    {data.roles.map((role) => (
                      <option key={role.id} value={role.id}>
                        {[role.jobRole || "Untitled role", role.ctcPackage].filter(Boolean).join(" · ")}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <SelectionSummary selection={selection} />
              <button type="button" onClick={() => navigate(`/campusdrive/${data.driveId}/edit`)} className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 sm:h-9">
                <Pencil size={14} /> Edit Drive
              </button>
              <button
                type="button"
                onClick={() => void downloadReport(data, data.departments.rows.filter(selection.isSelected))}
                disabled={selection.count === 0}
                title={selection.count === 0 ? "Tick departments in the Applications Summary to download them" : undefined}
                className="inline-flex h-8 items-center gap-1.5 rounded-md bg-cyan-500 px-3 text-xs font-semibold text-white shadow-sm transition hover:bg-cyan-600 disabled:cursor-not-allowed disabled:opacity-50 sm:h-9"
              >
                <Download size={14} /> Download Report
              </button>
            </div>
          </div>
        </section>

        <div className="grid gap-3 lg:grid-cols-[1.55fr_1fr]">
          <FunnelCard funnel={data.funnel} />
          <StatusCard breakdown={data.statusBreakdown} />
        </div>

        <DriveInfoGrid overview={data} />

        <DriveTabs overview={data} activeTab={activeTab} onTabChange={setActiveTab} selection={selection} />
      </div>
    </div>
  );
};

function FunnelCard({ funnel }: { funnel: DriveOverview["funnel"] }) {
  const noActivity = funnel.length > 0 && funnel.every((step) => step.count === 0);

  return (
    <section className="min-w-0 rounded-xl border border-gray-200 bg-white p-3 shadow-sm sm:p-4">
      <h2 className="text-sm font-bold text-slate-900 sm:text-base">Application &amp; Selection Overview</h2>
      {funnel.length === 0 ? (
        <EmptyNote title="No selection stages yet" message="Add a selection process to this role to track students through each round." />
      ) : (
      <>
      <div className="mt-4 overflow-x-auto pb-1">
        <div className="flex items-start justify-between gap-1 px-2" style={{ minWidth: `${funnel.length * 115}px` }}>
          {funnel.map((step, index) => {
            const Icon = getStepIcon(step.key, index);
            const style = STEP_STYLES[index % STEP_STYLES.length];
            return (
              <div key={step.key} className="flex min-w-0 flex-1 items-start">
                <div className="flex min-w-[82px] flex-1 flex-col items-center text-center">
                  <div className={`flex h-11 w-11 items-center justify-center rounded-full border-2 bg-white ${style.border} ${style.color}`}>
                    <Icon size={20} />
                  </div>
                  <p className="mt-2 text-sm font-bold text-slate-800">{step.count}</p>
                  <p className="mt-0.5 max-w-[96px] text-[9px] font-medium leading-tight text-slate-500 sm:text-[10px]">
                    {step.round ? `Round ${step.round}: ` : ""}
                    {step.label}
                  </p>
                  <p className="mt-1 text-[10px] font-semibold text-slate-400">{step.percentageLabel}</p>
                </div>
                {index < funnel.length - 1 && <ArrowRight size={22} className="mt-3 shrink-0 text-slate-300" />}
              </div>
            );
          })}
        </div>
      </div>
      {noActivity && (
        <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-center text-[10px] text-slate-500 sm:text-xs">
          No eligible students or applications for this role yet. Counts update as students apply and move through the rounds.
        </p>
      )}
      </>
      )}
    </section>
  );
}

function StatusCard({ breakdown }: { breakdown: DriveOverview["statusBreakdown"] }) {
  const slices = breakdown.segments
    .filter((segment) => segment.count > 0)
    .map((segment, index) => ({ id: index, value: segment.count, label: segment.label, color: segment.color }));

  return (
    <section className="min-w-0 rounded-xl border border-gray-200 bg-white p-3 shadow-sm sm:p-4">
      <h2 className="text-sm font-bold text-slate-900 sm:text-base">{breakdown.title || "Application Status"}</h2>
      {breakdown.segments.length === 0 ? (
        <EmptyNote title="No application statuses" message="Status counts will appear here once students apply for this role." />
      ) : (
      <div className="mt-2 flex flex-col items-center justify-center gap-2 sm:flex-row sm:justify-between sm:gap-4">
        <div className="relative flex shrink-0 items-center justify-center">
          <PieChart
            series={[{ data: slices.length ? slices : [{ id: 0, value: 1, label: "", color: "#eef1f6" }], innerRadius: 43, outerRadius: 80, paddingAngle: 1, cornerRadius: 1, arcLabel: () => "" }]}
            width={190}
            height={180}
            hideLegend
            margin={{ top: 3, bottom: 3, left: 3, right: 3 }}
            slotProps={{ tooltip: { trigger: "none" } }}
          />
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-lg font-bold leading-none text-slate-800">{breakdown.total}</span>
            <span className="mt-1 text-[10px] font-semibold text-slate-500">{breakdown.totalLabel}</span>
          </div>
        </div>
        <div className="min-w-0 flex-1 space-y-2 pr-1">
          {breakdown.segments.map((segment) => (
            <div key={segment.key} className="flex min-w-0 items-center gap-2 text-[10px] font-medium text-slate-600 sm:text-[11px]">
              <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ backgroundColor: segment.color }} />
              <span className="min-w-0 flex-1 truncate">{segment.label}</span>
              <span className="shrink-0 font-semibold text-slate-600">
                {segment.count} ({segment.percentageLabel})
              </span>
            </div>
          ))}
          {breakdown.withdrawn > 0 && (
            <p className="text-[10px] text-slate-400">{breakdown.withdrawn} withdrawn (not counted)</p>
          )}
          {breakdown.total === 0 && (
            <p className="pt-1 text-[10px] text-slate-400">No applications yet. The chart fills in as students apply.</p>
          )}
        </div>
      </div>
      )}
    </section>
  );
}

function DepartmentCard({ departments }: { departments: DriveOverview["departments"] }) {
  const rows = departments.rows.filter((row) => row.eligible > 0 || row.department.id !== null);
  const maxEligible = Math.max(1, ...rows.map((row) => row.eligible));

  return (
    <section className="min-w-0 overflow-hidden rounded-xl border border-gray-200 bg-white p-3 shadow-sm sm:p-4">
      <h2 className="text-sm font-bold text-slate-900 sm:text-base">Department-wise Eligible Students</h2>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[420px] border-collapse text-left text-[10px] sm:text-xs">
          <thead>
            <tr className="bg-slate-50 text-slate-600">
              <th className="px-2 py-2 font-semibold">Department</th>
              <th className="px-2 py-2 font-semibold">Eligible Students</th>
              <th className="px-2 py-2 text-right font-semibold">Percentage</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={3} className="px-2 py-6 text-center text-slate-500">No departments or eligible students for this role yet.</td>
              </tr>
            )}
            {rows.map((row) => (
              <tr key={row.department.id ?? "none"} className="border-b border-slate-100 last:border-0">
                <td className="px-2 py-1.5 font-medium text-slate-600">{row.department.name || "No department"}</td>
                <td className="px-2 py-1.5">
                  <div className="flex items-center gap-2">
                    <span className="w-7 shrink-0 font-semibold text-slate-700">{row.eligible}</span>
                    <span className="h-1.5 w-full max-w-[180px] rounded-full bg-slate-100">
                      <span className="block h-full rounded-full bg-cyan-500" style={{ width: `${(row.eligible / maxEligible) * 100}%` }} />
                    </span>
                  </div>
                </td>
                <td className="px-2 py-1.5 text-right font-semibold text-slate-600">{formatRate(row.eligibleShare)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function InfoCard({ title, className = "", children }: { title: string; className?: string; children: ReactNode }) {
  return (
    <section className={`min-w-0 rounded-xl border border-gray-200 bg-white p-3 shadow-sm sm:p-4 ${className}`}>
      <h2 className="text-sm font-bold text-slate-900 sm:text-base">{title}</h2>
      <div className="mt-3 text-[10px] sm:text-xs">{children}</div>
    </section>
  );
}

function FactGrid({ facts }: { facts: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {facts.map((fact) => (
        <div key={fact.label} className="min-w-0 rounded-lg border border-slate-100 bg-slate-50/50 px-2.5 py-2">
          <dt className="truncate font-medium text-slate-400">{fact.label}</dt>
          <dd className="mt-0.5 wrap-break-word font-semibold text-slate-700">{fact.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Chips({ items, tone, emptyMessage }: { items: { key: string; label: string }[]; tone: string; emptyMessage: string }) {
  if (!items.length) return <p className="text-slate-400">{emptyMessage}</p>;
  return (
    <div className="flex flex-wrap gap-1.5">
      {items.map((item) => (
        <span key={item.key} className={`rounded-full px-2 py-0.5 text-[10px] font-semibold sm:text-[11px] ${tone}`}>
          {item.label}
        </span>
      ))}
    </div>
  );
}

/** Empty / error placeholder used inside cards, so no card is ever blank. */
function EmptyNote({ title, message, onRetry }: { title: string; message?: string; onRetry?: () => void }) {
  return (
    <div className="mt-3 flex flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/50 px-3 py-5 text-center">
      <p className="text-[11px] font-semibold text-slate-600 sm:text-xs">{title}</p>
      {message && <p className="mt-1 max-w-sm text-[10px] text-slate-400 sm:text-[11px]">{message}</p>}
      {onRetry && (
        <button type="button" onClick={onRetry} className="mt-2 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-cyan-600 transition hover:border-cyan-300 sm:text-xs">
          Try again
        </button>
      )}
    </div>
  );
}

const SELECTION_PROCESS_LABEL = "Selection Process";
const isBlank = (value: string | number | null | undefined) => value === null || value === undefined || String(value).trim() === "";
const show = (value: string | number | null | undefined) => (isBlank(value) ? "Not specified" : value);

// Schedule and job facts come from the overview; eligibility, skills and the JD
// come from GET /api/drives/:id for the selected role. Cards are paired by
// height (Department + Eligibility, Schedule + Skills/JD) so no row leaves a gap.
function DriveInfoGrid({ overview }: { overview: DriveOverview }) {
  const [showFullJd, setShowFullJd] = useState(false);
  const { data: drive, isLoading, isError, refetch } = useGetDriveQuery(overview.driveId);
  const role =
    drive?.roles?.find((item) => String(item.id) === overview.roleId) ??
    (drive?.roles?.length === 1 ? drive.roles[0] : undefined);

  const departments = (role?.departments ?? []).map((item) => ({ key: getCatalogRecordId(item), label: item.name }));
  const skills = (role?.skills ?? []).map((item) => ({ key: getCatalogRecordId(item), label: item.skill }));
  const otherCriteria = (role?.otherCriteria ?? []).filter((item) => item.trim());
  const jobDescription = role?.jobDescription?.trim();

  const eligibilityFacts = [
    { label: role?.degrees && role.degrees.length > 1 ? "Degrees" : "Degree", value: role?.degrees?.length ? role.degrees.join(", ") : null },
    { label: "Graduation Year", value: role?.graduationYears?.length ? role.graduationYears.join(", ") : null },
    { label: "Minimum CGPA", value: role?.minimumCgpa },
    { label: "Maximum Backlogs", value: role?.maximumBacklogs },
    ...(otherCriteria.length ? [{ label: "Other Criteria", value: otherCriteria.join(", ") }] : []),
  ];
  const hasEligibility = departments.length > 0 || eligibilityFacts.some((fact) => !isBlank(fact.value));

  const schedule = overview.schedule ?? [];
  const selectionProcess = overview.selectionProcess ?? [];
  const scheduleFacts = schedule.filter((line) => line.label !== SELECTION_PROCESS_LABEL);
  const selectionLine = schedule.find((line) => line.label === SELECTION_PROCESS_LABEL && !isBlank(line.value));

  // Shared by the cards fed from GET /api/drives/:id.
  const roleNote = isLoading ? (
    <p className="py-5 text-center text-slate-400">Loading role details...</p>
  ) : isError ? (
    <EmptyNote title="Couldn't load the role details" message="The server couldn't be reached." onRetry={() => void refetch()} />
  ) : !role ? (
    <EmptyNote title="No details found for this role" message="It may have been removed from the drive. Refresh the page or edit the drive." />
  ) : null;

  return (
    <>
      <div className="grid gap-3 lg:grid-cols-2">
        <DepartmentCard departments={overview.departments} />
        <InfoCard title="Eligibility">
          {roleNote ??
            (hasEligibility ? (
              <div className="space-y-3">
                <FactGrid facts={eligibilityFacts.map((fact) => ({ label: fact.label, value: show(fact.value) }))} />
                <div>
                  <p className="mb-1.5 font-medium text-slate-400">Departments</p>
                  <Chips items={departments} tone="bg-cyan-50 text-cyan-700" emptyMessage="No departments specified." />
                </div>
              </div>
            ) : (
              <EmptyNote title="No eligibility criteria set" message="Every student can apply. Edit the drive to add degree, CGPA, backlog or department criteria." />
            ))}
        </InfoCard>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        <InfoCard title="Schedule & Role">
          {scheduleFacts.length === 0 && selectionProcess.length === 0 && !selectionLine ? (
            <EmptyNote title="No schedule added yet" message="Edit the drive to add the date, venue and job details." />
          ) : (
            <div className="space-y-3">
              {scheduleFacts.length > 0 && <FactGrid facts={scheduleFacts.map((line) => ({ label: line.label, value: show(line.value) }))} />}
              <div>
                <p className="mb-1.5 font-medium text-slate-400">{SELECTION_PROCESS_LABEL}</p>
                {selectionProcess.length > 0 ? (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {selectionProcess.map((step, index) => (
                      <span key={step.round} className="inline-flex items-center gap-1.5">
                        <span className="rounded-md border border-slate-200 bg-white px-2 py-1 font-semibold text-slate-700">
                          <span className="text-cyan-600">R{step.round}</span> · {step.title || step.process}
                        </span>
                        {index < selectionProcess.length - 1 && <ArrowRight size={13} className="text-slate-300" />}
                      </span>
                    ))}
                  </div>
                ) : selectionLine ? (
                  <p className="font-semibold text-slate-700">{selectionLine.value}</p>
                ) : (
                  <p className="text-slate-400">No selection rounds added.</p>
                )}
              </div>
            </div>
          )}
        </InfoCard>

        <div className="flex min-w-0 flex-col gap-3">
          <InfoCard title="Skills Required">
            {roleNote ?? <Chips items={skills} tone="bg-violet-50 text-violet-700" emptyMessage="No skills listed for this role." />}
          </InfoCard>
          <InfoCard title="Job Description" className="flex-1">
            {roleNote ?? (
              <>
                {jobDescription ? (
                  <>
                    <p className={`whitespace-pre-line leading-relaxed text-slate-600 ${showFullJd ? "" : "line-clamp-4"}`}>{jobDescription}</p>
                    {jobDescription.length > 240 && (
                      <button type="button" onClick={() => setShowFullJd((value) => !value)} className="mt-1 font-semibold text-cyan-600 hover:text-cyan-700">
                        {showFullJd ? "Show less" : "Show more"}
                      </button>
                    )}
                  </>
                ) : (
                  !role?.jdPdfUrl && <p className="text-slate-400">No job description or JD document added for this role.</p>
                )}
                <JdDocumentButton jdPdfUrl={role?.jdPdfUrl} jdFile={role?.jdFile} className="mt-2" />
              </>
            )}
          </InfoCard>
        </div>
      </div>
    </>
  );
}

function DriveTabs({
  overview,
  activeTab,
  onTabChange,
  selection,
}: {
  overview: DriveOverview;
  activeTab: string;
  onTabChange: (tab: string) => void;
  selection: RowSelection<DriveDepartmentRow>;
}) {
  const group = (activeTab === SUMMARY_TAB ? "APPLIED" : activeTab) as DriveStudentGroup;
  // Also loaded on the summary tab, for the tab counts.
  const { data: tabsData, isLoading: tabsLoading, isError: tabsError, refetch: refetchTabs } = useGetDriveStudentsQuery({
    driveId: overview.driveId,
    roleId: overview.roleId,
    group,
    pageSize: 1,
  });

  return (
    <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
      <div className="overflow-x-auto border-b border-gray-200 px-3 pt-2 sm:px-4">
        <div className="flex min-w-max gap-5">
          {[{ key: SUMMARY_TAB, label: "Applications Summary", count: null as number | null }, ...(tabsData?.tabs ?? [])].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => onTabChange(tab.key)}
              className={`border-b-2 px-1 pb-2 pt-1 text-[10px] font-semibold transition sm:text-xs ${activeTab === tab.key ? "border-cyan-500 text-cyan-500" : "border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900"}`}
            >
              {tab.label}
              {tab.count !== null ? ` (${tab.count})` : ""}
            </button>
          ))}
          {tabsLoading && <span className="self-center pb-2 text-[10px] text-slate-400 sm:text-xs">Loading student lists...</span>}
          {tabsError && !tabsData && (
            <span className="self-center pb-2 text-[10px] text-rose-500 sm:text-xs">
              Couldn&apos;t load student lists.{" "}
              <button type="button" onClick={() => void refetchTabs()} className="font-semibold text-cyan-600 hover:text-cyan-700">
                Try again
              </button>
            </span>
          )}
        </div>
      </div>
      {activeTab === SUMMARY_TAB ? (
        <ApplicationsSummary departments={overview.departments} selection={selection} />
      ) : (
        <StudentsTab key={`${overview.roleId}-${activeTab}`} overview={overview} group={activeTab as DriveStudentGroup} />
      )}
    </section>
  );
}

const summaryCell = (value: number, rate: number | null, color: string) => (
  <span className={`font-semibold ${color}`}>
    {value} <span className="text-[10px]">({formatRate(rate)})</span>
  </span>
);

function SummaryRow({ row, total = false, selection }: { row: DriveDepartmentRow; total?: boolean; selection: RowSelection<DriveDepartmentRow> }) {
  return (
    <tr className={total ? "bg-slate-50 font-bold text-slate-800" : "border-b border-slate-100 last:border-0"}>
      <td className="w-8 px-2 py-2.5">
        {!total && <SelectRowCheckbox selection={selection} row={row} label={row.department.name || "No department"} />}
      </td>
      <td className="px-2 py-2.5 font-medium text-slate-600">{row.department.name || (total ? "Total" : "No department")}</td>
      <td className="px-2 py-2.5 font-semibold text-slate-700">{row.eligible}</td>
      <td className="px-2 py-2.5">{summaryCell(row.applied, row.appliedRate, "text-emerald-600")}</td>
      <td className="px-2 py-2.5">{summaryCell(row.notApplied, row.notAppliedRate, "text-rose-500")}</td>
      <td className="px-2 py-2.5">{summaryCell(row.shortlisted, row.shortlistedRate, "text-slate-600")}</td>
      <td className="px-2 py-2.5">{summaryCell(row.interviewInProgress, row.interviewInProgressRate, "text-orange-500")}</td>
      <td className="px-2 py-2.5">{summaryCell(row.selected, row.selectedRate, "text-emerald-600")}</td>
      <td className="px-2 py-2.5">{summaryCell(row.rejected, row.rejectedRate, "text-rose-500")}</td>
      <td className="px-2 py-2.5 font-semibold text-emerald-600">{formatRate(row.appliedRate)}</td>
    </tr>
  );
}

function ApplicationsSummary({ departments, selection }: { departments: DriveOverview["departments"]; selection: RowSelection<DriveDepartmentRow> }) {
  return (
    <div className="overflow-x-auto p-3 sm:p-4">
      <table className="w-full min-w-[1000px] border-collapse text-left text-[10px] sm:text-xs">
        <thead>
          <tr className="bg-slate-50 text-slate-700">
            <th className="w-8 px-2 py-2.5">
              {departments.rows.length > 0 && <SelectPageCheckbox selection={selection} noun="departments" />}
            </th>
            {["Department", "Eligible", "Applied", "Not Applied", "Shortlisted", "Interview In Progress", "Selected", "Rejected", "Application Rate"].map((heading) => (
              <th key={heading} className="px-2 py-2.5 font-semibold">{heading}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {departments.rows.length === 0 && (
            <tr>
              <td colSpan={10} className="px-2 py-6 text-center text-slate-500">No eligible students or applications for this role yet.</td>
            </tr>
          )}
          {departments.rows.map((row) => (
            <SummaryRow key={getDepartmentRowId(row)} row={row} selection={selection} />
          ))}
          {departments.rows.length > 0 && departments.totals && <SummaryRow row={departments.totals} total selection={selection} />}
        </tbody>
      </table>
    </div>
  );
}

function StudentsTab({ overview, group }: { overview: DriveOverview; group: DriveStudentGroup }) {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const { data, isLoading, isFetching, error, refetch } = useGetDriveStudentsQuery({
    driveId: overview.driveId,
    roleId: overview.roleId,
    group,
    search: search || undefined,
    page,
    pageSize: STUDENTS_PAGE_SIZE,
  });

  return (
    <div className="p-3 sm:p-4">
      <label className="relative mb-3 block max-w-sm">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          value={searchInput}
          onChange={(event) => setSearchInput(event.target.value)}
          placeholder="Search by name, register no. or email..."
          className="h-9 w-full rounded-md border border-slate-200 pl-9 pr-3 text-xs outline-none focus:border-cyan-400"
        />
      </label>

      {isLoading ? (
        <LoadingState label="Loading students..." />
      ) : error || !data ? (
        <ErrorState title="Couldn't load students" message={getErrorMessage(error, "Try again in a moment.")} onRetry={() => void refetch()} />
      ) : (
        <div className={`transition-opacity ${isFetching ? "opacity-60" : ""}`}>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1080px] border-collapse text-left text-[10px] sm:text-xs">
              <thead>
                <tr className="bg-slate-50 text-slate-700">
                  {["Student", "Register No.", "Department", "Batch", "CGPA", "Backlogs", "Status", "Round", "Applied On"].map((heading) => (
                    <th key={heading} className="px-2 py-2.5 font-semibold">{heading}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.data.length === 0 && (
                  <tr>
                    <td colSpan={9} className="px-2 py-8 text-center text-slate-500">
                      {search ? "No students match your search." : "No students in this list yet."}
                    </td>
                  </tr>
                )}
                {data.data.map((row) => (
                  <StudentRow key={row.applicationId ?? row.student.id} row={row} />
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500">
            <span>
              {data.pagination.total === 0
                ? "0 students"
                : `Showing ${(data.pagination.page - 1) * data.pagination.pageSize + 1} to ${Math.min(data.pagination.page * data.pagination.pageSize, data.pagination.total)} of ${data.pagination.total} students`}
            </span>
            <div className="flex items-center gap-1.5">
              <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 disabled:opacity-40">
                <ChevronLeft size={15} />
              </button>
              <span className="px-1">Page {data.pagination.page} of {Math.max(1, data.pagination.totalPages)}</span>
              <button type="button" aria-label="Next page" disabled={page >= data.pagination.totalPages} onClick={() => setPage((value) => value + 1)} className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 disabled:opacity-40">
                <ChevronRight size={15} />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StudentRow({ row }: { row: DriveStudentRow }) {
  const { student } = row;

  return (
    <tr className="border-b border-slate-100 last:border-0">
      <td className="px-2 py-2">
        <p className="font-semibold text-slate-800">{student.name || "Name not added"}</p>
        {student.email && <p className="text-[10px] text-slate-500">{student.email}</p>}
        {!row.meetsCriteria && <p className="text-[10px] font-medium text-amber-600">No longer meets the criteria</p>}
      </td>
      <td className="px-2 py-2 text-slate-600">{student.registrationNumber || "—"}</td>
      <td className="px-2 py-2 text-slate-600">{student.department?.name || "—"}</td>
      <td className="px-2 py-2 text-slate-600">{student.batch ?? "—"}</td>
      <td className="px-2 py-2 text-slate-600">{student.cgpa ?? "—"}</td>
      <td className="px-2 py-2 text-slate-600">{student.backlogs ?? "—"}</td>
      <td className="px-2 py-2">
        <span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${row.status ? STATUS_TONES[row.status] : "bg-rose-50 text-rose-600"}`}>
          {row.statusLabel || "Not applied"}
        </span>
        {row.status === "REJECTED" && row.rejectionReason && (
          <p className="mt-1 max-w-[180px] truncate text-[10px] text-rose-600" title={row.rejectionReason}>
            Reason: {row.rejectionReason}
          </p>
        )}
      </td>
      <td className="px-2 py-2 text-slate-600">{row.currentRoundLabel ?? "—"}</td>
      <td className="px-2 py-2 text-slate-600">{formatShortDate(row.appliedAt)}</td>
    </tr>
  );
}
