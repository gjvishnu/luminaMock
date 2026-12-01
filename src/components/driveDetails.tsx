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
import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  type ApplicationStatusValue,
  type DriveDepartmentRow,
  type DriveOverview,
  type DriveStudentGroup,
  type DriveStudentRow,
  useGetDriveOverviewQuery,
  useGetDriveStudentsQuery,
} from "../redux/api";
import { ErrorState, LoadingState } from "./feedback/DataStates";
import { getErrorMessage } from "./feedback/errorMessage";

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

// "Download Report": the funnel and the department summary as a CSV file.
function downloadReport(overview: DriveOverview) {
  const escape = (value: string | number | null) => {
    const text = value === null ? "" : String(value);
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const lines: (string | number | null)[][] = [
    [overview.header.title],
    ...overview.schedule.map((line) => [line.label, line.value]),
    [],
    ["Stage", "Students", "Percentage"],
    ...overview.funnel.map((step) => [step.label, step.count, step.percentageLabel]),
    [],
    ["Department", "Eligible", "Applied", "Not Applied", "Shortlisted", "Interview In Progress", "Selected", "Rejected", "Application Rate"],
    ...[...overview.departments.rows, overview.departments.totals].map((row) => [
      row.department.name,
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
  const csv = lines.map((line) => line.map(escape).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${overview.header.title.replace(/[^\w-]+/g, "_")}_report.csv`;
  link.click();
  URL.revokeObjectURL(url);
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
                <h1 className="text-lg font-bold tracking-tight text-slate-900 sm:text-2xl">{header.title}</h1>
                <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${header.status === "COMPLETED" ? "bg-emerald-50 text-emerald-700" : header.status === "CANCELLED" ? "bg-rose-50 text-rose-600" : header.status === "DRAFT" ? "bg-slate-100 text-slate-600" : "bg-cyan-50 text-cyan-500"}`}>
                  {header.statusLabel}
                </span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] font-medium text-slate-600 sm:text-xs">
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays size={14} className="text-slate-400" />
                  {header.driveDateLabel}
                  {header.driveTime ? `, ${header.driveTime}` : ""}
                </span>
                {header.venue && (
                  <span className="inline-flex items-center gap-1.5"><MapPin size={14} className="text-slate-400" />{header.venue}</span>
                )}
                <span className="inline-flex items-center gap-1.5"><span className="text-base leading-none text-slate-400">₹</span>{header.ctcPackage}</span>
                <span className="inline-flex items-center gap-1.5"><Building2 size={14} className="text-slate-400" />{header.company.name}</span>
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
                        {role.jobRole} · {role.ctcPackage}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button type="button" onClick={() => navigate(`/campusdrive/${data.driveId}/edit`)} className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 sm:h-9">
                <Pencil size={14} /> Edit Drive
              </button>
              <button type="button" onClick={() => downloadReport(data)} className="inline-flex h-8 items-center gap-1.5 rounded-md bg-cyan-500 px-3 text-xs font-semibold text-white shadow-sm transition hover:bg-cyan-600 sm:h-9">
                <Download size={14} /> Download Report
              </button>
            </div>
          </div>
        </section>

        <div className="grid gap-3 lg:grid-cols-[1.55fr_1fr]">
          <FunnelCard funnel={data.funnel} />
          <StatusCard breakdown={data.statusBreakdown} />
        </div>

        <div className="grid gap-3 lg:grid-cols-[1fr_1.05fr]">
          <DepartmentCard departments={data.departments} />
          <ScheduleCard schedule={data.schedule} />
        </div>

        <DriveTabs overview={data} activeTab={activeTab} onTabChange={setActiveTab} />
      </div>
    </div>
  );
};

function FunnelCard({ funnel }: { funnel: DriveOverview["funnel"] }) {
  return (
    <section className="min-w-0 rounded-xl border border-gray-200 bg-white p-3 shadow-sm sm:p-4">
      <h2 className="text-sm font-bold text-slate-900 sm:text-base">Application &amp; Selection Overview</h2>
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
    </section>
  );
}

function StatusCard({ breakdown }: { breakdown: DriveOverview["statusBreakdown"] }) {
  const slices = breakdown.segments
    .filter((segment) => segment.count > 0)
    .map((segment, index) => ({ id: index, value: segment.count, label: segment.label, color: segment.color }));

  return (
    <section className="min-w-0 rounded-xl border border-gray-200 bg-white p-3 shadow-sm sm:p-4">
      <h2 className="text-sm font-bold text-slate-900 sm:text-base">{breakdown.title}</h2>
      <div className="mt-2 flex items-center justify-center gap-2 sm:justify-between sm:gap-4">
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
        </div>
      </div>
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
                <td colSpan={3} className="px-2 py-6 text-center text-slate-500">No students meet this role&apos;s criteria yet.</td>
              </tr>
            )}
            {rows.map((row) => (
              <tr key={row.department.id ?? "none"} className="border-b border-slate-100 last:border-0">
                <td className="px-2 py-1.5 font-medium text-slate-600">{row.department.name}</td>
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

function ScheduleCard({ schedule }: { schedule: DriveOverview["schedule"] }) {
  return (
    <section className="min-w-0 rounded-xl border border-gray-200 bg-white p-3 shadow-sm sm:p-4">
      <h2 className="text-sm font-bold text-slate-900 sm:text-base">Schedule</h2>
      <div className="mt-3 rounded-lg border border-slate-100 bg-slate-50/50 p-3 text-[10px] sm:text-xs">
        {schedule.map((line) => (
          <div key={line.label} className="flex items-start justify-between gap-3 border-b border-slate-100 py-1.5 last:border-0">
            <span className="shrink-0 font-medium text-slate-400">{line.label}</span>
            <span className="text-right font-semibold text-slate-700">{line.value}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function DriveTabs({
  overview,
  activeTab,
  onTabChange,
}: {
  overview: DriveOverview;
  activeTab: string;
  onTabChange: (tab: string) => void;
}) {
  const group = (activeTab === SUMMARY_TAB ? "APPLIED" : activeTab) as DriveStudentGroup;
  // Also loaded on the summary tab, for the tab counts.
  const { data: tabsData } = useGetDriveStudentsQuery({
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
        </div>
      </div>
      {activeTab === SUMMARY_TAB ? (
        <ApplicationsSummary departments={overview.departments} />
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

function SummaryRow({ row, total = false }: { row: DriveDepartmentRow; total?: boolean }) {
  return (
    <tr className={total ? "bg-slate-50 font-bold text-slate-800" : "border-b border-slate-100 last:border-0"}>
      <td className="px-2 py-2.5 font-medium text-slate-600">{row.department.name}</td>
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

function ApplicationsSummary({ departments }: { departments: DriveOverview["departments"] }) {
  return (
    <div className="overflow-x-auto p-3 sm:p-4">
      <table className="w-full min-w-[1000px] border-collapse text-left text-[10px] sm:text-xs">
        <thead>
          <tr className="bg-slate-50 text-slate-700">
            {["Department", "Eligible", "Applied", "Not Applied", "Shortlisted", "Interview In Progress", "Selected", "Rejected", "Application Rate"].map((heading) => (
              <th key={heading} className="px-2 py-2.5 font-semibold">{heading}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {departments.rows.length === 0 && (
            <tr>
              <td colSpan={9} className="px-2 py-6 text-center text-slate-500">No eligible students or applications yet.</td>
            </tr>
          )}
          {departments.rows.map((row) => (
            <SummaryRow key={row.department.id ?? "none"} row={row} />
          ))}
          <SummaryRow row={departments.totals} total />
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
        <p className="font-semibold text-slate-800">{student.name || "—"}</p>
        <p className="text-[10px] text-slate-500">{student.email}</p>
        {!row.meetsCriteria && <p className="text-[10px] font-medium text-amber-600">No longer meets the criteria</p>}
      </td>
      <td className="px-2 py-2 text-slate-600">{student.registrationNumber}</td>
      <td className="px-2 py-2 text-slate-600">{student.department.name}</td>
      <td className="px-2 py-2 text-slate-600">{student.batch ?? "—"}</td>
      <td className="px-2 py-2 text-slate-600">{student.cgpa ?? "—"}</td>
      <td className="px-2 py-2 text-slate-600">{student.backlogs ?? "—"}</td>
      <td className="px-2 py-2">
        <span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${row.status ? STATUS_TONES[row.status] : "bg-rose-50 text-rose-600"}`}>
          {row.statusLabel}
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
