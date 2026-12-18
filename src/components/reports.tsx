import {
  ArrowRight,
  BarChart3,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Download,
  FileText,
  Filter,
  ListChecks,
  LoaderCircle,
  Minus,
  ShieldCheck,
  TrendingDown,
  TrendingUp,
  UserCheck,
  UserX,
} from "lucide-react";
import { useState, type ElementType } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "material-react-toastify";
import {
  type ReportCardKey,
  type ReportParams,
  type ReportResponse,
  useGetReportFiltersQuery,
  useGetReportQuery,
} from "../redux/api";
import { ErrorState, LoadingState } from "./feedback/DataStates";
import { getErrorMessage } from "./feedback/errorMessage";
import { downloadExcel, type ExcelRow } from "./exportExcel";
import { SelectPageCheckbox, SelectRowCheckbox, SelectionSummary } from "./selection/SelectionControls";
import { useRowSelection, type RowSelection } from "./selection/useRowSelection";

// Every number and label comes from GET /api/reports and GET /api/reports/filters;
// only icons, colors and layout live here.

const PAGE_SIZES = [5, 10, 20, 50];

const CARD_STYLES: Record<ReportCardKey, { icon: ElementType; tone: string; upIsGood: boolean }> = {
  companiesVisited: { icon: BarChart3, tone: "bg-cyan-50 text-cyan-600", upIsGood: true },
  drivesConducted: { icon: FileText, tone: "bg-emerald-50 text-emerald-600", upIsGood: true },
  applications: { icon: FileText, tone: "bg-amber-50 text-amber-600", upIsGood: true },
  studentsPlaced: { icon: UserCheck, tone: "bg-sky-50 text-sky-600", upIsGood: true },
  rejected: { icon: UserX, tone: "bg-rose-50 text-rose-600", upIsGood: false },
  placementRate: { icon: TrendingUp, tone: "bg-cyan-50 text-cyan-600", upIsGood: true },
};

const STAGE_STYLES: Record<string, { color: string; background: string; icon: ElementType }> = {
  RECEIVED: { color: "#2f7ef8", background: "#eff6ff", icon: FileText },
  IN_PROGRESS: { color: "#6366f1", background: "#eef2ff", icon: ListChecks },
  COMPLETED: { color: "#f59e0b", background: "#fffbeb", icon: ClipboardCheck },
  SELECTED: { color: "#059669", background: "#ecfdf5", icon: ShieldCheck },
  REJECTED: { color: "#f05262", background: "#fff1f2", icon: UserX },
};

type CompanyHistory = ReportResponse["driveHistory"]["data"][number];

