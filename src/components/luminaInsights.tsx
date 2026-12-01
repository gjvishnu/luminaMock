import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  LoaderCircle,
  RefreshCw,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import {
  type InsightTone,
  type LuminaInsight,
  type LuminaInsightsResponse,
  useGetLuminaInsightsQuery,
  useLazyGetLuminaInsightsQuery,
} from "../redux/api";
import { AiBrainOffline, AiOfflineBanner, AiOfflineChip } from "./feedback/AiBrainOffline";
import { aiApiErrorMessage, useAiPolling } from "./feedback/useAiPolling";
import { ErrorState } from "./feedback/DataStates";

// Lumina Insights: facts from the database, recommendations from the local AI model
// (GET /api/admin/insights). While the model is still writing, the card checks back
// every few seconds.


type ModalTab = InsightTone | "departments";

const STANDING_STYLES: Record<string, string> = {
  strong: "bg-emerald-50 text-emerald-700",
  steady: "bg-slate-100 text-slate-600",
  weak: "bg-amber-50 text-amber-700",
  "no-data": "bg-slate-50 text-slate-400",
};

const TONE_STYLES: Record<InsightTone, { icon: React.ElementType; tone: string; accent: string; tab: string; chip: string }> = {
  positive: { icon: CheckCircle2, tone: "bg-emerald-50 text-emerald-600", accent: "border-emerald-100", tab: "border-emerald-500 text-emerald-700", chip: "bg-emerald-50 text-emerald-700" },
  negative: { icon: AlertTriangle, tone: "bg-amber-50 text-amber-600", accent: "border-amber-100", tab: "border-amber-500 text-amber-700", chip: "bg-amber-50 text-amber-700" },
  attention: { icon: Users, tone: "bg-rose-50 text-rose-600", accent: "border-rose-100", tab: "border-rose-500 text-rose-700", chip: "bg-rose-50 text-rose-700" },
};

function AiStatus({ data, compact = false }: { data: LuminaInsightsResponse; compact?: boolean }) {
  const { ai } = data;
  if (ai.status === "generating") {
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-medium text-violet-600" title={`Writing recommendations with ${ai.model}`}>
        <LoaderCircle size={11} className="animate-spin" />
        {compact ? "Writing…" : `Lumina is writing recommendations (${ai.written}/${ai.total})`}
      </span>
    );
  }
  if (ai.status === "offline") return compact ? <AiOfflineChip title={ai.error ?? undefined} /> : null;
  if (ai.status === "failed") {
    const standard = ai.total - ai.written;
    return (
      <span className="text-[10px] font-medium text-amber-600" title={ai.error ?? undefined}>
        {compact ? `${standard} standard` : `${standard} of ${ai.total} recommendations are standard: the AI reply didn't pass our checks`}
      </span>
    );
  }
  if (ai.status === "ready") {
    return <span className="text-[10px] font-medium text-slate-400">{compact ? ai.model : `Recommendations by ${ai.model} · facts from your database`}</span>;
  }
  return null;
}

function useLuminaInsights() {
  const query = useGetLuminaInsightsQuery();
  const status = query.data?.ai.status;
  const retryAt = query.data?.ai.retryAt;
  const { refetch, isError } = query;
  const [regenerate, { isFetching: regenerating }] = useLazyGetLuminaInsightsQuery();

  useAiPolling(status, retryAt, isError, refetch);

  // Ask the model to write every recommendation again (also retries an offline model now).
  const retryAi = async () => {
    await regenerate({ refresh: true });
    await refetch();
  };

  return { ...query, retryAi, regenerating };
}

