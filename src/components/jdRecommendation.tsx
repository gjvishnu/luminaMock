import {
  AlertTriangle,
  Building2,
  CalendarDays,
  ChevronDown,
  CircleCheckBig,
  Download,
  Eye,
  LoaderCircle,
  RotateCcw,
  ShieldCheck,
  Users,
} from "lucide-react";
import { PieChart } from "@mui/x-charts/PieChart";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  type RecommendationParams,
  type RecommendationResponse,
  type RecommendationRow,
  useGetRecommendationFiltersQuery,
  useGetRecommendationsQuery,
  useLazyGetRecommendationsQuery,
} from "../redux/api";
import { ErrorState, LoadingState } from "./feedback/DataStates";
import { getErrorMessage } from "./feedback/errorMessage";

// Every number and label comes from GET /api/recommendations and
// GET /api/recommendations/filters; only icons, colors and layout live here.

type FilterKey = "driveId" | "departmentId" | "batch" | "jobRole";
type FilterOption = { value: string; label: string };

// "" means "All".
const EMPTY_FILTERS: Record<FilterKey, string> = { driveId: "", departmentId: "", batch: "", jobRole: "" };
const PAGE_SIZES = [5, 10, 20, 50];

const CARD_STYLES: Record<string, { icon: React.ElementType; tone: string }> = {
  TOTAL_DRIVES: { icon: Building2, tone: "bg-cyan-50 text-cyan-600" },
  TOTAL_ELIGIBLE: { icon: Users, tone: "bg-emerald-50 text-emerald-600" },
  HIGH_MATCH: { icon: ShieldCheck, tone: "bg-violet-50 text-violet-600" },
  MEDIUM_MATCH: { icon: CircleCheckBig, tone: "bg-orange-50 text-orange-500" },
  LOW_MATCH: { icon: AlertTriangle, tone: "bg-rose-50 text-rose-500" },
};

const STATUS_TONES: Record<RecommendationRow["status"], string> = {
  REGISTRATION_OPEN: "bg-emerald-50 text-emerald-600",
  REGISTRATION_CLOSED: "bg-amber-50 text-amber-700",
  DRAFT: "bg-slate-100 text-slate-600",
  COMPLETED: "bg-slate-100 text-slate-600",
};

function toParams(filters: Record<FilterKey, string>): RecommendationParams {
  const params: RecommendationParams = {};
  if (filters.driveId) params.driveId = filters.driveId;
  if (filters.departmentId) params.departmentId = filters.departmentId;
  if (filters.batch) params.batch = Number(filters.batch);
  if (filters.jobRole) params.jobRole = filters.jobRole;
  return params;
}

