import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  RotateCcw,
  AlertTriangle,
  FileText,
  UserRound,
  UserX,
  Ban,
  ArrowRight,
  ChevronDown,
  Eye,
  FileUser,
  LoaderCircle,
  CheckCircle2,
  UserSearch,
  type LucideIcon,
} from "lucide-react";
import { EmptyState, ErrorState, LoadingState } from "./feedback/DataStates";
import { getErrorMessage } from "./feedback/errorMessage";
import { toast } from "material-react-toastify";
import { PieChart } from "@mui/x-charts/PieChart";
import { useMediaQuery } from "@mui/material";
import {
  type StudentAttentionKey,
  type StudentListFilters,
  type StudentPlacementStatus,
  type StudentRecord,
  type StudentResumeInfo,
  useGetStudentFilterOptionsQuery,
  useGetStudentInsightsQuery,
  useGetStudentsPageQuery,
} from "../redux/api";
import { Pagination } from "./student/shared/Pagination";
import { StudentAttentionModal } from "./studentAttentionModal";
import { downloadExcel, excelNumber, type ExcelRow } from "./exportExcel";
import { SelectPageCheckbox, SelectRowCheckbox, SelectionSummary } from "./selection/SelectionControls";
import { useRowSelection, type RowSelection } from "./selection/useRowSelection";
import { handleResumeLinkClick, resumeHref } from "./student/shared/resumeFile";

type FilterOption = { value: string; label: string };

// Selected value of each dropdown; "" means "All".
const EMPTY_FILTERS = {
  departmentId: "",
  batch: "",
  cgpaRange: "",
  placementStatus: "",
  backlogs: "",
};

const SEARCH_DEBOUNCE_MS = 300;

// Hand-picked, clearly different colours for the first departments.
const DEPARTMENT_COLORS = [
  "#3B82F6", // blue
  "#45C484", // green
  "#FDBA2D", // amber
  "#9467C7", // purple
  "#ED7181", // rose
  "#3BAFD1", // sky
  "#F97316", // orange
  "#0F766E", // dark teal
  "#6366F1", // indigo
  "#EC4899", // pink
  "#84CC16", // lime
  "#B91C1C", // dark red
  "#A16207", // mustard
  "#1E3A8A", // navy
  "#D946EF", // fuchsia
  "#64748B", // slate
  "#78350F", // brown
  "#4D7C0F", // olive
];

// Every department gets its own colour: past the list, hues are spread by the golden angle
// so they never repeat.
function getDepartmentColor(index: number): string {
  if (index < DEPARTMENT_COLORS.length) return DEPARTMENT_COLORS[index];
  const step = index - DEPARTMENT_COLORS.length;
  const hue = Math.round((step * 137.508) % 360);
  const lightness = [45, 60, 35][step % 3];
  return `hsl(${hue}, 65%, ${lightness}%)`;
}

// Count badge colours of the Need Attention popup's tabs, matching the card.
const ATTENTION_BADGE_CLASSES = {
  danger: "bg-red-50 text-red-600",
  warning: "bg-orange-50 text-orange-600",
  purple: "bg-cyan-50 text-cyan-600",
  blue: "bg-blue-50 text-blue-600",
} as const;

// Icon and color of each "Need Attention" item, by its key from GET /api/students/insights.
const ATTENTION_STYLES: Record<
  StudentAttentionKey,
  { type: "danger" | "warning" | "purple" | "blue"; icon: LucideIcon }
> = {
  PROFILE_NOT_CREATED: { type: "danger", icon: UserX },
  LOW_CGPA: { type: "danger", icon: AlertTriangle },
  ACTIVE_BACKLOGS: { type: "warning", icon: AlertTriangle },
  NO_RESUME: { type: "warning", icon: FileText },
  INCOMPLETE_PROFILE: { type: "purple", icon: UserRound },
  NO_DRIVE_APPLICATIONS: { type: "blue", icon: Ban },
};

function DepartmentChartSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading department data"
      className="flex animate-pulse flex-col items-center gap-2 lg:flex-row lg:items-center"
    >
      <div className="flex h-[230px] w-full shrink-0 items-center justify-center lg:w-[230px] max-sm:h-[120px]">
        <div className="h-[176px] w-[176px] rounded-full border-[36px] border-slate-100 max-sm:h-[96px] max-sm:w-[96px] max-sm:border-[20px]" />
      </div>
      <div className="w-full min-w-0 flex-1 space-y-3 max-sm:space-y-1.5">
        <div className="h-2.5 w-full rounded bg-slate-100 max-sm:h-1.5" />
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="flex items-center gap-2 max-sm:gap-1">
            <div className="h-3 w-3 shrink-0 rounded-full bg-slate-100 max-sm:h-1.5 max-sm:w-1.5" />
            <div className="h-2.5 flex-1 rounded bg-slate-100 max-sm:h-1.5" />
            <div className="h-2.5 w-10 rounded bg-slate-100 max-sm:h-1.5 max-sm:w-4" />
            <div className="h-2.5 w-8 rounded bg-slate-100 max-sm:h-1.5 max-sm:w-3" />
          </div>
        ))}
      </div>
    </div>
  );
}

function AttentionSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading attention items" className="animate-pulse space-y-1">
      {Array.from({ length: 5 }).map((_, index) => (
        <div
          key={index}
          className="flex min-h-[54px] items-center gap-2 rounded-md border border-gray-100 px-2 py-1.5 max-sm:min-h-[32px] max-sm:gap-1 max-sm:px-1"
        >
          <div className="h-8 w-8 shrink-0 rounded-md bg-slate-100 max-sm:h-5 max-sm:w-5" />
          <div className="flex-1 space-y-1.5 max-sm:space-y-1">
            <div className="h-2.5 w-2/5 rounded bg-slate-100 max-sm:h-1.5" />
            <div className="h-2 w-3/5 rounded bg-slate-100 max-sm:h-1" />
          </div>
          <div className="h-3 w-12 rounded bg-slate-100 max-sm:h-1.5 max-sm:w-6" />
        </div>
      ))}
    </div>
  );
}

// Number of batch years in the Batch filter: the current year plus the previous 5.
const BATCH_YEARS = 6;

