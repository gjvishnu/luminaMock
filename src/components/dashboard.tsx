import {
  
  BriefcaseBusiness,
   ChartNoAxesCombined,
  CheckCircle2,
   Users,
   ArrowRight,
   Trophy,
 Percent,
  CirclePlus,
  Megaphone,
  Send,
  
 } from "lucide-react";
import { EmptyState, ErrorState, LoadingState } from "./feedback/DataStates";
import { Link, useNavigate } from "react-router-dom";
import { useUserRole } from "../context/useUserRole";
import {
  type AdminDashboard,
  type AdminDashboardCardKey,
  type PlacementTrendMetric,
  useGetAdminDashboardQuery,
} from "../redux/api";
import { LuminaInsights } from "./luminaInsights";
import { StudentDashboard } from "./studentDashboard";

type StatCard = {
  key: AdminDashboardCardKey;
  title: string;
  value: string;
  description: string;
  /** When set, the description links here. */
  link: string | null;
  icon: React.ElementType;
  iconStyle: string;
  /** True while the dashboard is loading; the card shows placeholders. */
  loading?: boolean;
};

// Only the icon and color of each card live here; every text comes from
// GET /api/admin/dashboard (stats.cards).
const CARD_STYLES: Record<AdminDashboardCardKey, { icon: React.ElementType; iconStyle: string }> = {
  TOTAL_STUDENTS: { icon: Users, iconStyle: "bg-cyan-100 text-cyan-600" },
  PLACEMENT_ELIGIBLE: { icon: CheckCircle2, iconStyle: "bg-green-100 text-green-600" },
  STUDENTS_PLACED: { icon: BriefcaseBusiness, iconStyle: "bg-purple-100 text-purple-600" },
  PLACEMENT_PERCENTAGE: { icon: Percent, iconStyle: "bg-orange-100 text-orange-600" },
  AVG_CTC: { icon: ChartNoAxesCombined, iconStyle: "bg-blue-100 text-blue-600" },
  HIGHEST_CTC: { icon: Trophy, iconStyle: "bg-orange-100 text-orange-600" },
  DRIVES_CONDUCTED: { icon: Megaphone, iconStyle: "bg-blue-100 text-blue-600" },
};

const DEFAULT_CARD_STYLE = { icon: ChartNoAxesCombined, iconStyle: "bg-gray-100 text-gray-600" };

// Display order of the stat cards (5 per row on large screens): Drives conducted closes
// the first row; the CTC cards sit together on the second. Unknown keys go last.
const CARD_ORDER: AdminDashboardCardKey[] = [
  "TOTAL_STUDENTS",
  "PLACEMENT_ELIGIBLE",
  "STUDENTS_PLACED",
  "PLACEMENT_PERCENTAGE",
  "DRIVES_CONDUCTED",
  "AVG_CTC",
  "HIGHEST_CTC",
];

function cardRank(key: AdminDashboardCardKey) {
  const index = CARD_ORDER.indexOf(key);
  return index === -1 ? CARD_ORDER.length : index;
}

function buildStatCards(stats: AdminDashboard["stats"] | undefined): StatCard[] {
  if (!stats) {
    return CARD_ORDER.map((key) => ({
      key,
      title: "",
      value: "",
      description: "",
      link: null,
      ...CARD_STYLES[key],
      loading: true,
    }));
  }

  return [...stats.cards]
    .sort((a, b) => cardRank(a.key) - cardRank(b.key))
    .map((card) => ({ ...card, ...(CARD_STYLES[card.key] ?? DEFAULT_CARD_STYLE) }));
}

const announcements = [
  {
    text: "TCS Ninja Hiring registration is open",
    date: "20 May 2025",
  },
  {
    text: "Aptitude training session on 22 May",
    date: "19 May 2025",
  },
  {
    text: "Infosys drive - Shortlisting updated",
    date: "18 May 2025",
  },
];


const chartDimensions = {
  width: 820,
  height: 280,
  left: 42,
  right: 18,
  top: 18,
  bottom: 38,
};