export const Reports = () => {
  const navigate = useNavigate();
  const [departmentId, setDepartmentId] = useState("");
  // "" = All Batches, the default.
  const [batch, setBatch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [exporting, setExporting] = useState(false);

  const { data: options } = useGetReportFiltersQuery();

  const params: ReportParams = {
    ...(departmentId ? { departmentId } : {}),
    ...(batch ? { batch: Number(batch) } : {}),
  };
  const { data, isLoading, isFetching, error, refetch } = useGetReportQuery(
    { ...params, page, pageSize },
    // Students apply and officers update outcomes from their own sessions: reload on open.
    { refetchOnMountOrArgChange: true },
  );
  // The filters change each company's numbers, so a new filter starts with nothing ticked.
  const selection = useRowSelection(data?.driveHistory.data ?? [], (row) => row.company.id, JSON.stringify(params));

  const clearFilters = () => {
    setDepartmentId("");
    setBatch("");
    setPage(1);
  };

  // Export Report: only the ticked Drive History companies (from any page), as an Excel file.
  // The cards, overview and totals are left out because they count every company.
  const exportReport = async (report: ReportResponse) => {
    setExporting(true);
    try {
      const { years } = report.driveHistory;
      const lines: ExcelRow[] = [
        ["Report", report.scope.label],
        [],
        ["Company", "Total Drives", ...years.map((year) => `Drives ${year}`), "Total Applications", "Students Placed", "Students Rejected", "Main Reasons"],
        ...selection.selectedRows.map((row) => [
          row.company.name,
          row.totalDrives,
          ...years.map((year) => row.drivesByYear[year] ?? 0),
          row.applications,
          row.studentsPlaced,
          row.rejected,
          row.reasons.map((reason) => `${reason.label} (${reason.count})`).join("; "),
        ]),
      ];
      // Bold: the report title and the table header.
      await downloadExcel(`placement_report_${report.scope.label}`, lines, {
        sheetName: "Placement Report",
        boldRows: [0, 2],
        freezeRows: 0,
      });
    } catch (exportError) {
      toast.error(getErrorMessage(exportError, "Couldn't export the report. Please try again."));
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="min-h-full space-y-3 pb-5 text-slate-800">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="grid grid-cols-2 gap-2 sm:flex sm:gap-3">
          <ReportFilter
            label="Department"
            allLabel="All Departments"
            value={departmentId}
            options={options?.departments ?? []}
            onChange={(value) => {
              setDepartmentId(value);
              setPage(1);
            }}
          />
          <ReportFilter
            label="Batch"
            allLabel="All Batches"
            value={batch}
            options={(options?.batches ?? []).map((option) => ({ value: String(option.value), label: option.label }))}
            onChange={(value) => {
              setBatch(value);
              setPage(1);
            }}
          />
        </div>

        <div className="flex w-full flex-wrap items-center gap-2 md:w-auto">
          <SelectionSummary selection={selection} />
          <button
            type="button"
            onClick={clearFilters}
            className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-md border border-gray-200 px-3 text-[10px] font-semibold text-gray-700 transition sm:text-xs md:flex-none"
          >
            <Filter size={14} />
            Clear Filters
          </button>
          <button
            type="button"
            onClick={() => data && void exportReport(data)}
            disabled={!data || exporting || selection.count === 0}
            className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-[10px] font-semibold text-slate-700 transition hover:border-cyan-200 hover:bg-cyan-50/40 disabled:cursor-not-allowed disabled:opacity-50 sm:text-xs md:flex-none"
          >
            {exporting ? <LoaderCircle size={14} className="animate-spin" /> : <Download size={14} />}
            Export Report
          </button>
        </div>
      </div>

      {isLoading ? (
        <LoadingState label="Loading report..." />
      ) : error || !data ? (
        <ErrorState title="Couldn't load the report" message={getErrorMessage(error, "Try again in a moment.")} onRetry={() => void refetch()} />
      ) : (
        <div className={`space-y-3 transition-opacity ${isFetching ? "opacity-60" : ""}`} aria-busy={isFetching}>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 xl:gap-3">
            {data.cards.map((card) => {
              const style = CARD_STYLES[card.key];
              const Icon = style.icon;
              const { direction } = card.change;
              const good = direction === "up" ? style.upIsGood : direction === "down" ? !style.upIsGood : null;
              const TrendIcon = direction === "up" ? TrendingUp : direction === "down" ? TrendingDown : Minus;
              return (
                <div key={card.key} className="min-w-0 rounded-lg border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
                  <div className="flex items-center gap-2.5 sm:gap-3">
                    <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full sm:h-11 sm:w-11 ${style.tone}`}>
                      <Icon size={21} />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-[10px] font-semibold text-slate-600 sm:text-xs">{card.title}</p>
                      <p className="mt-1 text-xl font-bold leading-none text-slate-900 sm:text-2xl">{card.valueLabel}</p>
                    </div>
                  </div>
                  <p className={`mt-3 flex items-center gap-1 text-[9px] font-semibold sm:text-[10px] ${good === null ? "text-slate-400" : good ? "text-emerald-600" : "text-rose-600"}`}>
                    <TrendIcon size={12} />
                    <span>{card.change.label}</span>
                  </p>
                </div>
              );
            })}
          </div>

          <div className="grid gap-3 xl:grid-cols-[1.45fr_1fr]">
            <ApplicationPipeline report={data} />
            <OutcomeStatusCard outcome={data.overview.outcome} />
          </div>

          <DriveHistory
            report={data}
            selection={selection}
            pageSize={pageSize}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
            onViewAll={(companyId) => {
              // Carry the current filters so the detail screen shows the same numbers.
              const query = new URLSearchParams({
                ...(departmentId ? { departmentId } : {}),
                ...(batch ? { batch } : {}),
              }).toString();
              navigate(`/reports/companies/${companyId}${query ? `?${query}` : ""}`);
            }}
          />
        </div>
      )}
    </div>
  );
};

function DriveHistory({
  report,
  selection,
  pageSize,
  onPageChange,
  onPageSizeChange,
  onViewAll,
}: {
  report: ReportResponse;
  selection: RowSelection<CompanyHistory>;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (size: number) => void;
  onViewAll: (companyId: string) => void;
}) {
  const { years, data: rows, totals, pagination } = report.driveHistory;
  const first = pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.pageSize + 1;
  const last = Math.min(pagination.page * pagination.pageSize, pagination.total);
  const totalPages = Math.max(1, pagination.totalPages);

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
      <h2 className="mb-3 text-sm font-bold text-slate-800 sm:text-base">Drive History</h2>

      <div className="overflow-x-auto rounded-md border border-slate-200">
        <table className="w-full min-w-[1340px] border-collapse text-left text-[10px] sm:text-xs">
          <thead className="text-slate-700">
            <tr className="bg-slate-50">
              <TableHeader rowSpan={2}><SelectPageCheckbox selection={selection} noun="companies" /></TableHeader>
              <TableHeader rowSpan={2}>Company</TableHeader>
              <TableHeader rowSpan={2}>Total Drives</TableHeader>
              <TableHeader colSpan={years.length}>Drives Conducted</TableHeader>
              <TableHeader rowSpan={2}>Total Applications</TableHeader>
              <TableHeader rowSpan={2}>Students Placed</TableHeader>
              <TableHeader rowSpan={2}>Students Rejected</TableHeader>
              <TableHeader rowSpan={2}>Main Reasons</TableHeader>
              <TableHeader rowSpan={2}>Action</TableHeader>
            </tr>
            <tr className="bg-white">
              {years.map((year) => <TableHeader key={year}>{year}</TableHeader>)}
            </tr>
          </thead>

          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={years.length + 8} className="px-3 py-10 text-center text-slate-500">No drives or applications for these filters.</td>
              </tr>
            )}
            {rows.map((row) => (
              <tr key={row.company.id} className="border-t border-slate-200 align-middle transition hover:bg-cyan-50/30">
                <TableCell><SelectRowCheckbox selection={selection} row={row} label={row.company.name} /></TableCell>
                <TableCell className="font-semibold">{row.company.name}</TableCell>
                <TableCell className="text-center font-semibold">{row.totalDrives}</TableCell>
                {years.map((year) => <TableCell key={year} className="text-center">{row.drivesByYear[year] ?? 0}</TableCell>)}
                <TableCell className="text-center font-semibold">{row.applications.toLocaleString("en-IN")}</TableCell>
                <TableCell className="text-center font-semibold">{row.studentsPlaced}</TableCell>
                <TableCell className="text-center font-semibold text-rose-500">{row.rejected}</TableCell>
                <TableCell>
                  <div className="leading-tight text-slate-700">
                    {row.reasons.length === 0 ? (
                      <span className="text-slate-400">—</span>
                    ) : (
                      row.reasons.map((reason) => <p key={reason.label}>{reason.label} ({reason.count})</p>)
                    )}
                  </div>
                </TableCell>
                <TableCell className="text-center">
                  <button type="button" onClick={() => onViewAll(row.company.id)} className="whitespace-nowrap font-semibold text-cyan-600 transition hover:text-cyan-800">
                    View All
                  </button>
                </TableCell>
              </tr>
            ))}
          </tbody>

          {rows.length > 0 && (
            <tfoot>
              <tr className="border-t border-slate-200 bg-slate-50 font-bold text-slate-800">
                <TableCell>{null}</TableCell>
                <TableCell>Total</TableCell>
                <TableCell className="text-center">{totals.totalDrives}</TableCell>
                {years.map((year) => <TableCell key={year} className="text-center">{totals.drivesByYear[year] ?? 0}</TableCell>)}
                <TableCell className="text-center">{totals.applications.toLocaleString("en-IN")}</TableCell>
                <TableCell className="text-center">{totals.studentsPlaced}</TableCell>
                <TableCell className="text-center">{totals.rejected}</TableCell>
                <TableCell className="text-center">-</TableCell>
                <TableCell className="text-center">-</TableCell>
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {/* Page buttons centred, with the "Showing ..." line under them. */}
      <div className="mt-3 flex flex-col-reverse items-center justify-center gap-2 text-[10px] text-slate-500 sm:text-xs">
        <span>Showing {first} to {last} of {pagination.total} companies</span>
        <div className="flex items-center justify-center gap-1 sm:gap-2">
          <PaginationButton aria-label="First page" onClick={() => onPageChange(1)} disabled={pagination.page <= 1}>«</PaginationButton>
          <PaginationButton aria-label="Previous page" onClick={() => onPageChange(pagination.page - 1)} disabled={pagination.page <= 1}>
            <ChevronLeft size={14} />
          </PaginationButton>
          {Array.from({ length: totalPages }, (_, index) => index + 1)
            .filter((number) => Math.abs(number - pagination.page) <= 2)
            .map((number) => (
              <PaginationButton key={number} onClick={() => onPageChange(number)} active={pagination.page === number}>
                {number}
              </PaginationButton>
            ))}
          <PaginationButton aria-label="Next page" onClick={() => onPageChange(pagination.page + 1)} disabled={pagination.page >= totalPages}>
            <ChevronRight size={14} />
          </PaginationButton>
          <select
            aria-label="Rows per page"
            value={pageSize}
            onChange={(event) => onPageSizeChange(Number(event.target.value))}
            className="ml-2 h-8 rounded-md border border-slate-200 bg-white px-2.5 font-medium text-slate-700 outline-none hover:border-cyan-200"
          >
            {PAGE_SIZES.map((size) => <option key={size} value={size}>{size} / page</option>)}
          </select>
        </div>
      </div>
    </section>
  );
}

function TableHeader({ children, colSpan, rowSpan }: { children: React.ReactNode; colSpan?: number; rowSpan?: number }) {
  return <th colSpan={colSpan} rowSpan={rowSpan} className="border-r border-slate-200 px-3 py-2.5 text-center font-semibold last:border-r-0">{children}</th>;
}

function TableCell({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <td className={`border-r border-slate-100 px-3 py-3 last:border-r-0 ${className}`}>{children}</td>;
}

function PaginationButton({ children, active = false, disabled = false, onClick, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex h-8 min-w-8 items-center justify-center rounded-md border px-1.5 text-xs transition ${active ? "border-cyan-500 bg-cyan-500 font-semibold text-white" : "border-slate-200 bg-white text-slate-700 hover:border-cyan-200 hover:bg-cyan-50/40"} disabled:cursor-not-allowed disabled:text-slate-300`}
      {...props}
    >
      {children}
    </button>
  );
}

function ReportFilter({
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
    <label className="min-w-0">
      <span className="mb-1 block text-[8px] font-semibold text-slate-700 sm:mb-1.5 sm:text-xs">{label}</span>
      <span className="relative block">
        <select value={value} onChange={(event) => onChange(event.target.value)} className="h-8 w-full appearance-none rounded-md border border-slate-200 bg-white px-1 pr-4 text-[8px] font-medium text-slate-700 outline-none transition focus:border-cyan-300 focus:ring-2 focus:ring-cyan-100 sm:h-9 sm:px-2.5 sm:pr-7 sm:text-xs">
          <option value="">{allLabel}</option>
          {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
        <ChevronDown size={14} className="pointer-events-none absolute right-1 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-500 sm:right-2 sm:h-[14px] sm:w-[14px]" />
      </span>
    </label>
  );
}

function ApplicationPipeline({ report }: { report: ReportResponse }) {
  const { stages } = report.overview;

  return (
    <section className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">Application &amp; Placement Overview</h2>
          <p className="mt-1 text-[10px] text-slate-500 sm:text-xs">Track application progress and outcomes across the report</p>
        </div>
        <div className="flex flex-wrap justify-end gap-1.5">
          <span className="rounded-full bg-cyan-50 px-2.5 py-1 text-[10px] font-semibold text-cyan-700">{report.scope.summaryLabel}</span>
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-semibold text-slate-600">{report.scope.label}</span>
        </div>
      </div>

      <div className="mt-5 overflow-x-auto pb-1">
        <div className="flex min-w-[690px] items-start justify-between gap-1 px-1 sm:min-w-0 sm:gap-0">
          {stages.map((stage, index) => {
            const style = STAGE_STYLES[stage.key] ?? STAGE_STYLES.RECEIVED;
            const Icon = style.icon;

            return (
              <div key={stage.key} className="flex min-w-[92px] flex-1 items-start">
                <div className="flex min-w-0 flex-1 flex-col items-center text-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full border-[3px] bg-white sm:h-14 sm:w-14" style={{ borderColor: style.color, color: style.color, backgroundColor: style.background }}>
                    <Icon size={23} strokeWidth={2.2} />
                  </div>
                  <p className="mt-2.5 text-xl font-bold leading-none text-slate-800 sm:text-2xl">{stage.count.toLocaleString("en-IN")}</p>
                  <p className="mt-1.5 min-h-8 max-w-[108px] text-[10px] font-semibold leading-tight text-slate-600 sm:text-xs">{stage.label}</p>
                  <p className="mt-1 text-[10px] font-medium leading-tight text-slate-400 sm:text-xs">{stage.caption}</p>
                </div>
                {index < stages.length - 1 && <ArrowRight className="mt-4 shrink-0 text-slate-300 sm:mt-5" size={25} strokeWidth={2.2} />}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

function OutcomeStatusCard({ outcome }: { outcome: ReportResponse["overview"]["outcome"] }) {
  let start = 0;
  const slices = outcome.segments.map((segment) => {
    const share = outcome.total === 0 ? 0 : (segment.count / outcome.total) * 100;
    const slice = { ...segment, start, end: start + share };
    start += share;
    return slice;
  });
  const donutBackground =
    outcome.total === 0
      ? "#eef1f6"
      : `conic-gradient(${slices.map((slice) => `${slice.color} ${slice.start}% ${slice.end}%`).join(", ")})`;

  return (
    <section className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-bold tracking-tight text-slate-900 sm:text-lg">Application Outcome Status</h2>
          <p className="mt-1 text-[10px] text-slate-500 sm:text-xs">Current outcome of all applications</p>
        </div>
        <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700">{outcome.placementRateLabel}</span>
      </div>

      <div className="mt-5 grid items-center gap-5 sm:grid-cols-[minmax(145px,0.8fr)_1fr] sm:gap-4">
        <div className="mx-auto flex h-[164px] w-[164px] items-center justify-center rounded-full p-[13px]" style={{ background: donutBackground }} role="img" aria-label="Application outcome breakdown">
          <div className="flex h-full w-full flex-col items-center justify-center rounded-full bg-white text-center shadow-inner">
            <span className="text-2xl font-bold leading-none text-slate-800">{outcome.total.toLocaleString("en-IN")}</span>
            <span className="mt-1 text-[11px] font-semibold text-slate-500">{outcome.totalLabel}</span>
          </div>
        </div>

        <div className="space-y-3">
          {outcome.segments.map((segment) => (
            <div key={segment.key} className="flex items-center gap-2 text-[10px] sm:text-xs">
              <span className="h-3.5 w-3.5 shrink-0 rounded-[4px]" style={{ backgroundColor: segment.color }} />
              <span className="min-w-0 flex-1 truncate font-semibold text-slate-600">{segment.label}</span>
              <span className="shrink-0 font-bold text-slate-600">{segment.count} ({segment.percentage.toFixed(1)}%)</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