export const Students = () => {
  const { data: filterOptions } = useGetStudentFilterOptionsQuery();
  const [selected, setSelected] = useState(EMPTY_FILTERS);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  // Wait until the user stops typing before searching.
  useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Enter or the search icon searches straight away, without waiting for the debounce.
  const submitSearch = () => setSearch(searchInput.trim());

  const updateFilter = (key: keyof typeof EMPTY_FILTERS) => (value: string) =>
    setSelected((current) => ({ ...current, [key]: value }));

  const resetFilters = () => {
    setSelected(EMPTY_FILTERS);
    setSearchInput("");
    setSearch("");
  };

  const departmentOptions: FilterOption[] = (filterOptions?.departments ?? []).map(
    (department) => ({ value: department.id, label: department.name }),
  );
  // The current year and the 5 years before it, newest first (e.g. 2026 … 2021).
  const currentYear = new Date().getFullYear();
  const batchOptions: FilterOption[] = Array.from({ length: BATCH_YEARS }, (_, index) => {
    const year = String(currentYear - index);
    return { value: year, label: year };
  });
  const cgpaRangeOptions: FilterOption[] = filterOptions?.cgpaRanges ?? [];
  const placementStatusOptions: FilterOption[] = filterOptions?.placementStatuses ?? [];
  const backlogOptions: FilterOption[] = filterOptions?.backlogs ?? [];

  // Turn the selected dropdown values into GET /api/students query parameters.
  const filters: StudentListFilters = {};
  if (selected.departmentId) filters.departmentId = selected.departmentId;
  if (selected.batch) filters.batch = Number(selected.batch);
  if (selected.placementStatus) {
    filters.placementStatus = selected.placementStatus as StudentListFilters["placementStatus"];
  }
  const cgpaRange = filterOptions?.cgpaRanges.find((option) => option.value === selected.cgpaRange);
  if (cgpaRange?.cgpaMin != null) filters.cgpaMin = cgpaRange.cgpaMin;
  if (cgpaRange?.cgpaMax != null) filters.cgpaMax = cgpaRange.cgpaMax;
  const backlogRange = filterOptions?.backlogs.find((option) => option.value === selected.backlogs);
  if (backlogRange?.backlogsMin != null) filters.backlogsMin = backlogRange.backlogsMin;
  if (backlogRange?.backlogsMax != null) filters.backlogsMax = backlogRange.backlogsMax;
  if (search) filters.search = search;

  const {
    data: insights,
    isLoading: insightsLoading,
    isFetching: insightsFetching,
    error: insightsError,
    refetch: refetchInsights,
  } = useGetStudentInsightsQuery({
    // Need Attention follows the Department and Batch dropdowns.
    ...(selected.departmentId ? { departmentId: selected.departmentId } : {}),
    ...(selected.batch ? { batch: Number(selected.batch) } : {}),
  });

  // A different colour for every department.
  const departmentData = (insights?.departmentWiseEligible.departments ?? []).map(
    (department, index) => ({
      id: department.id ?? `no-department-${index}`,
      value: department.eligible,
      label: department.name,
      percentage: department.percentage,
      color: getDepartmentColor(index),
    }),
  );

  const totalStudents = insights?.departmentWiseEligible.totalEligible ?? 0;

  const attentionItems = (insights?.needAttention ?? []).map((item) => ({
    ...item,
    ...ATTENTION_STYLES[item.key],
  }));

  // Errors take priority so a failed refetch never shows stale-looking empty UI.
  const insightsState: "loading" | "error" | "ready" = insightsError
    ? "error"
    : insightsLoading
      ? "loading"
      : "ready";
  // Need Attention popup: the item whose students are shown, or null when closed.
  const [attentionModalKey, setAttentionModalKey] = useState<StudentAttentionKey | null>(null);
  const closeAttentionModal = useCallback(() => setAttentionModalKey(null), []);

  const retryInsights = () => {
    void refetchInsights();
  };

  const isMobile = useMediaQuery("(max-width: 639px)");

  const chartSize = isMobile ? 120 : 220;
  const innerRadius = isMobile ? 28 : 52;
  const outerRadius = isMobile ? 48 : 88;

  return (
    <>
      <div className="">
        <div className="w-full rounded-lg border border-gray-200 bg-white p-3 shadow-sm">
          <div
            className="
    grid
    grid-cols-4
    gap-x-1.5
    gap-y-1.5
    lg:flex
    lg:items-end
    lg:gap-x-3
    lg:gap-y-0
  "
          >
            {/* Department */}
            <FilterSelect
              label="Department"
              allLabel="All Departments"
              options={departmentOptions}
              value={selected.departmentId}
              onChange={updateFilter("departmentId")}
            />

            {/* Batch */}
            <FilterSelect
              label="Batch"
              allLabel="All Batches"
              options={batchOptions}
              value={selected.batch}
              onChange={updateFilter("batch")}
            />

            {/* CGPA */}
            <FilterSelect
              label="CGPA Range"
              allLabel="All CGPA"
              options={cgpaRangeOptions}
              value={selected.cgpaRange}
              onChange={updateFilter("cgpaRange")}
            />

            {/* Placement Status */}
            <FilterSelect
              label="Placement Status"
              allLabel="All Status"
              options={placementStatusOptions}
              value={selected.placementStatus}
              onChange={updateFilter("placementStatus")}
            />

            {/* Backlogs */}
            <FilterSelect
              label="Backlogs"
              allLabel="All"
              options={backlogOptions}
              value={selected.backlogs}
              onChange={updateFilter("backlogs")}
            />

            {/* Search */}
            <div className="min-w-0 lg:flex-1">
              <label
                className="
        mb-1 block
        text-[11px]
        font-medium
        text-gray-700
        max-sm:mb-0.5
        max-sm:text-[7px]
      "
              >
                Search Student
              </label>

              <div className="relative">
                <input
                  type="text"
                  placeholder="Search by name"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") submitSearch();
                  }}
                  className="
          h-9
          w-full
          rounded-md
          border
          border-gray-200
          bg-white
          pl-3
          pr-9
          text-xs
          text-gray-700
          outline-none
          transition
          placeholder:text-gray-400
          focus:border-gray-400
          max-sm:h-7
          max-sm:rounded-[4px]
          max-sm:px-1.5
          max-sm:pr-5
          max-sm:text-[7px]
        "
                />

                <button
                  type="button"
                  aria-label="Search"
                  onClick={submitSearch}
                  className="
          absolute
          right-3
          top-1/2
          -translate-y-1/2
          text-gray-500
          transition
          hover:text-gray-700
          max-sm:right-1
        "
                >
                  <Search size={16} className="max-sm:h-2.5 max-sm:w-2.5" />
                </button>
              </div>
            </div>

            {/* Reset */}
            <div className="min-w-0">
              <label
                className="
        mb-1 block
        text-[11px]
        font-medium
        text-gray-700
        max-sm:mb-0.5
        max-sm:text-[7px]
      "
              >
                &nbsp;
              </label>

              <button
                type="button"
                onClick={resetFilters}
                className="
        flex
        h-9
        w-full
        items-center
        justify-center
        gap-1.5
        rounded-md
        border
        border-gray-200
        bg-white
        px-3
        text-xs
        font-medium
        text-gray-600
        transition
        hover:bg-gray-50
        lg:w-auto
        max-sm:h-7
        max-sm:gap-0.5
        max-sm:rounded-[4px]
        max-sm:px-1.5
        max-sm:text-[7px]
      "
              >
                <RotateCcw size={14} className="max-sm:h-2.5 max-sm:w-2.5" />
                Reset
              </button>
            </div>
          </div>
        </div>

        {/* Reports */}
        <div className="mt-3 grid grid-cols-2 gap-2 xl:grid-cols-[1.15fr_0.85fr] sm:gap-3">
          {/* ================= DEPARTMENT CHART - LEFT ================= */}
          <div className="min-w-0 rounded-lg border border-gray-200 bg-white p-3 shadow-sm max-sm:p-2">
            <h2 className="mb-1 text-[14px] font-semibold text-slate-800 max-sm:text-[10px]">
              Department-wise Eligible Students
            </h2>

            {insightsState === "loading" ? (
              <DepartmentChartSkeleton />
            ) : insightsState === "error" ? (
              <ErrorState
                size="sm"
                title="Couldn't load insights"
                onRetry={retryInsights}
                retrying={insightsFetching}
              />
            ) : departmentData.length === 0 || totalStudents === 0 ? (
              <EmptyState
                size="sm"
                title="No eligible students yet"
                description="Department-wise numbers will appear here once students become eligible for placements."
              />
            ) : (
            <div className="flex flex-col items-center gap-2 lg:flex-row lg:items-center">
              {/* DONUT CHART */}
              <div
                className="
          relative
          flex
          h-[230px]
          w-full
          shrink-0
          items-center
          justify-center
          lg:w-[230px]
          max-sm:h-[120px]
        "
              >
                <PieChart
                  series={[
                    {
                      // Departments with 0 students stay in the table but get no slice.
                      data: departmentData.filter((department) => department.value > 0),
                      innerRadius: innerRadius,
                      outerRadius: outerRadius,
                      paddingAngle: 1,
                      cornerRadius: 2,
                    },
                  ]}
                  width={chartSize}
                  height={chartSize}
                  hideLegend
                  slotProps={{
                    tooltip: {
                      trigger: "none",
                    },
                  }}
                />

                {/* CENTER CONTENT */}
                <div
                  className="
            pointer-events-none
            absolute
            left-1/2
            top-1/2
            flex
            -translate-x-1/2
            -translate-y-1/2
            flex-col
            items-center
          "
                >
                  <span
                    className="
              text-[18px]
              font-bold
              leading-none
              text-slate-800
              max-sm:text-[10px]
            "
                  >
                    {totalStudents}
                  </span>

                  <span
                    className="
              mt-1
              text-center
              text-[9px]
              leading-tight
              text-slate-500
              max-sm:mt-0.5
              max-sm:text-[5px]
            "
                  >
                    Total Eligible
                    <br />
                    Students
                  </span>
                </div>
              </div>

              {/* DEPARTMENT TABLE */}
              <div className="w-full min-w-0 flex-1">
                {/* Header */}
                <div
                  className="
            grid
            grid-cols-[1fr_80px_55px]
            border-b
            border-gray-100
            pb-1.5
            text-[9px]
            font-semibold
            text-slate-500
            max-sm:grid-cols-[1fr_35px_25px]
            max-sm:pb-1
            max-sm:text-[6px]
          "
                >
                  <span>Department</span>
                  <span className="text-right">Eligible</span>
                  <span className="text-right">%</span>
                </div>

                {/* Rows */}
                <div className="max-h-[230px] overflow-y-auto max-sm:max-h-[120px]">
                  {departmentData.map((department) => {
                    return (
                      <div
                        key={department.id}
                        className="
                  grid
                  min-h-[32px]
                  grid-cols-[1fr_80px_55px]
                  items-center
                  border-b
                  border-gray-100
                  text-[10px]
                  max-sm:min-h-[20px]
                  max-sm:grid-cols-[1fr_35px_25px]
                  max-sm:text-[6px]
                "
                      >
                        {/* Department */}
                        <div
                          className="
                    flex
                    min-w-0
                    items-center
                    gap-1.5
                    max-sm:gap-1
                  "
                        >
                          <span
                            className="
                      h-3
                      w-3
                      shrink-0
                      rounded-full
                      max-sm:h-1
                      max-sm:w-1
                    "
                            style={{
                              backgroundColor: department.color,
                            }}
                          />

                          <span className="truncate text-slate-600">
                            {department.label}
                          </span>
                        </div>

                        {/* Count */}
                        <span className="text-right font-medium text-slate-600">
                          {department.value}
                        </span>

                        {/* Percentage */}
                        <span className="text-right font-medium text-slate-500">
                          {department.percentage.toFixed(1)}%
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
            )}
          </div>

          {/* NEED ATTENTION - RIGHT */}
          <div className="min-w-0 rounded-lg border border-gray-200 bg-white p-3 shadow-sm max-sm:p-2">
            <h2 className="mb-2 text-[14px] font-semibold text-slate-800 max-sm:mb-1.5 max-sm:text-[10px]">
              Need Attention
            </h2>

            {insightsState === "loading" ? (
              <AttentionSkeleton />
            ) : insightsState === "error" ? (
              <ErrorState
                size="sm"
                title="Couldn't load insights"
                onRetry={retryInsights}
                retrying={insightsFetching}
              />
            ) : attentionItems.length === 0 ? (
              <EmptyState
                size="sm"
                icon={CheckCircle2}
                title="All caught up"
                description="No students need attention right now."
              />
            ) : (
            <div className="space-y-1">
              {attentionItems.map((item) => {
                const Icon = item.icon;

                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setAttentionModalKey(item.key)}
                    title={`View ${item.title.toLowerCase()} students`}
                    className="
              flex
              min-h-[54px]
              items-center
              gap-2
              rounded-md
              border
              border-gray-100
              bg-white
              px-2
              py-1.5
              shadow-[0_1px_3px_rgba(0,0,0,0.03)]
              w-full
              cursor-pointer
              text-left
              transition
              hover:border-cyan-200
              hover:bg-cyan-50/40
              max-sm:min-h-[32px]
              max-sm:gap-1
              max-sm:px-1
              max-sm:py-1
            "
                  >
                    {/* Icon */}
                    <div
                      className={`
                flex
                h-8
                w-8
                shrink-0
                items-center
                justify-center
                rounded-md
                max-sm:h-5
                max-sm:w-5
                ${
                  item.type === "danger"
                    ? "bg-red-50 text-red-500"
                    : item.type === "warning"
                      ? "bg-orange-50 text-orange-500"
                      : item.type === "purple"
                        ? "bg-purple-50 text-purple-500"
                        : "bg-blue-50 text-blue-500"
                }
              `}
                    >
                      <Icon
                        size={16}
                        strokeWidth={2}
                        className="max-sm:h-2.5 max-sm:w-2.5"
                      />
                    </div>

                    {/* Text */}
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[11px] font-semibold text-slate-700 max-sm:text-[7px]">
                        {item.title}
                      </p>

                      <p className="mt-0.5 truncate text-[9px] text-slate-400 max-sm:text-[6px]">
                        {item.description}
                      </p>
                    </div>

                    {/* Count */}
                    <div
                      className={`
                shrink-0
                text-right
                text-[12px]
                font-semibold
                max-sm:text-[7px]
                ${
                  item.type === "danger"
                    ? "text-red-500"
                    : item.type === "warning"
                      ? "text-orange-500"
                      : item.type === "purple"
                        ? "text-cyan-500"
                        : "text-blue-500"
                }
              `}
                    >
                      {item.count}

                      <span className="ml-0.5 text-[9px] font-normal text-slate-400 max-sm:text-[5px]">
                        Students
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
            )}

            {/* Footer */}
            {attentionItems.length > 0 && (
              <div className="mt-1.5 border-t border-gray-100 pt-2 max-sm:mt-1 max-sm:pt-1">
                <button
                  type="button"
                  onClick={() => setAttentionModalKey(attentionItems[0].key)}
                  className="flex items-center gap-1 text-[10px] font-medium text-blue-600 hover:text-blue-700 max-sm:text-[7px]"
                >
                  View all students
                  <ArrowRight size={12} className="max-sm:h-2.5 max-sm:w-2.5" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Student table */}
        <div className="mt-2">
          <StudentTable filters={filters} />
        </div>
      </div>

      {attentionModalKey && (
        <StudentAttentionModal
          tabs={attentionItems.map((item) => ({
            key: item.key,
            title: item.title,
            description: item.description,
            count: item.count,
            badgeClass: ATTENTION_BADGE_CLASSES[item.type],
          }))}
          initialKey={attentionModalKey}
          departmentId={selected.departmentId || undefined}
          batch={selected.batch ? Number(selected.batch) : undefined}
          onClose={closeAttentionModal}
        />
      )}
    </>
  );
};

function FilterSelect({
  label,
  allLabel,
  options,
  value,
  onChange,
}: {
  label: string;
  /** Text of the first option, which clears this filter. */
  allLabel: string;
  options: FilterOption[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="min-w-0 lg:flex-1">
      <label
        className="
          mb-1
          block
          truncate
          text-[11px]
          font-medium
          text-gray-700
          max-sm:mb-0.5
          max-sm:text-[7px]
        "
      >
        {label}
      </label>

      <div className="relative">
        <select
          className="
            h-9
            w-full
            min-w-0
            appearance-none
            rounded-md
            border
            border-gray-200
            bg-white
            px-2.5
            pr-8
            text-xs
            text-gray-600
            outline-none
            transition
            focus:border-gray-400
            cursor-pointer
            max-sm:h-7
            max-sm:rounded-[4px]
            max-sm:px-1
            max-sm:pr-4
            max-sm:text-[7px]
          "
          value={value}
          onChange={(event) => onChange(event.target.value)}
        >
          <option value="">{allLabel}</option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        <ChevronDown
          size={14}
          strokeWidth={1.8}
          className="
            pointer-events-none
            absolute
            right-2.5
            top-1/2
            -translate-y-1/2
            text-gray-400
            max-sm:right-1
            max-sm:h-2.5
            max-sm:w-2.5
          "
        />
      </div>
    </div>
  );
}

// Shared by the header and every row so columns always line up.
// Flexible tracks stretch to fill wide screens; minimums keep content readable
// and trigger horizontal scroll on small screens.
const STUDENT_TABLE_COLUMNS = [
  "24px", // checkbox
  "minmax(160px, 1.6fr)", // student
  "minmax(170px, 1.6fr)", // email
  "minmax(96px, 1fr)", // register no.
  "minmax(90px, 0.9fr)", // department
  "minmax(96px, 1fr)", // batch
  "minmax(52px, 0.5fr)", // cgpa
  "minmax(64px, 0.6fr)", // backlogs
  "minmax(140px, 1.4fr)", // skills
  "minmax(124px, 1.1fr)", // placement status
  "minmax(132px, 1.1fr)", // resume
  "80px", // actions
].join(" ");

type BadgeTone = "green" | "amber" | "blue" | "purple" | "red" | "slate";

const badgeToneStyles: Record<BadgeTone, { badge: string; dot: string }> = {
  green: { badge: "bg-green-50 text-green-700 ring-green-100", dot: "bg-green-500" },
  amber: { badge: "bg-amber-50 text-amber-700 ring-amber-100", dot: "bg-amber-500" },
  blue: { badge: "bg-blue-50 text-blue-700 ring-blue-100", dot: "bg-blue-500" },
  purple: { badge: "bg-purple-50 text-purple-700 ring-purple-100", dot: "bg-purple-500" },
  red: { badge: "bg-red-50 text-red-600 ring-red-100", dot: "bg-red-500" },
  slate: { badge: "bg-slate-50 text-slate-500 ring-slate-100", dot: "bg-slate-400" },
};

// Keyed by the normalized status code (e.g. "NOT_PLACED", or "Not Placed" → "NOT_PLACED").
const placementStatusTones: Record<string, BadgeTone> = {
  PLACED: "green",
  NOT_PLACED: "amber",
  UNPLACED: "amber",
  IN_PROCESS: "blue",
  IN_PROGRESS: "blue",
  INTERVIEW: "blue",
  SHORTLISTED: "purple",
  OFFERED: "green",
  NOT_ELIGIBLE: "red",
  REJECTED: "red",
};

function toStatusCode(value: string): string {
  return value.trim().toUpperCase().replace(/[\s-]+/g, "_");
}

function toTitleCase(code: string): string {
  return code
    .toLowerCase()
    .split("_")
    .filter(Boolean)
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(" ");
}

function getPlacementStatus(student: StudentRecord): {
  label: string;
  tone: BadgeTone;
  message?: string;
} | null {
  const value = getStudentValue(student, ["placementStatus"]);

  if (typeof value === "string" && value.trim()) {
    const code = toStatusCode(value);
    return { label: value, tone: placementStatusTones[code] ?? "slate" };
  }

  if (value && typeof value === "object") {
    const info = value as StudentPlacementStatus;
    const code = info.status ? toStatusCode(info.status) : "";
    const label = info.label?.trim() || (code ? toTitleCase(code) : "");
    if (!label) return null;
    return {
      label,
      tone: placementStatusTones[code] ?? "slate",
      message: info.message ?? undefined,
    };
  }

  return null;
}

function getResumeStatus(student: StudentRecord): {
  uploaded: boolean;
  label: string;
  url?: string;
  fileName?: string;
  mimeType?: string;
} | null {
  const value = getStudentValue(student, ["resume"]);
  const legacyUrl = getStudentValue(student, ["resumeUrl"]);

  if (value && typeof value === "object") {
    const info = value as StudentResumeInfo;
    const uploaded = Boolean(info.uploaded ?? info.url);
    return {
      uploaded,
      label: uploaded ? "Uploaded" : info.label?.trim() || "Not uploaded",
      url: info.url ?? undefined,
      fileName: info.fileName ?? undefined,
      mimeType: info.mimeType ?? undefined,
    };
  }

  if (typeof value === "boolean") {
    return {
      uploaded: value,
      label: value ? "Uploaded" : "Not uploaded",
      url: typeof legacyUrl === "string" ? legacyUrl : undefined,
    };
  }

  if (typeof value === "string" && value.trim()) {
    const uploaded = toStatusCode(value) === "UPLOADED";
    return { uploaded, label: value };
  }

  if (typeof legacyUrl === "string" && legacyUrl.trim()) {
    return { uploaded: true, label: "Uploaded", url: legacyUrl };
  }

  return null;
}

function StatusBadge({
  label,
  tone,
  title,
}: {
  label: string;
  tone: BadgeTone;
  title?: string;
}) {
  const styles = badgeToneStyles[tone];
  return (
    <span
      title={title ?? label}
      className={`inline-flex max-w-full items-center gap-1 rounded-md px-1.5 py-0.5 text-[9px] font-semibold leading-4 ring-1 ring-inset sm:px-2 sm:text-[11px] ${styles.badge}`}
    >
      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${styles.dot}`} />
      <span className="truncate">{label}</span>
    </span>
  );
}

function getCgpaStyle(cgpa: string) {
  const value = Number(cgpa);

  if (value >= 8) return "bg-green-50 text-green-600";
  if (value >= 7) return "bg-yellow-50 text-yellow-600";

  return "bg-red-50 text-red-500";
}

function getStudentValue(student: StudentRecord, keys: string[]): unknown {
  const record = student as unknown as Record<string, unknown>;

  for (const key of keys) {
    const value = record[key];
    if (value !== undefined && value !== null && value !== "") {
      return value;
    }
  }

  if (student.user) {
    const user = student.user as Record<string, unknown>;
    for (const key of keys) {
      const value = user[key];
      if (value !== undefined && value !== null && value !== "") {
        return value;
      }
    }
  }

  return undefined;
}

function getDisplayValue(value: unknown): string {
  if (typeof value === "string" || typeof value === "number") {
    return String(value);
  }

  return "—";
}

function getStudentName(student: StudentRecord): string {
  return getDisplayValue(getStudentValue(student, ["name", "fullName", "displayName"]));
}

// GET /api/students sends the login email as `email`; older payloads nest it under `user`.
function getStudentEmail(student: StudentRecord): string | null {
  const email = student.email ?? student.user?.email;
  return typeof email === "string" && email.trim() ? email.trim() : null;
}

function getStudentInitials(name: string): string {
  if (name === "—") return "—";

  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

function getStudentDepartment(student: StudentRecord): string {
  const value = getStudentValue(student, ["department", "departmentName"]);

  if (typeof value === "string" || typeof value === "number") {
    return String(value);
  }

  if (value && typeof value === "object" && "name" in value) {
    return getDisplayValue((value as { name?: unknown }).name);
  }

  return "—";
}

function getStudentBatch(student: StudentRecord): string {
  const batch = getStudentValue(student, ["batch"]);
  const semester = getStudentValue(student, ["semester"]);

  if (batch === undefined && semester === undefined) return "—";
  if (semester === undefined) return getDisplayValue(batch);
  if (batch === undefined) return `Semester ${getDisplayValue(semester)}`;

  return `${getDisplayValue(batch)} · Sem ${getDisplayValue(semester)}`;
}

function getStudentSkills(student: StudentRecord): {
  skills: string[];
  emptyLabel: string;
} {
  const value = getStudentValue(student, ["skills"]);

  // The API sends "No skills added" instead of an empty list.
  if (typeof value === "string" && value.trim())
    return { skills: [], emptyLabel: value };
  if (!Array.isArray(value)) return { skills: [], emptyLabel: "—" };

  const labels = value
    .map((skill) => {
      if (typeof skill === "string") return skill;
      if (skill && typeof skill === "object") {
        const skillRecord = skill as { name?: unknown; skill?: unknown };
        return getDisplayValue(skillRecord.name ?? skillRecord.skill);
      }
      return "—";
    })
    .filter((skill) => skill !== "—");

  return { skills: labels, emptyLabel: "—" };
}

function SkillsCell({
  skills,
  emptyLabel,
}: {
  skills: string[];
  emptyLabel: string;
}) {
  const triggerRef = useRef<HTMLDivElement>(null);
  const [popover, setPopover] = useState<{ top: number; left: number } | null>(
    null,
  );

  // A fixed popover would drift away from its row on scroll, so close it.
  useEffect(() => {
    if (!popover) return;
    const close = () => setPopover(null);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [popover]);

  if (skills.length === 0) {
    return (
      <span className="text-[10px] text-gray-500 sm:text-xs">{emptyLabel}</span>
    );
  }

  const [first, ...rest] = skills;

  // Fixed positioning keeps the popover from being clipped by the
  // horizontally scrolling table container.
  const open = () => {
    if (rest.length === 0 || !triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const width = 240;
    const left = Math.max(
      8,
      Math.min(rect.left, window.innerWidth - width - 8),
    );
    setPopover({ top: rect.bottom + 6, left });
  };
  const close = () => setPopover(null);

  return (
    <div
      ref={triggerRef}
      onMouseEnter={open}
      onMouseLeave={close}
      onFocus={open}
      onBlur={close}
      tabIndex={rest.length > 0 ? 0 : -1}
      className="flex max-w-full items-center gap-1 outline-none sm:gap-1.5"
    >
      <span
        title={first}
        className="max-w-[110px] truncate rounded-md bg-cyan-50 px-1.5 py-0.5 text-[9px] font-medium leading-4 text-cyan-700 ring-1 ring-inset ring-cyan-100 sm:max-w-[130px] sm:px-2 sm:text-[11px]"
      >
        {first}
      </span>

      {rest.length > 0 && (
        <span className="inline-flex h-5 min-w-5 shrink-0 cursor-default items-center justify-center rounded-full bg-gray-100 px-1.5 text-[9px] font-semibold text-gray-600 ring-1 ring-inset ring-gray-200 sm:text-[11px]">
          +{rest.length}
        </span>
      )}

      {popover && (
        <div
          role="tooltip"
          style={{ top: popover.top, left: popover.left }}
          className="fixed z-50 w-[240px] rounded-lg border border-gray-200 bg-white p-2.5 shadow-lg"
        >
          <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wide text-gray-400">
            All skills ({skills.length})
          </p>
          <div className="flex flex-wrap gap-1">
            {skills.map((skill, i) => (
              <span
                key={`${skill}-${i}`}
                className="rounded-md bg-cyan-50 px-1.5 py-0.5 text-[9px] font-medium leading-4 text-cyan-700 ring-1 ring-inset ring-cyan-100 sm:text-[11px]"
              >
                {skill}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function getStudentCount(value: unknown): string {
  if (Array.isArray(value)) return String(value.length);
  return getDisplayValue(value);
}

const STUDENT_PAGE_SIZE = 10;

const getStudentRowId = (student: StudentRecord) =>
  String(student.userUuid ?? student.id ?? student.studentUuid ?? student.studentId ?? "");

// Columns 4 to 11 (Register No. to Resume): one cell for a student who has no profile yet.
const PROFILE_PENDING_COLUMNS = "4 / 12";

export default function StudentTable({ filters }: { filters?: StudentListFilters }) {
  const navigate = useNavigate();

  // Changing a filter or the search starts again from page 1.
  const filtersKey = JSON.stringify(filters ?? {});
  const [pageState, setPageState] = useState({ filtersKey, page: 1 });
  const page = pageState.filtersKey === filtersKey ? pageState.page : 1;
  const setPage = (nextPage: number) => setPageState({ filtersKey, page: nextPage });

  const {
    data,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useGetStudentsPageQuery({ ...filters, page, pageSize: STUDENT_PAGE_SIZE });
  const [exporting, setExporting] = useState(false);

  const students = data?.students ?? [];
  const selection = useRowSelection(students, getStudentRowId);

  // Export: only the ticked students (from any page), as an Excel file.
  const handleExport = async () => {
    setExporting(true);
    try {
      await downloadStudentsExcel(selection.selectedRows);
    } catch (exportError) {
      toast.error(getErrorMessage(exportError, "Couldn't export students. Please try again."));
    } finally {
      setExporting(false);
    }
  };

  const total = data?.pagination.total ?? 0;
  const totalPages = data?.pagination.totalPages ?? 0;

  // When rows go away (a student deactivated, say) and this page no longer exists, show the last one.
  if (totalPages > 0 && page > totalPages) {
    setPageState({ filtersKey, page: totalPages });
  }

  return (
    <div className="w-full min-w-0 max-w-full overflow-hidden rounded-xl border border-gray-200 bg-white">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-200 px-3 py-2.5 sm:gap-3 sm:px-4 sm:py-3">
        <h2 className="text-xs font-semibold text-gray-900 sm:text-sm">
          Student Directory ({total})
          {isFetching && !isLoading && (
            <LoaderCircle size={12} className="ml-1.5 inline animate-spin text-gray-400" />
          )}
        </h2>

        <div className="flex items-center gap-2 sm:gap-3">
          <SelectionSummary selection={selection} />
          <button
            type="button"
            onClick={() => void handleExport()}
            disabled={exporting || selection.count === 0}
            className="inline-flex items-center gap-1.5 rounded-md border border-gray-200 px-2.5 py-1.5 text-[10px] font-medium text-gray-600 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 sm:rounded-lg sm:px-3 sm:py-2 sm:text-xs"
          >
            {exporting && <LoaderCircle size={12} className="animate-spin" />}
            {exporting ? "Exporting..." : "Export"}
          </button>
        </div>
      </div>

      {/* ONLY THIS PART SCROLLS */}
      <div className="w-full min-w-0 overflow-x-auto">
        <div className="min-w-[1390px]">
          {/* Header Row */}
          <div
            className="grid items-center gap-x-3 border-b border-gray-200 bg-gray-50 px-3 py-2 sm:px-4 sm:py-3 [&>*]:min-w-0"
            style={{ gridTemplateColumns: STUDENT_TABLE_COLUMNS }}
          >
            <div>
              <SelectPageCheckbox selection={selection} noun="students" />
            </div>

            <div className="text-[10px] font-semibold text-gray-500 sm:text-xs">
              Student
            </div>

            <div className="text-[10px] font-semibold text-gray-500 sm:text-xs">
              Email
            </div>

            <div className="text-[10px] font-semibold text-gray-500 sm:text-xs">
              Register No.
            </div>

            <div className="text-[10px] font-semibold text-gray-500 sm:text-xs">
              Department
            </div>

            <div className="text-[10px] font-semibold text-gray-500 sm:text-xs">
              Batch
            </div>

            <div className="text-[10px] font-semibold text-gray-500 sm:text-xs">
              CGPA
            </div>

            <div className="text-[10px] font-semibold text-gray-500 sm:text-xs">
              Backlogs
            </div>

            <div className="text-[10px] font-semibold text-gray-500 sm:text-xs">
              Skills
            </div>

            <div className="text-[10px] font-semibold text-gray-500 sm:text-xs">
              Placement Status
            </div>

            <div className="text-[10px] font-semibold text-gray-500 sm:text-xs">
              Resume
            </div>

            <div className="text-[10px] font-semibold text-gray-500 sm:text-xs">
              Actions
            </div>
          </div>

          {/* Students */}
          {isLoading ? (
            <LoadingState size="sm" label="Loading students..." />
          ) : error ? (
            <ErrorState
              size="sm"
              title="Couldn't load students"
              message={getErrorMessage(
                error,
                "Something went wrong while fetching students. Check your connection and try again.",
              )}
              onRetry={() => void refetch()}
              retrying={isFetching}
            />
          ) : students.length === 0 ? (
            <EmptyState
              size="sm"
              icon={UserSearch}
              title="No students found"
              description="Try adjusting the filters or search to find students."
            />
          ) : (
            students.map((student, index) => {
              if (student.profileCompleted === false) {
                return (
                  <ProfilePendingRow
                    key={`pending-${student.userUuid ?? index}`}
                    student={student}
                    selection={selection}
                  />
                );
              }

              const studentName = getStudentName(student);
              const registrationNumber = getDisplayValue(
                getStudentValue(student, [
                  "registrationNumber",
                  "registrationNo",
                  "registerNumber",
                ]),
              );
              const studentId = getDisplayValue(
                student.id ??
                  student.studentUuid ??
                  student.studentId ??
                  student.userUuid ??
                  (registrationNumber !== "—" ? registrationNumber : ""),
              );
              const email = getStudentEmail(student);
              const cgpa = getDisplayValue(getStudentValue(student, ["cgpa"]));
              const backlogs = getStudentCount(
                getStudentValue(student, ["backlogs"]),
              );
              const skills = getStudentSkills(student);
              const placementStatus = getPlacementStatus(student);
              const resume = getResumeStatus(student);

              return (
                <div
                  key={`${studentId}-${index}`}
                  className="grid items-center gap-x-3 border-b border-gray-100 px-3 py-2 last:border-0 hover:bg-gray-50 sm:px-4 sm:py-3 [&>*]:min-w-0"
                  style={{ gridTemplateColumns: STUDENT_TABLE_COLUMNS }}
                >
                  {/* Checkbox */}
                  <div>
                    <SelectRowCheckbox selection={selection} row={student} label={studentName} />
                  </div>

                  {/* Student */}
                  <div>
                    <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-cyan-100 text-[9px] font-semibold text-cyan-700 sm:h-8 sm:w-8 sm:text-[10px]">
                        {getStudentInitials(studentName)}
                      </span>

                      <span
                        title={studentName}
                        className="truncate text-[10px] font-semibold text-gray-800 sm:text-xs"
                      >
                        {studentName}
                      </span>
                    </div>
                  </div>

                  {/* Email */}
                  <div className="text-[10px] sm:text-xs">
                    {email ? (
                      <a
                        href={`mailto:${email}`}
                        title={email}
                        className="block truncate text-gray-600 hover:text-cyan-600 hover:underline"
                      >
                        {email}
                      </a>
                    ) : (
                      <span className="text-gray-600">—</span>
                    )}
                  </div>

                  {/* Register */}
                  <div className="text-[10px] text-gray-600 sm:text-xs">
                    {registrationNumber}
                  </div>

                  {/* Department */}
                  <div className="text-[10px] text-gray-600 sm:text-xs">
                    {getStudentDepartment(student)}
                  </div>

                  {/* Batch */}
                  <div className="text-[10px] text-gray-600 sm:text-xs">
                    {getStudentBatch(student)}
                  </div>

                  {/* CGPA */}
                  <div>
                    {cgpa === "—" ? (
                      <span className="text-[10px] text-gray-600 sm:text-xs">—</span>
                    ) : (
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[9px] font-semibold leading-4 sm:px-2 sm:text-[11px] ${getCgpaStyle(
                          cgpa,
                        )}`}
                      >
                        {cgpa}
                      </span>
                    )}
                  </div>

                  {/* Backlogs */}
                  <div className="text-[10px] text-gray-600 sm:text-xs">
                    {backlogs}
                  </div>

                  {/* Skills */}
                  <div>
                    <SkillsCell
                      skills={skills.skills}
                      emptyLabel={skills.emptyLabel}
                    />
                  </div>

                  {/* Status */}
                  <div>
                    {placementStatus ? (
                      <StatusBadge
                        label={placementStatus.label}
                        tone={placementStatus.tone}
                        title={placementStatus.message}
                      />
                    ) : (
                      <span className="text-[10px] text-gray-600 sm:text-xs">—</span>
                    )}
                  </div>

                  {/* Resume */}
                  <div>
                    {!resume ? (
                      <span className="text-[10px] text-gray-600 sm:text-xs">—</span>
                    ) : resume.uploaded && resume.url ? (
                      <a
                        href={resumeHref(resume)}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(event) => handleResumeLinkClick(event, resume)}
                        className="inline-flex max-w-full transition hover:opacity-80"
                      >
                        <StatusBadge
                          label={resume.label}
                          tone="green"
                          title={
                            resume.fileName
                              ? `Open ${resume.fileName}`
                              : "Open resume"
                          }
                        />
                      </a>
                    ) : (
                      <StatusBadge
                        label={resume.label}
                        tone={resume.uploaded ? "green" : "red"}
                      />
                    )}
                  </div>

                  {/* Actions */}
                  <div>
                    <div className="flex w-fit items-center rounded-md border border-gray-200 bg-white sm:rounded-lg">
                      <button
                        type="button"
                        title="View Student"
                        aria-label={`View ${studentName}`}
                        disabled={!studentId || studentId === "—"}
                        onClick={() => navigate(`/students/${studentId}`)}
                        className="p-1.5 text-cyan-500 transition hover:bg-cyan-50 hover:text-cyan-600 disabled:cursor-not-allowed disabled:opacity-40 sm:p-2"
                      >
                        <Eye size={13} className="sm:h-[15px]" />
                      </button>

                      <div className="h-4 w-px bg-gray-200 sm:h-5" />

                      <button
                        type="button"
                        title="View Applications"
                        aria-label={`View applications for ${studentName}`}
                        disabled={!studentId || studentId === "—"}
                        onClick={() =>
                          navigate(`/students/${studentId}/applications`)
                        }
                        className="p-1.5 text-cyan-500 transition hover:bg-cyan-50 hover:text-cyan-600 disabled:cursor-not-allowed disabled:opacity-40 sm:p-2"
                      >
                        <FileUser size={13} className="sm:h-[15px]" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Footer */}
      {total > 0 && (
        <div className="border-t border-gray-200 px-3 py-3 sm:px-4">
          <Pagination
            centered
            page={page}
            pageSize={STUDENT_PAGE_SIZE}
            total={total}
            totalPages={totalPages}
            noun="student"
            onPageChange={setPage}
          />
        </div>
      )}
    </div>
  );
}

// A student whose account an admin created but who has not filled in their profile yet:
// only the email is known, so the profile columns become one message.
function ProfilePendingRow({
  student,
  selection,
}: {
  student: StudentRecord;
  selection: RowSelection<StudentRecord>;
}) {
  const email = getStudentEmail(student);
  const message =
    student.profileMessage || "Student has not completed their profile yet.";
  const disabledReason = "Available once the student completes their profile";

  return (
    <div
      className="grid items-center gap-x-3 border-b border-gray-100 bg-amber-50/30 px-3 py-2 last:border-0 hover:bg-amber-50/60 sm:px-4 sm:py-3 [&>*]:min-w-0"
      style={{ gridTemplateColumns: STUDENT_TABLE_COLUMNS }}
    >
      {/* Checkbox */}
      <div>
        <SelectRowCheckbox selection={selection} row={student} label={email ?? "student"} />
      </div>

      {/* Student */}
      <div>
        <div className="flex min-w-0 items-center gap-1.5 sm:gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-100 text-[9px] font-semibold text-amber-700 sm:h-8 sm:w-8 sm:text-[10px]">
            {email ? email[0].toUpperCase() : "?"}
          </span>
          <span className="truncate text-[10px] italic text-gray-400 sm:text-xs">
            Name not added
          </span>
        </div>
      </div>

      {/* Email */}
      <div className="text-[10px] sm:text-xs">
        {email ? (
          <a
            href={`mailto:${email}`}
            title={email}
            className="block truncate text-gray-600 hover:text-cyan-600 hover:underline"
          >
            {email}
          </a>
        ) : (
          <span className="text-gray-600">—</span>
        )}
      </div>

      {/* Register No. to Resume */}
      <div
        className="flex min-w-0 items-center gap-2"
        style={{ gridColumn: PROFILE_PENDING_COLUMNS }}
      >
        <StatusBadge label="Profile not completed" tone="amber" title={message} />
        <span className="truncate text-[10px] text-gray-500 sm:text-xs">{message}</span>
      </div>

      {/* Actions */}
      <div>
        <div
          title={disabledReason}
          className="flex w-fit items-center rounded-md border border-gray-200 bg-white opacity-40 sm:rounded-lg"
        >
          <button
            type="button"
            disabled
            aria-label={`View student: ${disabledReason}`}
            className="cursor-not-allowed p-1.5 text-cyan-500 sm:p-2"
          >
            <Eye size={13} className="sm:h-[15px]" />
          </button>
          <div className="h-4 w-px bg-gray-200 sm:h-5" />
          <button
            type="button"
            disabled
            aria-label={`View applications: ${disabledReason}`}
            className="cursor-not-allowed p-1.5 text-cyan-500 sm:p-2"
          >
            <FileUser size={13} className="sm:h-[15px]" />
          </button>
        </div>
      </div>
    </div>
  );
}

const blankIfDash = (value: string) => (value === "—" ? "" : value);

// One row per student, with the same columns as the Student Directory.
async function downloadStudentsExcel(students: StudentRecord[]) {
  const header = [
    "Name",
    "Email",
    "Register No.",
    "Department",
    "Batch",
    "Semester",
    "CGPA",
    "Backlogs",
    "Skills",
    "Placement Status",
    "Resume",
    "Profile",
  ];
  const rows: ExcelRow[] = students.map((student) => {
    const profileCompleted = student.profileCompleted !== false;
    return [
      profileCompleted ? blankIfDash(getStudentName(student)) : "",
      getStudentEmail(student) ?? "",
      blankIfDash(getDisplayValue(getStudentValue(student, ["registrationNumber", "registrationNo", "registerNumber"]))),
      blankIfDash(getStudentDepartment(student)),
      excelNumber(student.batch),
      excelNumber(student.semester),
      excelNumber(getStudentValue(student, ["cgpa"])),
      excelNumber(getStudentCount(getStudentValue(student, ["backlogs"]))),
      getStudentSkills(student).skills.join(", "),
      getPlacementStatus(student)?.label ?? "",
      profileCompleted ? (getResumeStatus(student)?.label ?? "") : "",
      profileCompleted ? "Completed" : "Not completed",
    ];
  });

  await downloadExcel(`lumina-students-${new Date().toISOString().slice(0, 10)}`, [header, ...rows], { sheetName: "Students" });
}
