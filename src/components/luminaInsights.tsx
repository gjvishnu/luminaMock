import {
  ArrowRight,
  Building2,
  ChevronDown,
  Gauge,
  ListChecks,
  LoaderCircle,
  Puzzle,
  RefreshCw,
  Sparkles,
  TrendingUp,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import {
  type InsightSectionKey,
  type InsightTone,
  type LuminaInsight,
  type LuminaInsightsResponse,
  useGetLuminaInsightsQuery,
  useLazyGetLuminaInsightsQuery,
} from "../redux/api";
import { AiBrainOffline, AiOfflineBanner, AiOfflineChip } from "./feedback/AiBrainOffline";
import { aiApiErrorMessage, useAiPolling } from "./feedback/useAiPolling";
import { ErrorState } from "./feedback/DataStates";

// Lumina Insights (GET /api/admin/insights): a college-wide analysis in five sections:
// Placement Readiness Score, Skill Gap Analysis, Job Compatibility Analysis, Career Growth
// Recommendations and Next Best Actions. Every finding and number comes from the database;
// the AI model writes the recommendation. Only insights the AI has written (source "ai")
// are shown. While the model is writing, the card checks back every few seconds; when it is
// out of service the card shows the offline fallback instead.

type InsightGroup = LuminaInsightsResponse["groups"][number];

const SECTION_STYLES: Record<InsightSectionKey, { icon: React.ElementType; tile: string; text: string; tab: string; bar: string }> = {
  readiness: { icon: Gauge, tile: "bg-violet-50 text-violet-600", text: "text-violet-600", tab: "border-violet-500 text-violet-700", bar: "bg-violet-500" },
  skillGap: { icon: Puzzle, tile: "bg-amber-50 text-amber-600", text: "text-amber-600", tab: "border-amber-500 text-amber-700", bar: "bg-amber-500" },
  compatibility: { icon: Building2, tile: "bg-cyan-50 text-cyan-600", text: "text-cyan-600", tab: "border-cyan-500 text-cyan-700", bar: "bg-cyan-500" },
  growth: { icon: TrendingUp, tile: "bg-emerald-50 text-emerald-600", text: "text-emerald-600", tab: "border-emerald-500 text-emerald-700", bar: "bg-emerald-500" },
  actions: { icon: ListChecks, tile: "bg-rose-50 text-rose-600", text: "text-rose-600", tab: "border-rose-500 text-rose-700", bar: "bg-rose-500" },
};

const TONE_CHIPS: Record<InsightTone, { label: string; className: string }> = {
  positive: { label: "Good news", className: "bg-emerald-50 text-emerald-700" },
  negative: { label: "Needs fixing", className: "bg-rose-50 text-rose-700" },
  attention: { label: "Worth acting on", className: "bg-amber-50 text-amber-700" },
};

const timeOf = (iso: string) => new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

/** The AI-written insights only, per section, and the first of each section for the card. */
function aiInsightsOf(data: LuminaInsightsResponse) {
  const groups: InsightGroup[] = data.groups.map((group) => ({
    ...group,
    insights: group.insights.filter((insight) => insight.source === "ai"),
  }));
  const count = groups.reduce((total, group) => total + group.insights.length, 0);
  return { groups, count };
}

function AiStatus({ data, compact = false }: { data: LuminaInsightsResponse; compact?: boolean }) {
  const { ai } = data;
  if (ai.status === "generating") {
    return (
      <span className="inline-flex items-center gap-1 text-[10px] font-medium text-violet-600" title={`Writing insights with ${ai.model}`}>
        <LoaderCircle size={11} className="animate-spin" />
        {compact ? "Writing…" : `Lumina is writing insights (${ai.written}/${ai.total})`}
      </span>
    );
  }
  if (ai.status === "offline") return compact ? <AiOfflineChip title={ai.error ?? undefined} /> : null;
  if (ai.status === "failed") {
    return (
      <span className="text-[10px] font-medium text-amber-600" title={ai.error ?? undefined}>
        {compact ? `${ai.written}/${ai.total} written` : `Lumina wrote ${ai.written} of ${ai.total} insights: the other replies didn't pass our checks`}
      </span>
    );
  }
  if (ai.status === "ready") {
    return <span className="text-[10px] font-medium text-slate-400">{compact ? ai.model : `Written by ${ai.model}`}</span>;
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

  // Ask the model to write every insight again (also retries an offline model now).
  const retryAi = async () => {
    await regenerate({ refresh: true });
    await refetch();
  };

  return { ...query, retryAi, regenerating };
}

/** Shown in place of the insights when the AI has written none (offline, writing or failed). */
function NoAiInsights({
  data,
  onRetry,
  retrying,
}: {
  data: LuminaInsightsResponse;
  onRetry: () => void;
  retrying: boolean;
}) {
  const { ai } = data;
  if (ai.status === "none") {
    return (
      <p className="flex flex-1 items-center justify-center py-10 text-center text-xs text-gray-500">
        No insights yet. They appear once students have added their profiles.
      </p>
    );
  }
  if (ai.status === "generating") {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 py-10 text-center text-xs text-gray-500">
        <LoaderCircle size={18} className="animate-spin text-violet-500" />
        <p className="font-semibold text-slate-700">Lumina is writing insights…</p>
        <p className="text-[11px] text-slate-400">{ai.written} of {ai.total} written. This card updates on its own.</p>
      </div>
    );
  }
  const offline = ai.status === "offline";
  return (
    <div className="flex flex-1 flex-col justify-center rounded-lg bg-slate-50/70">
      <ErrorState
        title={offline ? "Lumina AI is out of service" : "Lumina couldn't write insights"}
        message={
          offline
            ? `Insights appear here when the AI is back.${ai.retryAt ? ` Retrying automatically at ${timeOf(ai.retryAt)}.` : ""}`
            : "The AI replies didn't pass our checks. Try again."
        }
        onRetry={onRetry}
        retrying={retrying}
        visual={<AiBrainOffline />}
      />
    </div>
  );
}

/** A section heading's row on the card: its first AI insight, or why there is none. */
function SectionRow({
  group,
  insight,
  pending,
  onOpen,
}: {
  group: InsightGroup;
  insight: LuminaInsight | undefined;
  /** Insights exist for this section, but the AI hasn't written them yet. */
  pending: boolean;
  onOpen: () => void;
}) {
  const style = SECTION_STYLES[group.key];
  const Icon = style.icon;
  const score = insight?.type === "READINESS_SCORE" ? Number(insight.metrics.score) : null;

  return (
    <button
      type="button"
      onClick={onOpen}
      disabled={!insight}
      className="group block w-full rounded-lg border border-gray-100 bg-white p-2.5 text-left transition enabled:hover:border-violet-200 enabled:hover:shadow-sm disabled:cursor-default"
    >
      <div className="flex items-start gap-2.5">
        <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${style.tile}`}>
          <Icon size={15} />
        </span>
        <div className="min-w-0 flex-1">
          <p className={`text-[9px] font-bold uppercase tracking-wide ${style.text}`}>{group.label}</p>
          {insight ? (
            <>
              <h3 className="mt-0.5 text-[11px] font-semibold leading-4 text-gray-900 sm:text-xs sm:leading-5">
                {insight.priority && <span className="mr-1 text-rose-600">#{insight.priority}</span>}
                {insight.title}
              </h3>
              {score !== null && !Number.isNaN(score) && (
                <span className="mt-1.5 block h-1.5 w-full rounded-full bg-gray-100" aria-hidden="true">
                  <span className={`block h-full rounded-full ${style.bar}`} style={{ width: `${Math.min(100, score)}%` }} />
                </span>
              )}
              <p className="mt-1 line-clamp-2 text-[10px] leading-4 text-gray-500 sm:text-[11px]">{insight.recommendation}</p>
            </>
          ) : (
            <p className="mt-0.5 text-[10px] text-gray-400 sm:text-[11px]">
              {pending ? (
                <span className="inline-flex items-center gap-1">
                  <LoaderCircle size={10} className="animate-spin" /> Lumina is writing this…
                </span>
              ) : (
                "Nothing to report right now."
              )}
            </p>
          )}
        </div>
        {insight && <ArrowRight size={13} className="mt-1 shrink-0 text-gray-300 transition group-hover:translate-x-0.5 group-hover:text-violet-500" />}
      </div>
    </button>
  );
}

export function LuminaInsights() {
  const { data, isLoading, isFetching, error, refetch, retryAi, regenerating } = useLuminaInsights();
  const ai = data ? aiInsightsOf(data) : null;
  const offline = data?.ai.status === "offline";
  const [modal, setModal] = useState<{ tab: InsightSectionKey; key?: string } | null>(null);
  const firstSection = ai?.groups.find((group) => group.insights.length > 0)?.key;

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
              <p className="mt-0.5 truncate text-[10px] text-gray-500 sm:text-xs">
                {data && data.summary.students > 0
                  ? `${data.summary.students} students · ${data.summary.openRoles} open roles`
                  : "AI-powered placement intelligence"}
              </p>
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
        ) : error || !data || !ai ? (
          <div className="flex flex-1 flex-col justify-center rounded-lg bg-slate-50/70">
            <ErrorState
              title="Lumina AI is out of service"
              message={aiApiErrorMessage(error)}
              onRetry={() => void refetch()}
              retrying={isFetching}
              visual={<AiBrainOffline />}
            />
          </div>
        ) : ai.count === 0 ? (
          <NoAiInsights data={data} onRetry={() => void retryAi()} retrying={regenerating || isFetching} />
        ) : (
          <div className="space-y-2">
            {offline && (
              <AiOfflineBanner
                message="Showing the insights Lumina wrote before it went offline."
                retryAt={data.ai.retryAt}
                error={data.ai.error}
                onRetry={() => void retryAi()}
                retrying={regenerating || isFetching}
              />
            )}
            {ai.groups.map((group) => {
              const all = data.groups.find((entry) => entry.key === group.key);
              const first = group.insights[0];
              return (
                <SectionRow
                  key={group.key}
                  group={group}
                  insight={first}
                  pending={!first && (all?.insights.length ?? 0) > 0 && data.ai.status === "generating"}
                  onOpen={() => first && setModal({ tab: group.key, key: first.key })}
                />
              );
            })}
          </div>
        )}

        <div className="mt-3 flex items-center justify-between gap-2 border-t border-gray-100 pt-3">
          <button
            type="button"
            disabled={!firstSection}
            onClick={() => firstSection && setModal({ tab: firstSection })}
            className="inline-flex shrink-0 items-center gap-1 text-[10px] font-semibold text-cyan-600 transition hover:text-cyan-800 disabled:cursor-not-allowed disabled:text-gray-300 sm:text-xs"
          >
            View all insights
            <ArrowRight size={13} />
          </button>
          {ai && ai.count > 0 && (
            <span className="text-[10px] text-gray-400">
              {ai.count} AI insight{ai.count === 1 ? "" : "s"}
            </span>
          )}
        </div>
      </div>

      {modal && data && ai && (
        <LuminaInsightsModal
          data={data}
          groups={ai.groups}
          initialTab={modal.tab}
          initialKey={modal.key}
          onClose={() => setModal(null)}
          onRetryAi={retryAi}
          retrying={regenerating}
        />
      )}
    </section>
  );
}

function LuminaInsightsModal({
  data,
  groups,
  initialTab,
  initialKey,
  onClose,
  onRetryAi,
  retrying,
}: {
  data: LuminaInsightsResponse;
  groups: InsightGroup[];
  initialTab: InsightSectionKey;
  initialKey?: string;
  onClose: () => void;
  onRetryAi: () => Promise<void>;
  retrying: boolean;
}) {
  const [tab, setTab] = useState<InsightSectionKey>(initialTab);
  const [expanded, setExpanded] = useState<string | null>(initialKey ?? null);
  const group = groups.find((entry) => entry.key === tab) ?? null;
  const pending = (data.groups.find((entry) => entry.key === tab)?.insights.length ?? 0) > (group?.insights.length ?? 0);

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
                <h2 id="lumina-analysis-title" className="text-base font-bold text-slate-900">Lumina Insights</h2>
                <p className="text-xs text-slate-500">
                  What Lumina's AI found across {data.summary.students} students and {data.summary.openRoles} open roles, and what to do next.
                </p>
              </div>
            </div>
            <button type="button" onClick={onClose} aria-label="Close" className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"><X size={18} /></button>
          </div>
          {offline ? (
            <div className="mt-3">
              <AiOfflineBanner
                message="Showing the insights Lumina wrote before it went offline."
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
                title="Ask the AI model to write the insights again"
              >
                <RefreshCw size={12} className={retrying ? "animate-spin" : ""} /> Refresh insights
              </button>
            </div>
          )}
        </div>

        <div className="flex gap-5 overflow-x-auto border-b border-slate-200 px-5">
          {groups.map((entry) => (
            <button
              key={entry.key}
              type="button"
              onClick={() => { setTab(entry.key); setExpanded(null); }}
              className={`whitespace-nowrap border-b-2 py-3 text-xs font-semibold transition ${tab === entry.key ? SECTION_STYLES[entry.key].tab : "border-transparent text-slate-500 hover:text-slate-800"}`}
            >
              {entry.label} ({entry.insights.length})
            </button>
          ))}
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50/60 p-4 sm:p-5">
          {group && (
            <>
              <p className="text-[11px] text-slate-500">{group.description}</p>
              {group.insights.length === 0 && (
                <p className="rounded-lg border border-dashed border-slate-200 bg-white py-10 text-center text-xs text-slate-500">
                  {pending ? "Lumina is still writing these insights. They appear here on their own." : "Nothing to report here right now."}
                </p>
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
  const style = SECTION_STYLES[insight.section];
  const Icon = style.icon;
  const tone = TONE_CHIPS[insight.tone];
  const students = insight.students ?? [];

  return (
    <article className="rounded-xl border border-slate-200 bg-white">
      <div className="flex items-start gap-3 p-4">
        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${style.tile}`}>
          {insight.priority ? <span className="text-sm font-bold">#{insight.priority}</span> : <Icon size={17} />}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <span className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${tone.className}`}>
                {insight.priority ? `Priority ${insight.priority}` : tone.label}
              </span>
              <h3 className="mt-1 text-sm font-bold text-slate-900">{insight.title}</h3>
            </div>
            {insight.studentCount > 0 && (
              <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                {insight.studentCount} student{insight.studentCount === 1 ? "" : "s"}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs leading-5 text-slate-600">{insight.description}</p>
          {insight.pillars && <PillarBars pillars={insight.pillars} bar={style.bar} />}
          {insight.byDepartment && insight.byDepartment.length > 0 && <DepartmentBreakdown items={insight.byDepartment} total={insight.studentCount} bar={style.bar} />}
          <div className="mt-3 rounded-lg bg-violet-50/60 px-3 py-2">
            <p className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-violet-600">
              <Sparkles size={11} /> Lumina recommends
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

// The readiness score's four pillars, as the college average of each.
function PillarBars({ pillars, bar }: { pillars: NonNullable<LuminaInsight["pillars"]>; bar: string }) {
  return (
    <div className="mt-3 grid gap-x-4 gap-y-1.5 rounded-lg border border-slate-100 bg-slate-50/60 p-3 sm:grid-cols-2">
      {pillars.map((pillar) => (
        <div key={pillar.key} className="flex items-center gap-2 text-[11px] text-slate-600">
          <span className="w-32 shrink-0 truncate" title={pillar.label}>{pillar.label}</span>
          {pillar.value === null ? (
            <span className="flex-1 text-[10px] italic text-slate-400">No data yet</span>
          ) : (
            <>
              <span className="h-1.5 flex-1 rounded-full bg-slate-200">
                <span className={`block h-full rounded-full ${bar}`} style={{ width: `${Math.min(100, pillar.value)}%` }} />
              </span>
              <span className="w-9 shrink-0 text-right font-semibold text-slate-700">{pillar.value}%</span>
            </>
          )}
        </div>
      ))}
    </div>
  );
}

// Where a college-wide issue is concentrated: students per department.
function DepartmentBreakdown({ items, total, bar }: { items: { name: string; count: number }[]; total: number; bar: string }) {
  const max = Math.max(1, ...items.map(({ count }) => count));
  return (
    <div className="mt-3 space-y-1.5 rounded-lg border border-slate-100 bg-slate-50/60 p-3">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">By department</p>
      {items.map((item) => (
        <div key={item.name} className="flex items-center gap-2 text-[11px] text-slate-600">
          <span className="w-28 shrink-0 truncate" title={item.name}>{item.name}</span>
          <span className="h-1.5 flex-1 rounded-full bg-slate-200">
            <span className={`block h-full rounded-full ${bar}`} style={{ width: `${(item.count / max) * 100}%` }} />
          </span>
          <span className="w-16 shrink-0 text-right font-semibold text-slate-700">{item.count} ({total ? Math.round((item.count / total) * 100) : 0}%)</span>
        </div>
      ))}
    </div>
  );
}
