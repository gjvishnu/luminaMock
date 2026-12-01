import {
  ArrowLeft,
  BarChart3,
  Building2,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleCheckBig,
  ExternalLink,
  FileText,
  Globe,
  Home,
  MapPin,
  MessageSquareWarning,
  Search,
  TrendingUp,
  UserCheck,
  UserX,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  type ApplicationStatusValue,
  type DriveRecord,
  type DriveStudentGroup,
  type DriveStudentRow,
  type ReportParams,
  useGetCompaniesQuery,
  useGetDriveStudentsQuery,
  useGetDrivesQuery,
  useGetReportQuery,
} from "../redux/api";
import { EmptyState, ErrorState, LoadingState } from "./feedback/DataStates";
import { getErrorMessage } from "./feedback/errorMessage";

// Company drill-down for one Drive History row on the Reports screen.
// The numbers come from GET /api/reports (same filters as the Reports screen),
// the drive list from GET /api/drives?companyId=…

// The report API is paginated; fetch a large page so the company's row is in it.
const REPORT_PAGE_SIZE = 100;
const DRIVES_PAGE_SIZE = 50;

const OUTCOME_COLORS = {
  placed: "#059669",
  rejected: "#f05262",
  inProgress: "#6366f1",
};

type DriveRole = NonNullable<DriveRecord["roles"]>[number];

function getDriveId(drive: DriveRecord) {
  return String(drive.driveUuid ?? drive.driveId ?? drive.id ?? "");
}

function getRoleValue(role: DriveRole | undefined, keys: string[]) {
  if (!role) return undefined;
  const record = role as Record<string, unknown>;
  return keys.map((key) => record[key]).find((value) => value !== undefined && value !== null && value !== "");
}

function getRoleNames(drive: DriveRecord) {
  const names = (drive.roles ?? [])
    .map((role) => getRoleValue(role, ["jobRole", "role", "title", "name"]))
    .filter((name): name is string => typeof name === "string");
  return names.length > 0 ? names : ["—"];
}

function getCtcLabel(drive: DriveRecord) {
  const values = (drive.roles ?? [])
    .map((role) => getRoleValue(role, ["ctcPackage", "ctc", "package"]))
    .filter((value): value is string | number => typeof value === "string" || typeof value === "number")
    .map(String);
  if (values.length === 0) return "—";
  const unique = [...new Set(values)];
  const label = unique.join(" / ");
  return /\blpa\b/i.test(label) ? label : `${label} LPA`;
}

function getDriveNumber(drive: DriveRecord, keys: (keyof DriveRecord)[]) {
  const value = keys.map((key) => drive[key]).find((item) => typeof item === "number");
  return typeof value === "number" ? value : null;
}

function formatDate(value?: string) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(date);
}