function getChartX(index: number, pointCount: number) {
  const plotWidth = chartDimensions.width - chartDimensions.left - chartDimensions.right;
  if (pointCount <= 1) return chartDimensions.left + plotWidth / 2;
  return chartDimensions.left + index * (plotWidth / (pointCount - 1));
}

// Each line is scaled to its own range, so the chart compares direction, not size.
// Years with no value count as 0, so every line starts at the first year.
function getMetricRange(metric: PlacementTrendMetric) {
  const values = metric.series.map((point) => point.value ?? 0);
  if (values.length === 0) return { min: 0, max: 1 };

  const min = Math.min(...values);
  const max = Math.max(...values);
  // A line that is 0 every year sits on the bottom; any other flat line sits in the middle.
  if (min === max) return min === 0 ? { min: 0, max: 1 } : { min: min - 1, max: max + 1 };

  const padding = (max - min) * 0.1;
  return { min: min - padding, max: max + padding };
}

// Points closer than this (in chart units) in the same year count as overlapping.
const OVERLAP_DISTANCE = 4;
// Gap between overlapping lines after they are spread apart.
const LINE_GAP = 6;

type ChartLinePoint = {
  year: number;
  label: string;
  x: number;
  y: number;
  /** No value for this year; drawn at 0 with a faded dot. */
  missing: boolean;
};

// Works out every line's points. Each line is scaled to its own range, so different
// metrics can land on the same spot (e.g. several lines that are 0 every year); in each
// year such points are spread a few units apart so every line stays visible.
// Years with no value are drawn at 0 (marked `missing`) so every line spans the full range.
function buildChartLines(metrics: PlacementTrendMetric[], pointCount: number) {
  const lines = metrics.map((metric) => {
    const range = getMetricRange(metric);
    const plotted: ChartLinePoint[] = [];
    metric.series.forEach((point, index) => {
      const missing = point.value === null;
      plotted.push({
        year: point.year,
        label: missing ? `${metric.label} ${point.year}: No data` : point.label,
        x: getChartX(index, pointCount),
        y: getChartY(range, point.value ?? 0),
        missing,
      });
    });
    return { metric, points: plotted };
  });

  const years = new Set(lines.flatMap((line) => line.points.map((point) => point.year)));
  for (const year of years) {
    const sameYear = lines
      .map((line) => line.points.find((point) => point.year === year))
      .filter((point): point is ChartLinePoint => point !== undefined)
      .sort((a, b) => a.y - b.y);

    let group: ChartLinePoint[] = [];
    const spread = () => {
      const middle = group.reduce((sum, point) => sum + point.y, 0) / group.length;
      group.forEach((point, index) => {
        point.y = middle + (index - (group.length - 1) / 2) * LINE_GAP;
      });
    };
    for (const point of sameYear) {
      if (group.length > 0 && point.y - group[0].y > OVERLAP_DISTANCE) {
        spread();
        group = [];
      }
      group.push(point);
    }
    if (group.length > 0) spread();
  }

  return lines;
}

function getChartY(range: { min: number; max: number }, value: number) {
  const plotHeight = chartDimensions.height - chartDimensions.top - chartDimensions.bottom;
  const ratio = Math.min(Math.max((value - range.min) / (range.max - range.min), 0), 1);
  return chartDimensions.top + (1 - ratio) * plotHeight;
}

const CHANGE_TONES: Record<PlacementTrendMetric["direction"], string> = {
  up: "text-emerald-600",
  down: "text-rose-600",
  flat: "text-gray-500",
  none: "text-gray-400",
};

