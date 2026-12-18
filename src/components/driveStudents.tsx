import {
  AlertTriangle,
  Building2,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  CircleCheckBig,
  Download,
  Eye,
  FileText,
  Home,
  LoaderCircle,
  Mail,
  Phone,
  RotateCcw,
  Search,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "material-react-toastify";
import {
  type RecommendationMatchBandKey,
  type RoleStudentDetailResponse,
  type RoleStudentsParams,
  type RoleStudentsResponse,
  useGetRoleRecommendationStudentQuery,
  useGetRoleRecommendationStudentsQuery,
} from "../redux/api";
import { ErrorState, LoadingState } from "./feedback/DataStates";
import { getErrorMessage } from "./feedback/errorMessage";
import { downloadExcel, type ExcelRow } from "./exportExcel";
import { SelectPageCheckbox, SelectRowCheckbox, SelectionSummary } from "./selection/SelectionControls";
import { useRowSelection } from "./selection/useRowSelection";
import { handleResumeLinkClick, isStoredResume, resumeHref } from "./student/shared/resumeFile";

// Drive Students: one job role's eligible students, ranked by fit score.
// Data: GET /api/recommendations/roles/:roleId/students and .../students/:studentId.
// The role comes from ?roleId= (set by the Best Fit Recommendation table).

const PAGE_SIZE = 10;
const SEARCH_DELAY_MS = 300;

const BAND_STYLES: Record<RecommendationMatchBandKey, { icon: React.ElementType; tone: string; text: string }> = {
  HIGH: { icon: ShieldCheck, tone: "bg-cyan-50 text-cyan-500", text: "text-cyan-600" },
  MEDIUM: { icon: CircleCheckBig, tone: "bg-amber-50 text-amber-500", text: "text-amber-500" },
  LOW: { icon: AlertTriangle, tone: "bg-rose-50 text-rose-500", text: "text-rose-500" },
};

const STATUS_TONES: Record<string, string> = {
  REGISTRATION_OPEN: "bg-emerald-50 text-emerald-600 border-emerald-200",
  REGISTRATION_CLOSED: "bg-amber-50 text-amber-700 border-amber-200",
  DRAFT: "bg-slate-50 text-slate-600 border-slate-200",
  COMPLETED: "bg-slate-50 text-slate-600 border-slate-200",
  CANCELLED: "bg-rose-50 text-rose-600 border-rose-200",
};

const APPLICATION_LABELS: Record<string, string> = {
  APPLIED: "Applied",
  SHORTLISTED: "Shortlisted",
  INTERVIEW: "Interview In Progress",
  SELECTED: "Selected",
  REJECTED: "Rejected",
  WITHDRAWN: "Withdrawn",
};

const backlogText = (backlogs: number | null) =>
  backlogs === null ? "Backlogs not provided" : `${backlogs} Active Backlog${backlogs === 1 ? "" : "s"}`;

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");

function downloadFile(content: string, fileName: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}


export const DriveStudents = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const roleId = searchParams.get("roleId");

  const breadcrumb = (
    <div className="flex items-center gap-2 text-xs">
      <button type="button" onClick={() => navigate("/dashboard")} className="text-cyan-600 transition hover:text-cyan-700" aria-label="Home">
        <Home size={16} />
      </button>
      <ChevronRight size={13} className="text-slate-400" />
      <button type="button" onClick={() => navigate("/jdrecommendation")} className="cursor-pointer font-medium text-slate-500 transition hover:text-cyan-600">
        Best fit Recommendation
      </button>
      <ChevronRight size={13} className="text-slate-400" />
      <span className="font-bold text-slate-900">Drive Students</span>
    </div>
  );

  if (!roleId) {
    return (
      <div className="min-h-full space-y-3 pb-8">
        {breadcrumb}
        <ErrorState
          title="No job role selected"
          message="Open this page from a drive's View Eligible or View Detail button on Best fit Recommendation."
          secondaryAction={{ label: "Back to Best fit Recommendation", onClick: () => navigate("/jdrecommendation") }}
        />
      </div>
    );
  }

  return <RoleStudents key={roleId} roleId={roleId} breadcrumb={breadcrumb} />;
};