export function LuminaInsights() {
  const { data, isLoading, isFetching, error, refetch, retryAi, regenerating } = useLuminaInsights();
  const offline = data?.ai.status === "offline";
  const [modal, setModal] = useState<{ tab: ModalTab; key?: string } | null>(null);

  return (
    <section className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm lg:col-span-1">
      <div className="border-b border-violet-100 bg-gradient-to-r from-violet-50 via-white to-cyan-50 px-4 py-3 sm:px-5 sm:py-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-violet-100 text-violet-600">
              <Sparkles size={19} />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-gray-900 sm:text-base">Lumina Insights</h2>
              <p className="mt-0.5 truncate text-[10px] text-gray-500 sm:text-xs">AI-powered placement intelligence</p>
            </div>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1">
            <span className="rounded-full bg-violet-100 px-2 py-1 text-[9px] font-bold uppercase tracking-wide text-violet-700 sm:text-[10px]">AI</span>
            {data ? <AiStatus data={data} compact /> : error && !isLoading ? <AiOfflineChip /> : null}
          </div>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-3 sm:p-4">
        {isLoading ? (
          <div className="flex flex-1 items-center justify-center gap-2 py-10 text-xs text-gray-500">
            <LoaderCircle size={15} className="animate-spin" /> Analysing placement data…
          </div>
        ) : error || !data ? (
          <div className="flex flex-1 flex-col justify-center rounded-lg bg-slate-50/70">
            <ErrorState
              title="Lumina AI is out of service"
              message={aiApiErrorMessage(error)}
              onRetry={() => void refetch()}
              retrying={isFetching}
              visual={<AiBrainOffline />}
            />
          </div>
        ) : data.highlights.length === 0 ? (
          <p className="flex flex-1 items-center justify-center py-10 text-center text-xs text-gray-500">
            No insights yet. They appear once students have added their profiles.
          </p>
        ) : (
          <div className="space-y-2.5">
            {offline && (
              <AiOfflineBanner
                message="Insights are from your data, with standard recommendations."
                retryAt={data.ai.retryAt}
                error={data.ai.error}
                onRetry={() => void retryAi()}
                retrying={regenerating || isFetching}
              />
            )}
            {data.highlights.map((insight) => {
              const style = TONE_STYLES[insight.tone];
              const Icon = style.icon;
              return (
                <button
                  key={insight.key}
                  type="button"
                  onClick={() => setModal({ tab: insight.tone, key: insight.key })}
                  className={`block w-full rounded-lg border bg-white p-3 text-left transition hover:shadow-sm ${style.accent}`}
                >
                  <div className="flex items-start gap-2.5">
                    <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${style.tone}`}>
                      <Icon size={16} />
                    </div>
                    <div className="min-w-0">
                      <ScopeChip insight={insight} small />
                      <h3 className="mt-0.5 text-[11px] font-semibold leading-4 text-gray-900 sm:text-xs sm:leading-5">{insight.title}</h3>
                      <p className="mt-1 text-[10px] leading-4 text-gray-500 sm:text-[11px] sm:leading-5">{insight.description}</p>
                    </div>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-gray-100 pt-2">
                    <span className="inline-flex items-center gap-1 text-[9px] font-medium text-gray-400 sm:text-[10px]">
                      {insight.source === "ai" && <Sparkles size={10} className="text-violet-500" />}
                      {insight.source === "ai" ? "Lumina's recommendation" : "Standard recommendation"}
                    </span>
                    <span className="shrink-0 text-[9px] font-semibold text-cyan-600 sm:text-[10px]">{insight.actionLabel}</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        <div className="mt-3 flex items-center justify-between gap-2 border-t border-gray-100 pt-3">
          <button
            type="button"
            disabled={!data || data.highlights.length === 0}
            onClick={() => setModal({ tab: "departments" })}
            className="inline-flex shrink-0 items-center gap-1 text-[10px] font-semibold text-cyan-600 transition hover:text-cyan-800 disabled:cursor-not-allowed disabled:text-gray-300 sm:text-xs"
          >
            View analysis
            <ArrowRight size={13} />
          </button>
          {data && data.ai.status !== "none" && (
            <span className="text-[10px] text-gray-400">
              {data.summary.positive + data.summary.negative + data.summary.attention} insights
            </span>
          )}
        </div>
      </div>

      {modal && data && (
        <LuminaInsightsModal data={data} initialTab={modal.tab} initialKey={modal.key} onClose={() => setModal(null)} onRetryAi={retryAi} retrying={regenerating} />
      )}
    </section>
  );
}

function LuminaInsightsModal({
  data,
  initialTab,
  initialKey,
  onClose,
  onRetryAi,
  retrying,
}: {
  data: LuminaInsightsResponse;
  initialTab: ModalTab;
  initialKey?: string;
  onClose: () => void;
  onRetryAi: () => Promise<void>;
  retrying: boolean;
}) {
  const [tab, setTab] = useState<ModalTab>(initialTab);
  const [expanded, setExpanded] = useState<string | null>(initialKey ?? null);
  const group = tab === "departments" ? null : data.groups.find((entry) => entry.tone === tab) ?? null;

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const offline = data.ai.status === "offline";
  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-950/40 p-3 sm:p-6" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="lumina-analysis-title">
        <div className="border-b border-violet-100 bg-gradient-to-r from-violet-50 via-white to-cyan-50 px-5 py-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-violet-100 text-violet-600"><Sparkles size={20} /></div>
              <div>
                <h2 id="lumina-analysis-title" className="text-base font-bold text-slate-900">Lumina Insights · Full analysis</h2>
                <p className="text-xs text-slate-500">
                  {data.summary.students} student{data.summary.students === 1 ? "" : "s"} across {data.summary.departments} department{data.summary.departments === 1 ? "" : "s"} · college readiness {data.summary.collegeReadiness ?? "—"}% · {data.summary.collegePlacementRate}% placed
                  {data.summary.notEligible > 0 && ` · ${data.summary.notEligible} marked not placement eligible (not analysed)`}
                </p>
              </div>
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><X size={18} /></button>
          </div>
          {offline ? (
            <div className="mt-3">
              <AiOfflineBanner
                message="The analysis below is from your data, with standard recommendations."
                retryAt={data.ai.retryAt}
                error={data.ai.error}
                onRetry={() => void onRetryAi()}
                retrying={retrying}
                compact
              />
            </div>
          ) : (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <AiStatus data={data} />
              <button
                type="button"
                onClick={() => void onRetryAi()}
                disabled={retrying || data.ai.status === "generating"}
                className="inline-flex items-center gap-1.5 rounded-md border border-violet-200 bg-white px-2.5 py-1 text-[10px] font-semibold text-violet-700 transition hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-50"
                title="Ask the AI model to write the recommendations again"
              >
                <RefreshCw size={12} className={retrying ? "animate-spin" : ""} /> Refresh recommendations
              </button>
            </div>
          )}
        </div>

        <div className="flex gap-5 overflow-x-auto border-b border-slate-200 px-5">
          <button
            type="button"
            onClick={() => { setTab("departments"); setExpanded(null); }}
            className={`whitespace-nowrap border-b-2 py-3 text-xs font-semibold transition ${tab === "departments" ? "border-cyan-500 text-cyan-700" : "border-transparent text-slate-500 hover:text-slate-800"}`}
          >
            Departments ({data.departments.length})
          </button>
          {data.groups.map((entry) => (
            <button
              key={entry.tone}
              type="button"
              onClick={() => { setTab(entry.tone); setExpanded(null); }}
              className={`whitespace-nowrap border-b-2 py-3 text-xs font-semibold transition ${tab === entry.tone ? TONE_STYLES[entry.tone].tab : "border-transparent text-slate-500 hover:text-slate-800"}`}
            >
              {entry.label} ({entry.insights.length})
            </button>
          ))}
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50/60 p-4 sm:p-5">
          {!group ? (
            <DepartmentOverview data={data} onOpenTone={(nextTone) => setTab(nextTone)} />
          ) : (
            <>
              <p className="text-[11px] text-slate-500">{group.description}</p>
              {group.insights.length === 0 && (
                <p className="rounded-lg border border-dashed border-slate-200 bg-white py-10 text-center text-xs text-slate-500">Nothing to report here right now.</p>
              )}
              {group.insights.map((insight) => (
                <InsightDetail
                  key={insight.key}
                  insight={insight}
                  expanded={expanded === insight.key}
                  onToggle={() => setExpanded(expanded === insight.key ? null : insight.key)}
                />
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

function InsightDetail({ insight, expanded, onToggle }: { insight: LuminaInsight; expanded: boolean; onToggle: () => void }) {
  const style = TONE_STYLES[insight.tone];
  const Icon = style.icon;
  const students = insight.students ?? [];

  return (
    <article className={`rounded-xl border bg-white ${style.accent}`}>
      <div className="flex items-start gap-3 p-4">
        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${style.tone}`}><Icon size={17} /></div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <ScopeChip insight={insight} />
              <h3 className="mt-1 text-sm font-bold text-slate-900">{insight.title}</h3>
            </div>
            <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${style.chip}`}>
              {insight.studentCount} student{insight.studentCount === 1 ? "" : "s"}
            </span>
          </div>
          <p className="mt-1 text-xs leading-5 text-slate-600">{insight.description}</p>
          {insight.byDepartment && insight.byDepartment.length > 0 && <DepartmentBreakdown items={insight.byDepartment} total={insight.studentCount} />}
          <div className="mt-3 rounded-lg bg-violet-50/60 px-3 py-2">
            <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-violet-600">
              <Sparkles size={11} /> Lumina recommends {insight.source === "rules" && <span className="font-medium normal-case tracking-normal text-slate-400">(standard)</span>}
            </p>
            <p className="mt-0.5 text-xs text-slate-700">{insight.recommendation}</p>
          </div>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-md bg-cyan-50 px-2 py-1 text-[10px] font-semibold text-cyan-700">{insight.actionLabel}</span>
            {students.length > 0 && (
              <button type="button" onClick={onToggle} className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-600 hover:text-cyan-800" aria-expanded={expanded}>
                {expanded ? "Hide students" : `View ${insight.studentCount} student${insight.studentCount === 1 ? "" : "s"}`}
                <ChevronDown size={13} className={`transition ${expanded ? "rotate-180" : ""}`} />
              </button>
            )}
          </div>
        </div>
      </div>

      {expanded && students.length > 0 && (
        <div className="border-t border-slate-100">
          <div className="max-h-72 overflow-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-[11px]">
              <thead className="sticky top-0 bg-slate-50 text-slate-600">
                <tr>
                  {["Student", "Register No.", "Department", "Batch", "CGPA", "Backlogs", "Readiness", "Why"].map((heading) => (
                    <th key={heading} className="px-3 py-2 font-semibold">{heading}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.map((student) => (
                  <tr key={student.id}>
                    <td className="px-3 py-2">
                      <p className="font-semibold text-slate-800">{student.name || "Name not set"}</p>
                      <p className="text-[10px] text-slate-400">{student.email}</p>
                    </td>
                    <td className="px-3 py-2 text-slate-600">{student.registrationNumber}</td>
                    <td className="px-3 py-2 text-slate-600">{student.department.name}</td>
                    <td className="px-3 py-2 text-slate-600">{student.batch ?? "—"}</td>
                    <td className="px-3 py-2 text-slate-600">{student.cgpa ?? "—"}</td>
                    <td className="px-3 py-2 text-slate-600">{student.backlogs ?? "—"}</td>
                    <td className="px-3 py-2 font-semibold text-slate-700">{student.readiness}%</td>
                    <td className="px-3 py-2 text-slate-500">{student.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {insight.studentCount > students.length && (
            <p className="border-t border-slate-100 px-3 py-2 text-[10px] text-slate-400">Showing the first {students.length} of {insight.studentCount} students.</p>
          )}
        </div>
      )}
    </article>
  );
}

function ScopeChip({ insight, small = false }: { insight: LuminaInsight; small?: boolean }) {
  const college = insight.scope.type === "college";
  return (
    <span className={`inline-flex items-center gap-1 rounded-full font-semibold ${small ? "px-1.5 py-0 text-[9px]" : "px-2 py-0.5 text-[10px]"} ${college ? "bg-violet-50 text-violet-700" : "bg-cyan-50 text-cyan-700"}`}>
      {college ? "Whole college" : insight.scope.department?.name}
    </span>
  );
}

// Where a college-wide issue is concentrated: students per department.
function DepartmentBreakdown({ items, total }: { items: { name: string; count: number }[]; total: number }) {
  const max = Math.max(1, ...items.map(({ count }) => count));
  return (
    <div className="mt-3 space-y-1.5 rounded-lg border border-slate-100 bg-slate-50/60 p-3">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">By department</p>
      {items.map((item) => (
        <div key={item.name} className="flex items-center gap-2 text-[11px] text-slate-600">
          <span className="w-28 shrink-0 truncate" title={item.name}>{item.name}</span>
          <span className="h-1.5 flex-1 rounded-full bg-slate-200">
            <span className="block h-full rounded-full bg-rose-400" style={{ width: `${(item.count / max) * 100}%` }} />
          </span>
          <span className="w-16 shrink-0 text-right font-semibold text-slate-700">{item.count} ({total ? Math.round((item.count / total) * 100) : 0}%)</span>
        </div>
      ))}
    </div>
  );
}

// Every department against the college average.
function DepartmentOverview({ data, onOpenTone }: { data: LuminaInsightsResponse; onOpenTone: (tone: InsightTone) => void }) {
  const allInsights = data.groups.flatMap((group) => group.insights);
  const findingsFor = (departmentId: string | null, tone: InsightTone) =>
    allInsights.filter((insight) => insight.tone === tone && insight.scope.type === "department" && insight.scope.department?.id === departmentId).length;
  const college = data.college;
  const cell = (value: number | null, collegeValue: number | null, higherIsBetter = true) => {
    if (value === null) return <span className="text-slate-300">—</span>;
    const diff = collegeValue === null ? 0 : value - collegeValue;
    const better = higherIsBetter ? diff >= 10 : diff <= -10;
    const worse = higherIsBetter ? diff <= -10 : diff >= 10;
    return <span className={`font-semibold ${better ? "text-emerald-600" : worse ? "text-rose-600" : "text-slate-700"}`}>{value}%</span>;
  };

  return (
    <div className="space-y-2">
      <p className="text-[11px] text-slate-500">
        Every department compared with the college. Green and red mark values at least 10 points better or worse than the college.
      </p>
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full min-w-[860px] border-collapse text-left text-[11px]">
          <thead className="bg-slate-50 text-slate-600">
            <tr>
              {["Department", "Students", "Readiness", "Applied", "Placed", "Resume", "Academic gaps", "At risk", "Standing", "Findings"].map((heading) => (
                <th key={heading} className="px-3 py-2.5 font-semibold">{heading}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.departments.map((row) => {
              const empty = row.students === 0;
              return (
                <tr key={row.department.id ?? "none"} className={empty ? "text-slate-400" : ""}>
                  <td className="px-3 py-2.5 font-semibold text-slate-800">{row.department.name}</td>
                  <td className="px-3 py-2.5">
                    {row.students}
                    {row.notEligible > 0 && <span className="ml-1 text-[10px] text-slate-400">(+{row.notEligible} not eligible)</span>}
                  </td>
                  <td className="px-3 py-2.5">{empty ? "—" : cell(row.avgReadiness, college.avgReadiness)}</td>
                  <td className="px-3 py-2.5">{empty ? "—" : cell(row.applicationRate, college.applicationRate)}</td>
                  <td className="px-3 py-2.5">{empty ? "—" : cell(row.placementRate, college.placementRate)}</td>
                  <td className="px-3 py-2.5">{empty ? "—" : cell(row.resumeRate, college.resumeRate)}</td>
                  <td className="px-3 py-2.5">{empty ? "—" : cell(row.academicGapRate, college.academicGapRate, false)}</td>
                  <td className="px-3 py-2.5">{empty ? "—" : row.atRisk}</td>
                  <td className="px-3 py-2.5">
                    <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${STANDING_STYLES[row.status]}`}>{row.statusLabel}</span>
                  </td>
                  <td className="px-3 py-2.5">
                    <div className="flex gap-1">
                      {(["positive", "negative", "attention"] as InsightTone[]).map((tone) => {
                        const count = findingsFor(row.department.id, tone);
                        if (count === 0) return null;
                        return (
                          <button key={tone} type="button" onClick={() => onOpenTone(tone)} className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${TONE_STYLES[tone].chip}`} title={`Open ${tone === "positive" ? "Strengths" : tone === "negative" ? "Concerns" : "Needs Attention"}`}>
                            {count}
                          </button>
                        );
                      })}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
          <tfoot className="bg-slate-50 font-semibold text-slate-800">
            <tr>
              <td className="px-3 py-2.5">Whole college</td>
              <td className="px-3 py-2.5">{college.students}</td>
              <td className="px-3 py-2.5">{college.avgReadiness ?? "—"}{college.avgReadiness !== null && "%"}</td>
              <td className="px-3 py-2.5">{college.applicationRate}%</td>
              <td className="px-3 py-2.5">{college.placementRate}%</td>
              <td className="px-3 py-2.5">{college.resumeRate}%</td>
              <td className="px-3 py-2.5">{college.academicGapRate}%</td>
              <td className="px-3 py-2.5">{college.atRisk}</td>
              <td className="px-3 py-2.5" colSpan={2} />
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}