function PlacementTrendChart({
  trend,
  isLoading,
  isError,
  isRetrying,
  onRetry,
}: {
  trend: AdminDashboard["placementTrend"] | undefined;
  isLoading: boolean;
  isError: boolean;
  isRetrying: boolean;
  onRetry: () => void;
}) {
  const points = trend?.points ?? [];

  return (
    <section className="min-w-0 w-full overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm lg:col-span-2">
      <div className="border-b  border-gray-100 px-4 py-3 sm:px-5 sm:py-4">
        {trend ? (
          <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-gray-900 sm:text-base">{trend.title}</h2>
              <p className="mt-1 text-[10px] text-gray-500 sm:text-xs">{trend.subtitle}</p>
            </div>
            <span className="w-fit rounded-full bg-cyan-50 px-2.5 py-1 text-[10px] font-semibold text-cyan-700 sm:text-xs">
              {trend.rangeLabel}
            </span>
          </div>
        ) : (
          // Header text comes from the API; show placeholders until it arrives.
          <div className="flex items-start justify-between gap-3" aria-hidden="true">
            <div className="space-y-2">
              <span className="block h-4 w-36 animate-pulse rounded bg-gray-200" />
              <span className="block h-3 w-56 animate-pulse rounded bg-gray-100" />
            </div>
            <span className="block h-6 w-24 animate-pulse rounded-full bg-cyan-50" />
          </div>
        )}
      </div>

      <div className="p-3 sm:p-5 ">
        {isLoading ? (
          <div className="rounded-lg bg-slate-50/70">
            <LoadingState label="Loading placement trend..." />
          </div>
        ) : isError || !trend ? (
          <div className="rounded-lg bg-slate-50/70">
            <ErrorState
              title="Couldn't load the placement trend"
              message="Something went wrong while fetching placement data. Check your connection and try again."
              onRetry={onRetry}
              retrying={isRetrying}
            />
          </div>
        ) : !trend.hasData ? (
          <div className="rounded-lg bg-slate-50/70">
            <EmptyState
              icon={ChartNoAxesCombined}
              title={trend.emptyState.title}
              description={trend.emptyState.description}
            />
          </div>
        ) : (
          <>
            <div className="w-full overflow-hidden rounded-lg bg-slate-50/70 px-1 pt-2 sm:px-3 sm:pt-3">
              <svg
                className="h-auto w-full"
                viewBox={`0 0 ${chartDimensions.width} ${chartDimensions.height}`}
                role="img"
                aria-label={`${trend.title}, ${trend.rangeLabel}: ${trend.metrics.map((metric) => metric.label).join(", ")}`}
              >
                <title>{`${trend.title}, ${trend.rangeLabel}`}</title>
                <desc>All lines are scaled to their own range to compare the direction of each placement metric.</desc>

                {[0, 0.25, 0.5, 0.75, 1].map((position) => {
                  const y = chartDimensions.top + position * (chartDimensions.height - chartDimensions.top - chartDimensions.bottom);

                  return (
                    <line
                      key={position}
                      x1={chartDimensions.left}
                      x2={chartDimensions.width - chartDimensions.right}
                      y1={y}
                      y2={y}
                      stroke="#dbe4ee"
                      strokeDasharray="4 5"
                      strokeWidth="1"
                    />
                  );
                })}

                {points.map((point, index) => (
                  <text
                    key={point.year}
                    x={getChartX(index, points.length)}
                    y={chartDimensions.height - 10}
                    fill="#64748b"
                    fontSize="12"
                    textAnchor="middle"
                  >
                    {point.label}
                  </text>
                ))}

                {buildChartLines(trend.metrics, points.length).map(({ metric, points: plotted }) => {
                  return (
                    <g key={metric.key}>
                      <polyline
                        points={plotted.map((point) => `${point.x},${point.y}`).join(" ")}
                        fill="none"
                        stroke={metric.color}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="3"
                      />
                      {plotted.map((point) => (
                        <circle
                          key={`${metric.key}-${point.year}`}
                          cx={point.x}
                          cy={point.y}
                          r={point.missing ? 3 : 4}
                          fill="white"
                          stroke={metric.color}
                          strokeOpacity={point.missing ? 0.4 : 1}
                          strokeWidth="2.5"
                        >
                          <title>{point.label}</title>
                        </circle>
                      ))}
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
              {trend.metrics.map((metric) => (
                <div key={metric.key} className="rounded-lg border border-gray-100 bg-gray-50/80 p-2.5 sm:p-3">
                  <div className="flex items-center gap-1.5">
                    <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: metric.color }} />
                    <p className="truncate text-[10px] font-medium text-gray-500 sm:text-xs">{metric.label}</p>
                  </div>
                  <p className="mt-1.5 text-sm font-bold text-gray-900 sm:text-base">{metric.latestLabel}</p>
                  <p className={`mt-1 text-[9px] font-medium sm:text-[10px] ${CHANGE_TONES[metric.direction]}`}>
                    {metric.changeLabel}
                  </p>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}



function OfficerDashboard() {
  const { data, isLoading, isError, isFetching, refetch } = useGetAdminDashboardQuery();
  const stats = buildStatCards(data?.stats);

    return(
        <>
  <section className="w-full">
  {isError && !data ? (
    <div className="rounded-lg border border-gray-200 bg-white shadow-sm">
      <ErrorState
        title="Couldn't load the dashboard"
        message="Something went wrong while fetching dashboard numbers. Check your connection and try again."
        onRetry={() => void refetch()}
        retrying={isFetching}
      />
    </div>
  ) : (
  <div className="grid w-full grid-cols-3 gap-2 sm:grid-cols-3 lg:grid-cols-5 lg:gap-3">
    {stats.map((stat) => {
      const Icon = stat.icon;

      return (
        <div
          key={stat.key}
          aria-busy={stat.loading || undefined}
          className="
            min-w-0
            min-h-[68px]
            rounded-lg
            border border-gray-200
            bg-white
            p-2
            shadow-sm
            transition
            hover:shadow-md

            sm:relative
            sm:min-h-[82px]
            sm:p-2.5
            sm:pr-11

            lg:min-h-[88px]
            lg:p-3
            lg:pr-13
          "
        >
          {/* Title + Icon */}
          <div className="flex items-start justify-between gap-1 sm:block">
            <p
              className="
                min-w-0
                break-words
                text-[8px]
                font-semibold
                leading-tight
                text-gray-800

                sm:text-[10px]

                lg:text-[11px]
              "
            >
              {stat.loading ? (
                <span className="block h-2.5 w-20 animate-pulse rounded bg-gray-200" />
              ) : (
                stat.title
              )}
            </p>

            {/* Icon */}
            <div
              className={`
                flex
                h-5
                w-5
                shrink-0
                items-center
                justify-center
                rounded-md

                sm:absolute
                sm:right-2
                sm:top-1/2
                sm:h-7
                sm:w-7
                sm:-translate-y-1/2

                lg:right-3
                lg:h-8
                lg:w-8

                ${stat.iconStyle}
              `}
            >
              <Icon
                className="
                  h-3
                  w-3
                  sm:h-4
                  sm:w-4
                "
                strokeWidth={1.8}
              />
            </div>
          </div>

          {/* Value */}
          <h2
            className="
              mt-1
              text-sm
              font-semibold
              leading-none
              text-gray-950
              truncate

              sm:text-lg

              lg:text-xl
            "
          >
            {stat.loading ? (
              <span className="block h-5 w-16 animate-pulse rounded bg-gray-200" />
            ) : (
              stat.value
            )}
          </h2>

          {/* Description */}
          {stat.loading ? (
            <span className="mt-1.5 block h-2 w-24 animate-pulse rounded bg-gray-100" />
          ) : stat.link ? (
            <Link to={stat.link} className="mt-1 flex items-start gap-0.5 hover:underline">
              <span className="break-words text-[7px] leading-tight text-gray-500 sm:text-[9px] lg:text-[10px]">
                {stat.description}
              </span>
              <ArrowRight
                size={8}
                className="mt-0.5 shrink-0 text-cyan-600 sm:h-2.5 sm:w-2.5"
              />
            </Link>
          ) : (
            <div className="mt-1 flex min-w-0 items-start gap-0.5">
              <span
                title={stat.description}
                className="
                  line-clamp-2
                  wrap-break-word
                  text-[7px]
                  leading-tight
                  text-gray-500

                  sm:text-[9px]

                  lg:text-[10px]
                "
              >
                {stat.description}
              </span>
            </div>
          )}
        </div>
      );
    })}
  </div>
  )}
</section>
    <PlacementBottomSection
      trend={data?.placementTrend}
      isLoading={isLoading}
      isError={isError}
      isRetrying={isFetching}
      onRetry={() => void refetch()}
    />
        </>
    )
}

export const Dashboard = () => {
  const { role } = useUserRole();

  return role === "student" ? <StudentDashboard /> : <OfficerDashboard />;
};


const PlacementBottomSection = ({
  trend,
  isLoading,
  isError,
  isRetrying,
  onRetry,
}: {
  trend: AdminDashboard["placementTrend"] | undefined;
  isLoading: boolean;
  isError: boolean;
  isRetrying: boolean;
  onRetry: () => void;
}) => {
  const navigate = useNavigate();
  return (
    <section className="w-full mt-5">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <LuminaInsights />
        <PlacementTrendChart
          trend={trend}
          isLoading={isLoading}
          isError={isError}
          isRetrying={isRetrying}
          onRetry={onRetry}
        />

        


        {/* ================================================= */}
        {/* RIGHT COLUMN */}
        {/* ================================================= */}

        <div className="flex min-w-0 flex-col gap-5 lg:col-span-3 lg:grid lg:grid-cols-2 lg:gap-5">

          {/* =============================================== */}
          {/* ANNOUNCEMENTS */}
          {/* =============================================== */}

          <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">

            {/* Header */}
            <div className="flex items-center justify-between border-b border-gray-100 px-5 py-4">
              <h2 className="text-sm font-semibold text-gray-900 sm:text-base">
                Announcements
              </h2>

              <button className="flex items-center gap-1 text-xs font-medium text-cyan-500">
                View All
                <ArrowRight size={14} />
              </button>
            </div>

            {/* Announcements */}
            <div>
              {announcements.map((announcement, index) => (
                <div
                  key={announcement.text}
                  className={`
                    flex
                    items-center
                    gap-3
                    px-5
                    py-4

                    ${
                      index !== announcements.length - 1
                        ? "border-b border-gray-50"
                        : ""
                    }
                  `}
                >
                  <Megaphone
                    size={18}
                    className="shrink-0 text-gray-500"
                  />

                  <p className="min-w-0 flex-1 truncate text-xs font-medium text-gray-700">
                    {announcement.text}
                  </p>

                  <span className="shrink-0 text-[10px] text-gray-500 sm:text-[11px]">
                    {announcement.date}
                  </span>
                </div>
              ))}
            </div>
          </div>


          {/* =============================================== */}
          {/* QUICK ACTIONS */}
          {/* =============================================== */}

          <div className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm">

            <h2 className="mb-4 text-sm font-semibold text-gray-900 sm:text-base">
              Quick Actions
            </h2>

            <div className="grid grid-cols-2 gap-3">

              {/* Create Drive */}
              <button
                type="button"
                onClick={() => navigate("/add_drives")}
                className="
                  flex
                  h-16
                  items-center
                  justify-center
                  gap-2
                  rounded-lg
                  border
                  border-gray-200
                  bg-white
                  text-xs
                  font-medium
                  text-gray-700
                  transition
                  hover:border-purple-100
                  hover:bg-purple-50
                "
              >
                <CirclePlus size={20}
                  className="text-purple-600"/>
                

                <span>Create Drives</span>
              </button>

              {/* Send Notification */}
              <button
                type="button"
                onClick={() => navigate("/announcements")}
                className="
                  flex
                  h-16
                  items-center
                  justify-center
                  gap-2
                  rounded-lg
                  border
                  border-gray-200
                  bg-white
                  text-xs
                  font-medium
                  text-gray-700
                  transition
                  hover:border-orange-100
                  hover:bg-orange-50
                "
              >
                <Send
                  size={20}
                  className="text-orange-500"
                />

                <span>Create Announcements</span>
              </button>

            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