function RoleStudents({ roleId, breadcrumb }: { roleId: string; breadcrumb: React.ReactNode }) {
  const navigate = useNavigate();
  const [band, setBand] = useState<RecommendationMatchBandKey>("HIGH");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [batch, setBatch] = useState("");
  const [page, setPage] = useState(1);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  // Search waits until typing stops.
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const params: RoleStudentsParams = {
    roleId,
    band,
    ...(search ? { search } : {}),
    ...(departmentId ? { departmentId } : {}),
    ...(batch ? { batch: Number(batch) } : {}),
  };
  const { data, isLoading, isFetching, error, refetch } = useGetRoleRecommendationStudentsQuery({ ...params, page, pageSize: PAGE_SIZE });
  // The file is named after the match tab, so each tab starts with nothing ticked.
  const selection = useRowSelection(data?.data ?? [], (student) => student.studentId, band);

  const resetFilters = () => {
    setSearchInput("");
    setSearch("");
    setDepartmentId("");
    setBatch("");
    setBand("HIGH");
    setPage(1);
  };

  // Export: only the ticked students of this tab (from any page), best rank first.
  const exportToExcel = async (response: RoleStudentsResponse) => {
    setExporting(true);
    try {
      const students = [...selection.selectedRows].sort((a, b) => a.rank - b.rank);
      const lines: ExcelRow[] = [
        ["Rank", "Register No", "Name", "Email", "Department", "Batch", "CGPA", "Backlogs", "Skills", "Match Score", "Band"],
        ...students.map((student) => [
          student.rank,
          student.registrationNumber,
          student.name,
          student.email,
          student.department.name,
          student.batch,
          student.cgpa,
          student.backlogs,
          student.skills.map((skill) => skill.name).join(", "),
          `${student.fitScore}%`,
          student.band,
        ]),
      ];
      const { role } = response;
      await downloadExcel(`${role.company.name}_${role.jobRole}_${band.toLowerCase()}_match_students`, lines, {
        sheetName: "Match Students",
      });
    } catch (exportError) {
      toast.error(getErrorMessage(exportError, "Couldn't export students. Please try again."));
    } finally {
      setExporting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-full space-y-3 pb-8">
        {breadcrumb}
        <LoadingState label="Loading recommended students..." />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-full space-y-3 pb-8">
        {breadcrumb}
        <ErrorState
          title="Couldn't load the recommended students"
          message={getErrorMessage(error, "The job role may have been removed, or the server couldn't be reached.")}
          onRetry={() => void refetch()}
          secondaryAction={{ label: "Back to Best fit Recommendation", onClick: () => navigate("/jdrecommendation") }}
        />
      </div>
    );
  }

  const { role, summary, pagination } = data;
  const first = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.pageSize + 1;
  const last = Math.min(pagination.page * pagination.pageSize, pagination.total);
  const totalPages = Math.max(1, pagination.totalPages);
  const pages = Array.from({ length: totalPages }, (_, index) => index + 1).filter(
    (number) => number === 1 || number === totalPages || Math.abs(number - pagination.page) <= 2,
  );

  return (
    <div className="min-h-full space-y-3 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3">{breadcrumb}</div>

      {/* Drive and job role */}
      <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-sky-100 bg-sky-50 text-base font-bold text-sky-700 shadow-xs sm:h-14 sm:w-14">
            {initials(role.company.name)}
          </div>
          <div>
            <h2 className="text-base font-bold leading-snug text-slate-900 sm:text-lg">{role.company.name}</h2>
            <p className="text-xs font-medium text-slate-500 sm:text-sm">
              {role.jobRole} · CTC {role.ctcPackage}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-600">
              <span className="flex items-center gap-1.5 font-medium">
                <CalendarDays size={14} className="text-slate-500" />
                {role.driveDateLabel}
                {role.driveTime ? `, ${role.driveTime}` : ""}
              </span>
              {role.venue && (
                <span className="flex items-center gap-1.5 font-medium">
                  <Building2 size={14} className="text-slate-500" />
                  {role.venue}
                </span>
              )}
              <span className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold ${STATUS_TONES[role.status] ?? STATUS_TONES.DRAFT}`}>
                {role.statusLabel}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Match summary */}
      <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-6">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-cyan-50 text-cyan-500">
              <UserRound size={20} />
            </div>
            <div>
              <p className="text-xl font-bold leading-tight text-slate-900">{summary.eligible}</p>
              <p className="text-[11px] font-medium text-slate-500">Eligible Students</p>
            </div>
          </div>
          {summary.match.map((entry) => {
            const style = BAND_STYLES[entry.key];
            const Icon = style.icon;
            return (
              <div key={entry.key} className="flex items-center gap-6">
                <div className="h-8 w-px bg-slate-200" />
                <div className="flex items-center gap-2.5">
                  <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${style.tone}`}>
                    <Icon size={20} />
                  </div>
                  <div>
                    <p className={`text-xl font-bold leading-tight ${style.text}`}>{entry.count}</p>
                    <p className="text-[11px] font-medium text-slate-500">
                      {entry.label} Match ({entry.percentage}%)
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Students */}
      <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-end justify-between gap-3 p-4">
          <div className="flex flex-1 flex-wrap items-end gap-3">
            <div className="relative w-64 lg:w-72">
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="Search by name, register no, skill..."
                className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-xs text-slate-700 outline-none placeholder:text-slate-400 focus:border-cyan-400 focus:ring-1 focus:ring-cyan-200"
              />
            </div>

            <FilterSelect
              label="Department"
              allLabel="All Departments"
              value={departmentId}
              options={data.filters.departments}
              onChange={(value) => {
                setDepartmentId(value);
                setPage(1);
              }}
            />
            <FilterSelect
              label="Batch"
              allLabel="All Batches"
              value={batch}
              options={data.filters.batches.map((option) => ({ value: String(option.value), label: option.label }))}
              onChange={(value) => {
                setBatch(value);
                setPage(1);
              }}
            />

            <div className="flex items-center gap-2">
              {summary.match.map((entry) => (
                <button
                  key={entry.key}
                  type="button"
                  onClick={() => {
                    setBand(entry.key);
                    setPage(1);
                  }}
                  className={`flex h-9 cursor-pointer items-center justify-center rounded-lg px-3.5 text-xs font-semibold transition ${
                    band === entry.key
                      ? "border border-cyan-400 bg-cyan-50/50 text-cyan-600 shadow-xs"
                      : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-800"
                  }`}
                >
                  {entry.label} Match ({entry.count})
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <SelectionSummary selection={selection} />
            <button
              type="button"
              onClick={() => void exportToExcel(data)}
              disabled={exporting || selection.count === 0}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {exporting ? <LoaderCircle size={14} className="animate-spin" /> : <Download size={14} />} Export
            </button>
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-cyan-400 bg-white px-3.5 text-xs font-semibold text-cyan-600 shadow-xs transition hover:bg-cyan-50"
            >
              <RotateCcw size={14} /> Reset Filters
            </button>
          </div>
        </div>

        <div className={`overflow-x-auto transition-opacity ${isFetching ? "opacity-60" : ""}`} aria-busy={isFetching}>
          <table className="w-full min-w-[1020px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-y border-slate-200 bg-slate-50/70 text-slate-600">
                <th className="w-10 px-4 py-3"><SelectPageCheckbox selection={selection} noun="students" /></th>
                <th className="w-12 px-4 py-3 font-semibold" title="Rank among all eligible students">#</th>
                <th className="w-28 px-4 py-3 font-semibold">Register No.</th>
                <th className="w-44 px-4 py-3 font-semibold">Student Name</th>
                <th className="w-24 px-4 py-3 font-semibold">Department</th>
                <th className="w-20 px-4 py-3 font-semibold">CGPA</th>
                <th className="w-[34%] px-4 py-3 font-semibold">Skills</th>
                <th className="w-[22%] px-4 py-3 font-semibold">Match Score</th>
                <th className="w-32 px-4 py-3 text-center font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.data.length > 0 ? (
                data.data.map((student) => (
                  <tr key={student.studentId} className="transition hover:bg-slate-50/50">
                    <td className="px-4 py-3"><SelectRowCheckbox selection={selection} row={student} label={student.name || student.email} /></td>
                    <td className="px-4 py-3 font-semibold text-slate-600">{student.rank}</td>
                    <td className="px-4 py-3 font-medium text-slate-700">{student.registrationNumber}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-cyan-50 text-cyan-600">
                          <UserRound size={15} />
                        </div>
                        <span className="font-semibold text-slate-900">{student.name || student.email}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-700">{student.department.name}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center rounded-md bg-cyan-50 px-2 py-0.5 text-xs font-bold text-cyan-600">
                        {student.cgpa ?? "—"}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {student.skills.length === 0 && <span className="text-slate-400">—</span>}
                        {student.skills.map((skill) => (
                          <span
                            key={skill.id}
                            title={skill.matched ? "Required for this role" : undefined}
                            className={`rounded px-2 py-0.5 text-[11px] font-medium ${skill.matched ? "bg-cyan-50 text-cyan-700" : "bg-slate-100 text-slate-600"}`}
                          >
                            {skill.name}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-1.5 w-28 overflow-hidden rounded-full bg-cyan-100/70 sm:w-32">
                          <div className="h-full rounded-full bg-cyan-400" style={{ width: `${student.fitScore}%` }} />
                        </div>
                        <span className="text-xs font-bold text-slate-700">{student.fitScore}%</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <button
                        type="button"
                        onClick={() => setSelectedStudentId(student.studentId)}
                        className="inline-flex cursor-pointer items-center justify-center gap-1 whitespace-nowrap rounded-md border border-cyan-400 bg-white px-2 py-1 text-[10px] font-semibold text-cyan-600 shadow-xs transition hover:bg-cyan-50"
                      >
                        <Eye size={13} /> View Details
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    No students match the selected filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-xs text-slate-600">
          <span>
            Showing {first}–{last} of {pagination.total} students
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={pagination.page <= 1}
              onClick={() => setPage(pagination.page - 1)}
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-40"
              aria-label="Previous page"
            >
              &lsaquo;
            </button>
            {pages.map((number, index) => (
              <span key={number} className="flex items-center gap-1">
                {index > 0 && number - pages[index - 1] > 1 && <span className="px-1 text-slate-400">...</span>}
                <button
                  type="button"
                  onClick={() => setPage(number)}
                  className={`flex h-7 min-w-7 cursor-pointer items-center justify-center rounded-md border px-1.5 ${number === pagination.page ? "border-cyan-400 bg-cyan-50 font-bold text-cyan-600" : "border-slate-200 font-medium text-slate-700 hover:bg-slate-50"}`}
                >
                  {number}
                </button>
              </span>
            ))}
            <button
              type="button"
              disabled={pagination.page >= totalPages}
              onClick={() => setPage(pagination.page + 1)}
              className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-40"
              aria-label="Next page"
            >
              &rsaquo;
            </button>
          </div>
        </div>
      </section>

      {selectedStudentId && (
        <StudentDetailsDialog roleId={roleId} studentId={selectedStudentId} onClose={() => setSelectedStudentId(null)} />
      )}
    </div>
  );
}

function FilterSelect({
  label,
  allLabel,
  value,
  options,
  onChange,
}: {
  label: string;
  allLabel: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[10px] font-semibold text-slate-500">{label}</span>
      <div className="relative">
        <select
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="h-9 cursor-pointer appearance-none rounded-lg border border-slate-200 bg-white px-3 pr-8 text-xs font-medium text-slate-700 outline-none focus:border-cyan-400"
        >
          <option value="">{allLabel}</option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
        <ChevronDown size={14} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
      </div>
    </label>
  );
}

// "Download Profile": the student's fit for the role as a text file.
function downloadProfile({ role, student }: RoleStudentDetailResponse) {
  const lines = [
    `${student.name ?? student.email} (${student.registrationNumber})`,
    `${student.department.name} · Batch ${student.batch ?? "—"}`,
    `Email: ${student.email}`,
    `Phone: ${student.phone ?? "—"}`,
    "",
    `Role: ${role.jobRole} at ${role.company.name} (${role.driveDateLabel})`,
    `Match score: ${student.fitScore}% (${student.band}) · Rank ${student.rank}`,
    `  Skills ${student.breakdown.skills} · CGPA ${student.breakdown.cgpa} · Backlogs ${student.breakdown.backlogs} · Readiness ${student.breakdown.readiness}`,
    `CGPA: ${student.cgpa ?? "—"} · ${backlogText(student.backlogs)}`,
    `Matched skills: ${student.skills.filter((skill) => skill.matched).map((skill) => skill.name).join(", ") || "—"}`,
    `Missing skills: ${student.missingSkills.map((skill) => skill.name).join(", ") || "—"}`,
    `Other skills: ${student.skills.filter((skill) => !skill.matched).map((skill) => skill.name).join(", ") || "—"}`,
    `Application: ${student.application ? APPLICATION_LABELS[student.application.status] : "Not applied"}`,
    `Resume: ${
      !student.resume
        ? "Not uploaded"
        : isStoredResume(student.resume)
          ? `Uploaded to Lumina (${student.resume.fileName ?? "resume.pdf"})`
          : student.resume.url
    }`,
    "",
    "Projects:",
    ...(student.projects.length ? student.projects.map((project) => `  - ${project.title} (${project.technologies.join(", ") || project.projectType})`) : ["  —"]),
    "Internships:",
    ...(student.internships.length ? student.internships.map((internship) => `  - ${internship.title} at ${internship.companyName}`) : ["  —"]),
  ];
  downloadFile(lines.join("\n"), `${(student.name ?? student.registrationNumber).replace(/[^\w-]+/g, "_")}_profile.txt`, "text/plain;charset=utf-8");
}

function StudentDetailsDialog({ roleId, studentId, onClose }: { roleId: string; studentId: string; onClose: () => void }) {
  const { data, isLoading, error, refetch } = useGetRoleRecommendationStudentQuery({ roleId, studentId });
  const student = data?.student;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-xs" role="dialog" aria-modal="true">
      <div className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
        {isLoading ? (
          <LoadingState label="Loading student..." />
        ) : error || !data || !student ? (
          <ErrorState title="Couldn't load this student" message={getErrorMessage(error, "Try again in a moment.")} onRetry={() => void refetch()} />
        ) : (
          <>
            <div className="flex items-start justify-between border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-cyan-50 text-cyan-600">
                  <UserRound size={24} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">{student.name || student.email}</h3>
                  <p className="text-xs text-slate-500">
                    {student.registrationNumber} • {student.department.name} • Batch {student.batch ?? "—"}
                  </p>
                </div>
              </div>
              <button type="button" onClick={onClose} aria-label="Close" className="cursor-pointer rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                <X size={18} />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Role Match Score</p>
                  <p className="mt-1 text-2xl font-black text-cyan-600">{student.fitScore}%</p>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div className="h-full rounded-full bg-cyan-500" style={{ width: `${student.fitScore}%` }} />
                  </div>
                  <p className="mt-1 text-[10px] text-slate-500">
                    Rank {student.rank} of {data.eligibleStudents}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Cumulative CGPA</p>
                  <p className="mt-1 text-2xl font-black text-slate-800">{student.cgpa ?? "—"}</p>
                  <p className={`mt-1 text-[10px] font-semibold ${student.backlogs === 0 ? "text-emerald-600" : "text-amber-600"}`}>
                    {backlogText(student.backlogs)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-4 gap-2 text-center">
                {[
                  ["Skills", student.breakdown.skills],
                  ["CGPA", student.breakdown.cgpa],
                  ["Backlogs", student.breakdown.backlogs],
                  ["Readiness", student.breakdown.readiness],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-lg border border-slate-100 p-2">
                    <p className="text-sm font-bold text-slate-800">{value}</p>
                    <p className="text-[10px] text-slate-500">{label}</p>
                  </div>
                ))}
              </div>

              <div>
                <p className="mb-1.5 font-semibold text-slate-700">
                  Matched Skills & Competencies ({student.matchedSkills}/{student.totalSkills || "any"})
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {student.skills.filter((skill) => skill.matched).map((skill) => (
                    <span key={skill.id} className="inline-flex items-center gap-1 rounded-md border border-cyan-200 bg-cyan-50 px-2 py-1 text-xs font-semibold text-cyan-700">
                      <Check size={12} /> {skill.name}
                    </span>
                  ))}
                  {student.missingSkills.map((skill) => (
                    <span key={skill.id} className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2 py-1 text-xs font-semibold text-rose-600" title="Required by the role, not in the student's skills">
                      <X size={12} /> {skill.name}
                    </span>
                  ))}
                  {student.skills.filter((skill) => !skill.matched).map((skill) => (
                    <span key={skill.id} className="rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600">
                      {skill.name}
                    </span>
                  ))}
                  {student.skills.length === 0 && student.missingSkills.length === 0 && <span className="text-slate-400">No skills added</span>}
                </div>
              </div>

              <div className="space-y-1.5 rounded-lg border border-slate-100 p-3 text-slate-600">
                <p className="flex items-center gap-2"><Mail size={14} className="text-slate-400" /><span>{student.email}</span></p>
                <p className="flex items-center gap-2"><Phone size={14} className="text-slate-400" /><span>{student.phone ?? "Not provided"}</span></p>
                <p className="flex items-center gap-2">
                  <FileText size={14} className="text-slate-400" />
                  {student.resume ? (
                    <a
                      href={resumeHref(student.resume)}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(event) => student.resume && handleResumeLinkClick(event, student.resume)}
                      className="text-cyan-600 hover:underline"
                    >
                      {student.resume.fileName ?? "View resume"}
                    </a>
                  ) : (
                    <span>Resume not uploaded</span>
                  )}
                </p>
                <p className="text-[11px]">
                  Application: <span className="font-semibold text-slate-700">{student.application ? APPLICATION_LABELS[student.application.status] : "Not applied yet"}</span>
                </p>
              </div>

              {student.projects.length > 0 && (
                <div>
                  <p className="mb-1.5 font-semibold text-slate-700">Key Projects</p>
                  <div className="space-y-1.5">
                    {student.projects.map((project) => (
                      <div key={project.id} className="rounded-lg border border-slate-100 bg-slate-50/50 p-2">
                        <p className="font-semibold text-slate-800">{project.title}</p>
                        <p className="text-[10px] font-medium text-slate-500">
                          {project.technologies.length ? `Stack: ${project.technologies.join(", ")}` : project.projectType}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {student.internships.length > 0 && (
                <div>
                  <p className="mb-1.5 font-semibold text-slate-700">Internships</p>
                  <div className="space-y-1.5">
                    {student.internships.map((internship) => (
                      <div key={internship.id} className="rounded-lg border border-slate-100 bg-slate-50/50 p-2">
                        <p className="font-semibold text-slate-800">{internship.title}</p>
                        <p className="text-[10px] font-medium text-slate-500">{internship.companyName}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button type="button" onClick={onClose} className="cursor-pointer rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                Close
              </button>
              <button type="button" onClick={() => downloadProfile(data)} className="cursor-pointer rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-cyan-600">
                Download Profile
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