// Export: every row matching the filters (all pages) as a CSV file.
function downloadCsv(rows: RecommendationRow[], cards: RecommendationResponse["cards"]) {
  const escape = (value: string | number | null) => {
    const text = value === null ? "" : String(value);
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const lines: (string | number | null)[][] = [
    ...cards.map((card) => [card.title, card.value]),
    [],
    ["Company", "Job Role", "CTC", "Status", "Drive Date", "Drive Time", "Venue", "Eligible", "Average Fit Score", "High", "Medium", "Low", "Department-wise Eligible"],
    ...rows.map((row) => [
      row.company.name,
      row.jobRole,
      row.ctcPackage,
      row.statusLabel,
      row.driveDateLabel,
      row.driveTime,
      row.venue,
      row.eligible,
      row.averageFitScore,
      ...row.match.map((band) => band.count),
      row.departments.map((entry) => `${entry.department.name}: ${entry.eligible}`).join("; "),
    ]),
  ];
  const csv = lines.map((line) => line.map(escape).join(",")).join("\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "best_fit_recommendations.csv";
  link.click();
  URL.revokeObjectURL(url);
}

export const JDRecommendation = () => {
  const navigate = useNavigate();
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [exporting, setExporting] = useState(false);

  const { data: options } = useGetRecommendationFiltersQuery();
  const params = toParams(filters);
  const { data, isLoading, isFetching, error, refetch } = useGetRecommendationsQuery({ ...params, page, pageSize });
  const [fetchPage] = useLazyGetRecommendationsQuery();

  const updateFilter = (key: FilterKey, value: string) => {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(1);
  };

  const resetFilters = () => {
    setFilters(EMPTY_FILTERS);
    setPage(1);
  };

  const exportCsv = async () => {
    setExporting(true);
    try {
      const rows: RecommendationRow[] = [];
      let cards: RecommendationResponse["cards"] = [];
      for (let next = 1, totalPages = 1; next <= totalPages; next += 1) {
        const result = await fetchPage({ ...params, page: next, pageSize: 100 }).unwrap();
        rows.push(...result.data);
        cards = result.cards;
        totalPages = result.pagination.totalPages;
      }
      downloadCsv(rows, cards);
    } finally {
      setExporting(false);
    }
  };

  const toOptions = (list: { value: string | number; label: string }[] | undefined): FilterOption[] =>
    (list ?? []).map((option) => ({ value: String(option.value), label: option.label }));

  return (
    <div className="min-h-full space-y-3 pb-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void exportCsv()}
            disabled={exporting || !data || data.pagination.total === 0}
            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {exporting ? <LoaderCircle size={14} className="animate-spin" /> : <Download size={14} />} Export
          </button>
          <button type="button" onClick={resetFilters} className="inline-flex h-9 items-center gap-1.5 rounded-md bg-cyan-500 px-3 text-xs font-semibold text-white shadow-sm transition hover:bg-cyan-600">
            <RotateCcw size={14} /> Reset Filters
          </button>
        </div>
      </div>

      <section className="rounded-lg border border-gray-200 bg-white p-3 shadow-sm sm:p-4">
        <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-2 sm:gap-3 lg:grid-cols-3 xl:grid-cols-6">
          <RecommendationFilter label="Drives" allLabel="All Drives" value={filters.driveId} options={toOptions(options?.drives)} onChange={(value) => updateFilter("driveId", value)} />
          <RecommendationFilter label="Department" allLabel="All Departments" value={filters.departmentId} options={toOptions(options?.departments)} onChange={(value) => updateFilter("departmentId", value)} />
          <RecommendationFilter label="Batch" allLabel="All Batches" value={filters.batch} options={toOptions(options?.batches)} onChange={(value) => updateFilter("batch", value)} />
          <RecommendationFilter label="Job Role" allLabel="All Roles" value={filters.jobRole} options={toOptions(options?.jobRoles)} onChange={(value) => updateFilter("jobRole", value)} />
        </div>
      </section>

      {isLoading ? (
        <LoadingState label="Loading recommendations..." />
      ) : error || !data ? (
        <ErrorState
          title="Couldn't load recommendations"
          message={getErrorMessage(error, "Something went wrong while fetching recommendations. Try again in a moment.")}
          onRetry={() => void refetch()}
        />
      ) : (
        <div className={`space-y-3 transition-opacity ${isFetching ? "opacity-60" : ""}`} aria-busy={isFetching}>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:gap-3 xl:grid-cols-5">
            {data.cards.map((card) => {
              const style = CARD_STYLES[card.key] ?? CARD_STYLES.TOTAL_DRIVES;
              const Icon = style.icon;
              return (
                <div key={card.key} className="min-w-0 rounded-lg border border-gray-200 bg-white p-3 shadow-sm sm:p-4">
                  <div className="flex items-start gap-2.5">
                    <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${style.tone}`}><Icon size={21} /></div>
                    <div className="min-w-0">
                      <p className="truncate text-[10px] font-semibold text-slate-600 sm:text-xs" title={card.title}>{card.title}</p>
                      <p className="mt-1 text-xl font-bold leading-none text-slate-900 sm:text-2xl">{card.value.toLocaleString("en-IN")}</p>
                      <p className="mt-2 truncate text-[10px] text-slate-500">{card.caption}</p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <RecommendationTable
            response={data}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
            // The ranked-student screen for this row's drive and job role.
            onViewDetail={(row) => navigate(`/jdrecommendation/${row.driveId}/students?roleId=${row.roleId}`)}
          />
        </div>
      )}
    </div>
  );
};

function RecommendationFilter({
  label,
  allLabel,
  value,
  options,
  onChange,
}: {
  label: string;
  allLabel: string;
  value: string;
  options: FilterOption[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="min-w-0">
      <span className="mb-1 block text-[8px] font-semibold text-slate-700 sm:mb-1.5 sm:text-xs">{label}</span>
      <span className="relative block">
        <select value={value} onChange={(event) => onChange(event.target.value)} className="h-8 w-full appearance-none rounded-md border border-slate-200 bg-white px-1 pr-4 text-[8px] font-medium text-slate-700 outline-none transition focus:border-cyan-300 focus:ring-2 focus:ring-cyan-100 sm:h-9 sm:px-2.5 sm:pr-7 sm:text-xs">
          <option value="">{allLabel}</option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
        <ChevronDown size={14} className="pointer-events-none absolute right-1 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-500 sm:right-2 sm:h-[14px] sm:w-[14px]" />
      </span>
    </label>
  );
}

function RecommendationTable({
  response,
  pageSize,
  onPageChange,
  onPageSizeChange,
  onViewDetail,
}: {
  response: RecommendationResponse;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  onViewDetail: (row: RecommendationRow) => void;
}) {
  const { data: rows, pagination } = response;
  const first = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.pageSize + 1;
  const last = Math.min(pagination.page * pagination.pageSize, pagination.total);
  const totalPages = Math.max(1, pagination.totalPages);
  const pageButton = "flex h-7 min-w-7 items-center justify-center rounded-md border px-1.5 disabled:opacity-40";

  return (
    <section className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1180px] border-collapse text-left text-[10px] sm:text-xs">
          <thead>
            <tr className="bg-slate-50 text-slate-700">
              <th className="w-[175px] border-b border-slate-200 px-3 py-3 font-semibold">Drive / Job Role</th>
              <th className="w-[165px] border-b border-slate-200 px-3 py-3 font-semibold">Drive Date &amp; Time</th>
              <th className="w-[145px] border-b border-slate-200 px-3 py-3 font-semibold">Eligible Students</th>
              <th className="w-[245px] border-b border-slate-200 px-3 py-3 font-semibold">
                <span className="block">Match Distribution</span>
                <span className="mt-1 block text-[9px] font-medium text-slate-500">
                  ● {response.matchBands.map((band) => `${band.label[0]} ${band.min}+`).join(" / ")}
                </span>
              </th>
              <th className="w-[385px] border-b border-slate-200 px-3 py-3 font-semibold">Department-wise Eligibility (Eligible Students)</th>
              <th className="w-[160px] border-b border-slate-200 px-3 py-3 text-center font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="px-3 py-10 text-center text-slate-500">No drives match these filters.</td>
              </tr>
            )}
            {rows.map((row) => (
              <tr key={row.roleId} className="border-b border-slate-100 align-top last:border-0 hover:bg-slate-50/40">
                <td className="px-3 py-3">
                  <p className="font-bold text-slate-800">{row.jobRole}</p>
                  <p className="mt-2 text-[10px] font-medium text-slate-700">{row.company.name}</p>
                  <p className="mt-1 text-[10px] text-slate-500">CTC {row.ctcPackage}</p>
                  <span className={`mt-2 inline-flex rounded-md px-2 py-1 text-[9px] font-semibold ${STATUS_TONES[row.status]}`}>{row.statusLabel}</span>
                </td>
                <td className="px-3 py-3">
                  <p className="flex items-center gap-2 font-semibold text-slate-700">
                    <CalendarDays size={14} />
                    {row.driveDateLabel}
                    {row.driveTime ? `, ${row.driveTime}` : ""}
                  </p>
                  <p className="mt-3 flex items-center gap-2 font-medium text-slate-600"><Building2 size={14} />{row.venue || "—"}</p>
                </td>
                <td className="px-3 py-3 text-center">
                  <p className="mt-6 text-xl font-bold text-slate-800">{row.eligible}</p>
                  {row.averageFitScore !== null && <p className="text-[10px] text-slate-500">Avg fit {row.averageFitScore}</p>}
                  <button type="button" onClick={() => onViewDetail(row)} className="mt-1 cursor-pointer text-[10px] font-semibold text-cyan-500 hover:text-cyan-700">
                    View Eligible
                  </button>
                </td>
                <td className="px-3 py-3"><MatchDistribution row={row} /></td>
                <td className="px-3 py-3"><DepartmentEligibility row={row} /></td>
                <td className="px-3 py-3">
                  <div className="mt-6 flex justify-center">
                    <button type="button" onClick={() => onViewDetail(row)} className="inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-md bg-cyan-500 px-3 text-[10px] font-semibold text-white shadow-xs transition hover:bg-cyan-600">
                      <Eye size={13} /> View Detail
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-3 py-2.5 text-[10px] text-slate-500 sm:px-4 sm:text-xs">
        <span>Showing {first} to {last} of {pagination.total} job roles</span>
        <div className="flex items-center gap-1">
          <button type="button" aria-label="First page" disabled={pagination.page <= 1} onClick={() => onPageChange(1)} className={`${pageButton} border-slate-200 text-slate-500`}>«</button>
          <button type="button" aria-label="Previous page" disabled={pagination.page <= 1} onClick={() => onPageChange(pagination.page - 1)} className={`${pageButton} border-slate-200 text-slate-500`}>‹</button>
          {Array.from({ length: totalPages }, (_, index) => index + 1)
            .filter((number) => Math.abs(number - pagination.page) <= 2)
            .map((number) => (
              <button
                key={number}
                type="button"
                onClick={() => onPageChange(number)}
                className={`${pageButton} ${number === pagination.page ? "border-cyan-500 bg-cyan-50 font-semibold text-cyan-500" : "border-slate-200 font-medium text-slate-700"}`}
              >
                {number}
              </button>
            ))}
          <button type="button" aria-label="Next page" disabled={pagination.page >= totalPages} onClick={() => onPageChange(pagination.page + 1)} className={`${pageButton} border-slate-200 text-slate-500`}>›</button>
          <button type="button" aria-label="Last page" disabled={pagination.page >= totalPages} onClick={() => onPageChange(totalPages)} className={`${pageButton} border-slate-200 text-slate-500`}>»</button>
          <select
            aria-label="Rows per page"
            value={pageSize}
            onChange={(event) => onPageSizeChange(Number(event.target.value))}
            className="ml-3 h-7 rounded-md border border-slate-200 bg-white px-2 font-medium text-slate-700 outline-none"
          >
            {PAGE_SIZES.map((size) => <option key={size} value={size}>{size} / page</option>)}
          </select>
        </div>
      </div>
    </section>
  );
}

function MatchDistribution({ row }: { row: RecommendationRow }) {
  const slices = row.match
    .filter((band) => band.count > 0)
    .map((band, index) => ({ id: index, value: band.count, label: band.label, color: band.color }));

  return (
    <div className="flex items-center gap-2">
      <PieChart
        series={[{ data: slices.length ? slices : [{ id: 0, value: 1, label: "", color: "#eef1f6" }], innerRadius: 19, outerRadius: 34, paddingAngle: 1, cornerRadius: 1, arcLabel: () => "" }]}
        width={80}
        height={76}
        hideLegend
        margin={{ top: 2, bottom: 2, left: 2, right: 2 }}
        slotProps={{ tooltip: { trigger: "none" } }}
      />
      <div className="min-w-[122px] space-y-1.5">
        {row.match.map((band) => (
          <div key={band.key} className="flex items-center gap-1.5 text-[10px] font-medium text-slate-600">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: band.color }} />
            <span className="w-[86px]">{band.label} ({band.percentage}%)</span>
            <span className="font-semibold text-slate-700">{band.count}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function DepartmentEligibility({ row }: { row: RecommendationRow }) {
  if (row.departments.length === 0) {
    return <p className="mt-6 text-[10px] text-slate-400">No students meet this role&apos;s criteria yet.</p>;
  }
  const maxValue = Math.max(...row.departments.map((entry) => entry.eligible));
  return (
    <div className="space-y-1.5">
      {row.departments.map((entry) => (
        <div key={entry.department.id ?? "none"} className="flex items-center gap-2 text-[10px] font-medium text-slate-700">
          <span className="w-20 shrink-0 truncate" title={entry.department.name}>{entry.department.name}</span>
          <span className="h-1.5 flex-1 rounded-full bg-slate-100">
            <span className="block h-full rounded-full bg-cyan-500" style={{ width: `${(entry.eligible / maxValue) * 100}%` }} />
          </span>
          <span className="w-[72px] shrink-0 text-right font-semibold text-slate-700">{entry.eligible} ({entry.percentage}%)</span>
        </div>
      ))}
    </div>
  );
}