function prettyEnum(value?: string) {
  if (!value) return "—";
  return value.toLowerCase().replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function getStatusStyle(status?: string) {
  switch (status) {
    case "ONGOING":
      return "bg-amber-50 text-amber-700";
    case "DRAFT":
      return "bg-slate-100 text-slate-600";
    case "COMPLETED":
      return "bg-emerald-50 text-emerald-700";
    case "CANCELLED":
      return "bg-rose-50 text-rose-600";
    default:
      return "bg-cyan-50 text-cyan-700";
  }
}

function percent(part: number, whole: number) {
  return whole === 0 ? 0 : (part / whole) * 100;
}

export const ReportCompanyDetails = () => {
  const navigate = useNavigate();
  const { companyId = "" } = useParams();
  const [searchParams] = useSearchParams();

  // Keep the Reports screen's filters so the numbers match the row that was clicked.
  const departmentId = searchParams.get("departmentId") ?? "";
  const batch = searchParams.get("batch") ?? "";
  const params: ReportParams = {
    ...(departmentId ? { departmentId } : {}),
    ...(batch ? { batch: Number(batch) } : {}),
  };
  const backToReports = () => navigate("/reports");

  const report = useGetReportQuery({ ...params, page: 1, pageSize: REPORT_PAGE_SIZE });
  const drives = useGetDrivesQuery({ companyId, page: 1, pageSize: DRIVES_PAGE_SIZE }, { skip: !companyId });
  const { data: companies } = useGetCompaniesQuery();

  if (report.isLoading) {
    return <LoadingState label="Loading company report..." />;
  }

  if (report.error || !report.data) {
    return (
      <ErrorState
        title="Couldn't load the company report"
        message={getErrorMessage(report.error, "Something went wrong while fetching the report. Try again in a moment.")}
        onRetry={() => void report.refetch()}
        retrying={report.isFetching}
        secondaryAction={{ label: "Back to Reports", onClick: backToReports }}
      />
    );
  }

  const { scope, driveHistory } = report.data;
  const row = driveHistory.data.find((item) => item.company.id === companyId);

  if (!row) {
    return (
      <EmptyState
        icon={Building2}
        title="No report data for this company"
        description={`This company has no drives or applications for ${scope.label}. Try a different department or batch on the Reports screen.`}
        action={{ label: "Back to Reports", onClick: backToReports }}
      />
    );
  }

  const company = companies?.find(
    (item) => String(item.companyUuid ?? item.companyId ?? item.id ?? "") === companyId,
  );
  const inProgress = Math.max(row.applications - row.studentsPlaced - row.rejected, 0);
  const placementRate = percent(row.studentsPlaced, row.applications);

  const stats: { label: string; value: string; caption: string; icon: LucideIcon; tone: string }[] = [
    { label: "Total Drives", value: String(row.totalDrives), caption: "Across all years", icon: FileText, tone: "bg-emerald-50 text-emerald-600" },
    { label: "Applications", value: row.applications.toLocaleString("en-IN"), caption: "Total received", icon: BarChart3, tone: "bg-amber-50 text-amber-600" },
    { label: "Students Placed", value: String(row.studentsPlaced), caption: "Offers accepted", icon: UserCheck, tone: "bg-sky-50 text-sky-600" },
    { label: "Students Rejected", value: String(row.rejected), caption: "Across all rounds", icon: UserX, tone: "bg-rose-50 text-rose-600" },
    { label: "Placement Rate", value: `${placementRate.toFixed(1)}%`, caption: "Placed of applications", icon: TrendingUp, tone: "bg-cyan-50 text-cyan-600" },
  ];

  return (
    <div className="min-h-full space-y-3 pb-5 text-slate-800">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs">
        <button type="button" onClick={() => navigate("/dashboard")} className="text-cyan-600 transition hover:text-cyan-700" aria-label="Home">
          <Home size={16} />
        </button>
        <ChevronRight size={13} className="text-slate-400" />
        <button type="button" onClick={backToReports} className="font-medium text-slate-500 transition hover:text-cyan-600">
          Reports
        </button>
        <ChevronRight size={13} className="text-slate-400" />
        <span className="font-bold text-slate-900">{row.company.name}</span>
      </nav>

      {/* Header */}
      <section className="rounded-xl border border-slate-200 bg-white px-3 py-3 shadow-sm sm:px-5 sm:py-4">
        <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cyan-50 text-lg font-bold text-cyan-600 sm:h-12 sm:w-12">
              {row.company.name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-bold tracking-tight text-slate-900 sm:text-2xl">{row.company.name}</h1>
              <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-medium text-slate-600 sm:text-xs">
                {company?.location && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin size={14} className="text-slate-400" />
                    {company.location}
                  </span>
                )}
                {company?.website && (
                  <a
                    href={/^https?:\/\//.test(company.website) ? company.website : `https://${company.website}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-cyan-600 hover:text-cyan-700"
                  >
                    <Globe size={14} />
                    {company.website.replace(/^https?:\/\//, "")}
                  </a>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays size={14} className="text-slate-400" />
                  {scope.label}
                </span>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span className="rounded-full bg-cyan-50 px-2.5 py-1 text-[10px] font-semibold text-cyan-700">{scope.summaryLabel}</span>
            <button
              type="button"
              onClick={backToReports}
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 transition hover:border-cyan-200 hover:bg-cyan-50/40 sm:h-9"
            >
              <ArrowLeft size={14} />
              Back to Reports
            </button>
          </div>
        </div>
      </section>

      {/* Stat cards — same style as the Reports screen */}
      <div className={`grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5 xl:gap-3 transition-opacity ${report.isFetching ? "opacity-60" : ""}`}>
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="min-w-0 rounded-lg border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
              <div className="flex items-center gap-2.5 sm:gap-3">
                <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full sm:h-11 sm:w-11 ${stat.tone}`}>
                  <Icon size={21} />
                </div>
                <div className="min-w-0">
                  <p className="truncate text-[10px] font-semibold text-slate-600 sm:text-xs">{stat.label}</p>
                  <p className="mt-1 text-xl font-bold leading-none text-slate-900 sm:text-2xl">{stat.value}</p>
                </div>
              </div>
              <p className="mt-3 text-[9px] font-semibold text-slate-400 sm:text-[10px]">{stat.caption}</p>
            </div>
          );
        })}
      </div>

      <div className="grid gap-3 xl:grid-cols-[1.45fr_1fr]">
        <DrivesByYear years={driveHistory.years} drivesByYear={row.drivesByYear} />
        <OutcomeCard
          total={row.applications}
          segments={[
            { key: "placed", label: "Placed", count: row.studentsPlaced, color: OUTCOME_COLORS.placed },
            { key: "rejected", label: "Rejected", count: row.rejected, color: OUTCOME_COLORS.rejected },
            { key: "inProgress", label: "In Progress", count: inProgress, color: OUTCOME_COLORS.inProgress },
          ]}
          placementRate={placementRate}
        />
      </div>


      <StudentApplications drives={drives.data?.drives ?? []} drivesLoading={drives.isLoading} />

      <CompanyDrives
        drives={drives.data?.drives ?? []}
        total={drives.data?.pagination.total ?? 0}
        isLoading={drives.isLoading}
        isFetching={drives.isFetching}
        error={drives.error}
        onRetry={() => void drives.refetch()}
        onOpen={(driveId) => navigate(`/campusdrive/${driveId}`)}
      />
    </div>
  );
};

function SectionHeader({ title, subtitle, badge }: { title: string; subtitle: string; badge?: string }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div>
        <h2 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">{title}</h2>
        <p className="mt-1 text-[10px] text-slate-500 sm:text-xs">{subtitle}</p>
      </div>
      {badge && <span className="rounded-full bg-cyan-50 px-2.5 py-1 text-[10px] font-semibold text-cyan-700">{badge}</span>}
    </div>
  );
}

function DrivesByYear({ years, drivesByYear }: { years: number[]; drivesByYear: Record<string, number> }) {
  const counts = years.map((year) => ({ year, count: drivesByYear[year] ?? 0 }));
  const max = Math.max(1, ...counts.map((item) => item.count));
  const total = counts.reduce((sum, item) => sum + item.count, 0);

  return (
    <section className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <SectionHeader title="Drives Conducted by Year" subtitle="Number of campus drives this company conducted each year" badge={`${total} total`} />

      {total === 0 ? (
        <EmptyState size="sm" icon={CalendarDays} title="No drives conducted yet" description="Drives will show here once this company conducts one." />
      ) : (
        <div className="mt-5 flex h-[200px] items-end gap-2 rounded-lg bg-slate-50/70 px-3 pb-3 pt-6 sm:gap-4 sm:px-5">
          {counts.map(({ year, count }) => (
            <div key={year} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
              <span className="text-xs font-bold text-slate-700">{count}</span>
              <div
                className={`w-full max-w-[56px] rounded-t-md transition-all ${count > 0 ? "bg-cyan-500" : "bg-slate-200"}`}
                style={{ height: `${Math.max((count / max) * 100, count > 0 ? 6 : 2)}%` }}
                title={`${year}: ${count} drive${count === 1 ? "" : "s"}`}
              />
              <span className="text-[10px] font-medium text-slate-500 sm:text-xs">{year}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

function OutcomeCard({
  total,
  segments,
  placementRate,
}: {
  total: number;
  segments: { key: string; label: string; count: number; color: string }[];
  placementRate: number;
}) {
  let start = 0;
  const slices = segments.map((segment) => {
    const share = percent(segment.count, total);
    const slice = { ...segment, start, end: start + share };
    start += share;
    return slice;
  });
  const donutBackground =
    total === 0 ? "#eef1f6" : `conic-gradient(${slices.map((slice) => `${slice.color} ${slice.start}% ${slice.end}%`).join(", ")})`;

  return (
    <section className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">Application Outcome</h2>
          <p className="mt-1 text-[10px] text-slate-500 sm:text-xs">Where this company's applications stand</p>
        </div>
        <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700">{placementRate.toFixed(1)}% placed</span>
      </div>

      <div className="mt-5 grid items-center gap-5 sm:grid-cols-[minmax(145px,0.8fr)_1fr] sm:gap-4">
        <div className="mx-auto flex h-[164px] w-[164px] items-center justify-center rounded-full p-[13px]" style={{ background: donutBackground }} role="img" aria-label="Application outcome breakdown">
          <div className="flex h-full w-full flex-col items-center justify-center rounded-full bg-white text-center shadow-inner">
            <span className="text-2xl font-bold leading-none text-slate-800">{total.toLocaleString("en-IN")}</span>
            <span className="mt-1 text-[11px] font-semibold text-slate-500">Applications</span>
          </div>
        </div>

        <div className="space-y-3">
          {segments.map((segment) => (
            <div key={segment.key} className="flex items-center gap-2 text-[10px] sm:text-xs">
              <span className="h-3.5 w-3.5 shrink-0 rounded-[4px]" style={{ backgroundColor: segment.color }} />
              <span className="min-w-0 flex-1 truncate font-semibold text-slate-600">{segment.label}</span>
              <span className="shrink-0 font-bold text-slate-600">
                {segment.count} ({percent(segment.count, total).toFixed(1)}%)
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function CompanyDrives({
  drives,
  total,
  isLoading,
  isFetching,
  error,
  onRetry,
  onOpen,
}: {
  drives: DriveRecord[];
  total: number;
  isLoading: boolean;
  isFetching: boolean;
  error: unknown;
  onRetry: () => void;
  onOpen: (driveId: string) => void;
}) {
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold text-slate-800 sm:text-base">All Drives</h2>
        {!isLoading && !error && <span className="text-[10px] font-medium text-slate-500 sm:text-xs">{total} drive{total === 1 ? "" : "s"}</span>}
      </div>

      {isLoading ? (
        <LoadingState size="sm" label="Loading drives..." />
      ) : error ? (
        <ErrorState
          size="sm"
          title="Couldn't load drives"
          message={getErrorMessage(error, "Something went wrong while fetching this company's drives. Try again.")}
          onRetry={onRetry}
          retrying={isFetching}
        />
      ) : drives.length === 0 ? (
        <EmptyState size="sm" icon={CalendarDays} title="No drives found" description="This company hasn't conducted any campus drives yet." />
      ) : (
        <div className="overflow-x-auto rounded-md border border-slate-200">
          <table className="w-full min-w-[900px] border-collapse text-left text-[10px] sm:text-xs">
            <thead className="bg-slate-50 text-slate-700">
              <tr>
                {["Drive Date", "Job Role", "CTC", "Venue", "Status", "Eligible", "Applicants", "Action"].map((heading) => (
                  <th key={heading} className="border-r border-slate-200 px-3 py-2.5 text-center font-semibold first:text-left last:border-r-0">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {drives.map((drive) => {
                const driveId = getDriveId(drive);
                const eligible = getDriveNumber(drive, ["eligibleStudents"]);
                const applicants = getDriveNumber(drive, ["totalApplicants", "applications"]);
                return (
                  <tr key={driveId} className="border-t border-slate-200 align-middle transition hover:bg-cyan-50/30">
                    <td className="border-r border-slate-100 px-3 py-3 font-semibold">{formatDate(drive.driveDate)}</td>
                    <td className="border-r border-slate-100 px-3 py-3 text-center">
                      {getRoleNames(drive).map((name) => <p key={name}>{name}</p>)}
                    </td>
                    <td className="border-r border-slate-100 px-3 py-3 text-center">{getCtcLabel(drive)}</td>
                    <td className="border-r border-slate-100 px-3 py-3 text-center">{drive.venue || "—"}</td>
                    <td className="border-r border-slate-100 px-3 py-3 text-center">
                      <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold ${getStatusStyle(drive.status)}`}>
                        {prettyEnum(drive.status)}
                      </span>
                    </td>
                    <td className="border-r border-slate-100 px-3 py-3 text-center font-semibold">{eligible ?? "—"}</td>
                    <td className="border-r border-slate-100 px-3 py-3 text-center font-semibold">{applicants ?? "—"}</td>
                    <td className="px-3 py-3 text-center">
                      <button
                        type="button"
                        disabled={!driveId}
                        onClick={() => onOpen(driveId)}
                        className="inline-flex items-center gap-1 whitespace-nowrap font-semibold text-cyan-600 transition hover:text-cyan-800 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        View Drive
                        <ExternalLink size={12} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Student Applications: who applied, who was selected and who was rejected (and why),
// per drive and job role. Data: GET /api/drives/:id/students?group=…

const STUDENTS_PAGE_SIZE = 10;
const SEARCH_DELAY_MS = 300;

const STUDENT_GROUPS: {
  key: Extract<DriveStudentGroup, "APPLIED" | "SELECTED" | "REJECTED">;
  label: string;
  caption: string;
  icon: LucideIcon;
  tone: string;
  activeRing: string;
}[] = [
  { key: "APPLIED", label: "Applied", caption: "Students who applied", icon: FileText, tone: "bg-cyan-50 text-cyan-600", activeRing: "border-cyan-400 ring-2 ring-cyan-100" },
  { key: "SELECTED", label: "Selected", caption: "Students who got an offer", icon: CircleCheckBig, tone: "bg-emerald-50 text-emerald-600", activeRing: "border-emerald-400 ring-2 ring-emerald-100" },
  { key: "REJECTED", label: "Rejected", caption: "Students not selected", icon: UserX, tone: "bg-rose-50 text-rose-600", activeRing: "border-rose-400 ring-2 ring-rose-100" },
];

const STATUS_TONES: Record<ApplicationStatusValue, string> = {
  APPLIED: "bg-slate-100 text-slate-600",
  SHORTLISTED: "bg-cyan-50 text-cyan-700",
  INTERVIEW: "bg-orange-50 text-orange-600",
  SELECTED: "bg-emerald-50 text-emerald-700",
  REJECTED: "bg-rose-50 text-rose-600",
  WITHDRAWN: "bg-slate-100 text-slate-500",
};

function getRoleId(role: DriveRole) {
  return String(role.roleUuid ?? role.roleId ?? role.id ?? "");
}

function getRoleName(role: DriveRole) {
  const value = getRoleValue(role, ["jobRole", "role", "title", "name"]);
  return typeof value === "string" ? value : "Role";
}

function getDriveOptionLabel(drive: DriveRecord) {
  return `${formatDate(drive.driveDate)} · ${getRoleNames(drive).join(", ")}`;
}

function getRejectionReason(row: DriveStudentRow) {
  if (row.rejectionReason?.trim()) return { text: row.rejectionReason, recorded: true };
  if (row.currentRoundLabel) return { text: `Rejected at ${row.currentRoundLabel}`, recorded: true };
  return { text: "Reason not recorded", recorded: false };
}

function StudentApplications({ drives, drivesLoading }: { drives: DriveRecord[]; drivesLoading: boolean }) {
  // Latest drive first.
  const sortedDrives = [...drives]
    .filter((drive) => getDriveId(drive))
    .sort((a, b) => (b.driveDate ?? "").localeCompare(a.driveDate ?? ""));

  const [driveChoice, setDriveChoice] = useState("");
  const [roleChoice, setRoleChoice] = useState("");
  const [group, setGroup] = useState<DriveStudentGroup>("APPLIED");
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

  const drive = sortedDrives.find((item) => getDriveId(item) === driveChoice) ?? sortedDrives[0];
  const driveId = drive ? getDriveId(drive) : "";
  const roles = (drive?.roles ?? []).filter((role) => getRoleId(role));
  const roleId = roles.some((role) => getRoleId(role) === roleChoice) ? roleChoice : roles[0] ? getRoleId(roles[0]) : "";

  const { data, isLoading, isFetching, error, refetch } = useGetDriveStudentsQuery(
    {
      driveId,
      ...(roleId ? { roleId } : {}),
      group,
      search: search || undefined,
      page,
      pageSize: STUDENTS_PAGE_SIZE,
    },
    { skip: !driveId },
  );

  const counts = new Map((data?.tabs ?? []).map((tab) => [tab.key, tab.count]));
  const appliedCount = counts.get("APPLIED") ?? 0;
  const isRejected = group === "REJECTED";
  const headings = ["Student", "Register No.", "Department", "Batch", "CGPA", "Status", isRejected ? "Rejection Reason" : "Current Round", "Applied On"];

  const resetList = () => {
    setPage(1);
    setSearchInput("");
    setSearch("");
  };

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h2 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">Student Applications</h2>
          <p className="mt-1 text-[10px] text-slate-500 sm:text-xs">See who applied, who was selected and who was rejected, with the reason</p>
        </div>

        {sortedDrives.length > 0 && (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:flex">
            <CompactSelect
              label="Select Drive"
              highlight
              icon={CalendarDays}
              badge={`${sortedDrives.length} drive${sortedDrives.length === 1 ? "" : "s"}`}
              value={driveId}
              options={sortedDrives.map((item) => ({ value: getDriveId(item), label: getDriveOptionLabel(item) }))}
              onChange={(value) => {
                setDriveChoice(value);
                setRoleChoice("");
                resetList();
              }}
            />
            {roles.length > 1 && (
              <CompactSelect
                label="Job Role"
                value={roleId}
                options={roles.map((role) => ({ value: getRoleId(role), label: getRoleName(role) }))}
                onChange={(value) => {
                  setRoleChoice(value);
                  resetList();
                }}
              />
            )}
          </div>
        )}
      </div>

      {drivesLoading ? (
        <LoadingState size="sm" label="Loading drives..." />
      ) : sortedDrives.length === 0 ? (
        <EmptyState size="sm" icon={CalendarDays} title="No drives yet" description="Student applications appear here once this company conducts a drive." />
      ) : (
        <>
          {/* Summary cards double as tabs */}
          <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3" role="tablist" aria-label="Application groups">
            {STUDENT_GROUPS.map((item) => {
              const Icon = item.icon;
              const count = counts.get(item.key);
              const active = group === item.key;
              const share = item.key !== "APPLIED" && count !== undefined ? percent(count, appliedCount) : null;
              return (
                <button
                  key={item.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setGroup(item.key);
                    resetList();
                  }}
                  className={`flex min-w-0 items-center gap-3 rounded-lg border bg-white p-3 text-left transition sm:p-4 ${active ? item.activeRing : "border-slate-200 hover:border-slate-300 hover:bg-slate-50/60"}`}
                >
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full sm:h-11 sm:w-11 ${item.tone}`}>
                    <Icon size={20} />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-[10px] font-semibold text-slate-600 sm:text-xs">{item.label}</p>
                    <p className="mt-1 text-xl font-bold leading-none text-slate-900 sm:text-2xl">
                      {count === undefined ? <span className="inline-block h-5 w-8 animate-pulse rounded bg-slate-100 align-middle" /> : count.toLocaleString("en-IN")}
                    </p>
                    <p className="mt-1 truncate text-[9px] font-medium text-slate-400 sm:text-[10px]">
                      {share === null ? item.caption : `${share.toFixed(1)}% of applicants`}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>

          <label className="relative mt-4 block max-w-sm">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search by name, register no. or email..."
              className="h-9 w-full rounded-md border border-slate-200 pl-9 pr-3 text-xs outline-none transition focus:border-cyan-300 focus:ring-2 focus:ring-cyan-100"
            />
          </label>

          <div className="mt-3">
            {isLoading ? (
              <LoadingState size="sm" label="Loading students..." />
            ) : error || !data ? (
              <ErrorState
                size="sm"
                title="Couldn't load students"
                message={getErrorMessage(error, "Something went wrong while fetching students. Try again.")}
                onRetry={() => void refetch()}
                retrying={isFetching}
              />
            ) : data.data.length === 0 ? (
              <EmptyState
                size="sm"
                icon={search ? Search : UserCheck}
                title={search ? "No students match your search" : `No ${STUDENT_GROUPS.find((item) => item.key === group)?.label.toLowerCase()} students`}
                description={search ? "Try a different name, register number or email." : "Students will appear here as applications move through the drive."}
              />
            ) : (
              <div className={`transition-opacity ${isFetching ? "opacity-60" : ""}`}>
                <div className="overflow-x-auto rounded-md border border-slate-200">
                  <table className="w-full min-w-[980px] border-collapse text-left text-[10px] sm:text-xs">
                    <thead className="bg-slate-50 text-slate-700">
                      <tr>
                        {headings.map((heading) => (
                          <th key={heading} className="border-r border-slate-200 px-3 py-2.5 font-semibold last:border-r-0">{heading}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {data.data.map((row) => (
                        <StudentApplicationRow key={row.applicationId ?? row.student.id} row={row} showReason={isRejected} />
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="mt-3 flex items-center justify-between text-[10px] text-slate-500 sm:text-xs">
                  <span>
                    Showing {(data.pagination.page - 1) * data.pagination.pageSize + 1} to{" "}
                    {Math.min(data.pagination.page * data.pagination.pageSize, data.pagination.total)} of {data.pagination.total} students
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button type="button" aria-label="Previous page" disabled={page <= 1} onClick={() => setPage((value) => value - 1)} className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 transition hover:border-cyan-200 hover:bg-cyan-50/40 disabled:cursor-not-allowed disabled:text-slate-300">
                      <ChevronLeft size={14} />
                    </button>
                    <span className="px-1">Page {data.pagination.page} of {Math.max(1, data.pagination.totalPages)}</span>
                    <button type="button" aria-label="Next page" disabled={page >= data.pagination.totalPages} onClick={() => setPage((value) => value + 1)} className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-700 transition hover:border-cyan-200 hover:bg-cyan-50/40 disabled:cursor-not-allowed disabled:text-slate-300">
                      <ChevronRight size={14} />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}

function StudentApplicationRow({ row, showReason }: { row: DriveStudentRow; showReason: boolean }) {
  const { student } = row;
  const reason = showReason ? getRejectionReason(row) : null;

  return (
    <tr className="border-t border-slate-200 align-middle transition hover:bg-cyan-50/30">
      <td className="border-r border-slate-100 px-3 py-2.5">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-cyan-100 text-[10px] font-semibold text-cyan-700">
            {(student.name || student.email).charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0">
            <p className="truncate font-semibold text-slate-800">{student.name || "—"}</p>
            <p className="truncate text-[10px] text-slate-500">{student.email}</p>
          </div>
        </div>
      </td>
      <td className="border-r border-slate-100 px-3 py-2.5 text-slate-600">{student.registrationNumber}</td>
      <td className="border-r border-slate-100 px-3 py-2.5 text-slate-600">{student.department.name}</td>
      <td className="border-r border-slate-100 px-3 py-2.5 text-slate-600">{student.batch ?? "—"}</td>
      <td className="border-r border-slate-100 px-3 py-2.5 text-slate-600">{student.cgpa ?? "—"}</td>
      <td className="border-r border-slate-100 px-3 py-2.5">
        <span className={`inline-flex rounded-full px-2 py-1 text-[10px] font-semibold ${row.status ? STATUS_TONES[row.status] : "bg-slate-100 text-slate-500"}`}>
          {row.statusLabel}
        </span>
      </td>
      <td className="border-r border-slate-100 px-3 py-2.5">
        {reason ? (
          <span className={`inline-flex max-w-[240px] items-start gap-1.5 ${reason.recorded ? "text-rose-600" : "text-slate-400"}`}>
            <MessageSquareWarning size={13} className="mt-px shrink-0" />
            <span className="font-medium">{reason.text}</span>
          </span>
        ) : (
          <span className="text-slate-600">{row.currentRoundLabel ?? "—"}</span>
        )}
      </td>
      <td className="px-3 py-2.5 text-slate-600">{formatDate(row.appliedAt ?? undefined)}</td>
    </tr>
  );
}

function CompactSelect({
  label,
  value,
  options,
  onChange,
  highlight = false,
  icon: Icon,
  badge,
}: {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  /** Emphasised style for the primary filter (cyan border, tint and icon). */
  highlight?: boolean;
  icon?: LucideIcon;
  badge?: string;
}) {
  return (
    <label className={`min-w-0 ${highlight ? "lg:w-[320px]" : "lg:w-[220px]"}`}>
      <span className="mb-1 flex items-center justify-between gap-2">
        <span className={`text-[10px] font-semibold sm:text-xs ${highlight ? "text-cyan-700" : "text-slate-700"}`}>{label}</span>
        {badge && (
          <span className="rounded-full bg-cyan-50 px-2 py-0.5 text-[9px] font-semibold text-cyan-700 ring-1 ring-inset ring-cyan-100 sm:text-[10px]">
            {badge}
          </span>
        )}
      </span>
      <span className="relative block">
        {Icon && (
          <Icon
            size={15}
            className={`pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 ${highlight ? "text-cyan-600" : "text-slate-400"}`}
          />
        )}
        <select
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className={`w-full appearance-none rounded-md border pr-8 text-xs outline-none transition focus:ring-2 ${Icon ? "pl-9" : "pl-2.5"} ${
            highlight
              ? "h-10 border-cyan-400 bg-cyan-50/60 font-semibold text-cyan-900 shadow-sm ring-2 ring-cyan-100 hover:border-cyan-500 focus:border-cyan-500 focus:ring-cyan-200"
              : "h-9 border-slate-200 bg-white font-medium text-slate-700 focus:border-cyan-300 focus:ring-cyan-100"
          }`}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
        <ChevronDown
          size={15}
          className={`pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 ${highlight ? "text-cyan-600" : "text-slate-400"}`}
        />
      </span>
    </label>
  );
}
