import { AlertTriangle, ArrowRight, BrainCircuit, CheckCircle2, LoaderCircle, Sparkles, Target, TrendingUp } from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  type InsightSentence,
  type StudentAiInsightsResponse,
  useGetStudentAiInsightsQuery,
  useLazyGetStudentAiInsightsQuery,
} from "../../../redux/api";
import { AiBrainOffline, AiOfflineBanner, AiOfflineChip } from "../../feedback/AiBrainOffline";
import { ErrorState } from "../../feedback/DataStates";
import { aiApiErrorMessage, useAiPolling } from "../../feedback/useAiPolling";

// "Lumina's AI Insights" on the student dashboard (GET /api/students/dashboard/insights).
// The facts come from the database; the next-step detail and the offer tip are written by
// the AI model, with standard advice shown until it answers or while it is out of service.

type NextBestAction = StudentAiInsightsResponse["nextBestAction"];

const cardClass =
  "rounded-2xl border shadow-sm relative min-w-0 overflow-hidden border-cyan-200 bg-gradient-to-br from-white via-white to-cyan-50/80 p-4 shadow-md shadow-cyan-100/70 ring-1 ring-cyan-100 sm:p-5 xl:h-full";

const SENTENCE_CARDS = [
  { key: "eligibility", label: "Eligibility", box: "border-cyan-100 bg-cyan-50/60", title: "text-cyan-700", bold: "text-cyan-700" },
  { key: "skillImprovement", label: "Skill Improvement", box: "border-emerald-100 bg-emerald-50/60", title: "text-emerald-700", bold: "text-emerald-700" },
  { key: "missingSkills", label: "Missing Skills", box: "border-rose-100 bg-rose-50/60", title: "text-rose-600", bold: "text-rose-600" },
] as const;

function actionLink(target: NextBestAction["target"]) {
  if (target.type === "job") return { to: `/jobs/${target.jobId}`, label: "View job" };
  if (target.type === "jobs") return { to: "/jobs", label: "Browse jobs" };
  return { to: "/profile/edit", label: "Update profile" };
}

function Sentence({ sentence, bold }: { sentence: InsightSentence; bold: string }) {
  return (
    <p className="mt-1.5 text-[10px] leading-4 text-slate-700">
      {sentence.message}
      {sentence.highlight && <span className={`font-bold ${bold}`}>{sentence.highlight}</span>}
    </p>
  );
}

function AiSourceMark({ source, className = "" }: { source: "ai" | "rules"; className?: string }) {
  if (source !== "ai") return null;
  return <Sparkles size={10} className={`shrink-0 text-violet-500 ${className}`} aria-label="Written by Lumina AI" />;
}

function Header({ right }: { right: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <div className="flex items-center gap-1.5 text-cyan-600">
          <Sparkles size={15} />
          <span className="text-[15px] font-bold uppercase tracking-wide">Lumina&apos;s AI Insights</span>
        </div>
        <p className="mt-1 text-[10px] leading-4 text-slate-500">Small improvements that can help you convert more applications into offers.</p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <span className="inline-flex items-center gap-1 rounded-full bg-cyan-100 px-2 py-1 text-[9px] font-bold text-cyan-700">
          <BrainCircuit size={11} /> Personalised
        </span>
        {right}
      </div>
    </div>
  );
}

function LoadingSkeleton() {
  const block = "animate-pulse rounded-lg bg-slate-100";
  return (
    <div className="mt-3 space-y-3" role="status" aria-label="Preparing your insights">
      <div className="grid gap-2 md:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className={`${block} h-[68px]`} />)}</div>
      <div className="grid grid-cols-3 gap-2">{[0, 1, 2].map((i) => <div key={i} className={`${block} h-[58px]`} />)}</div>
      <div className={`${block} h-24`} />
      <div className={`${block} h-10`} />
    </div>
  );
}

export function LuminaAiInsightsCard({ studentId }: { studentId: string }) {
  const navigate = useNavigate();
  const { data, isLoading, isFetching, isError, error, refetch } = useGetStudentAiInsightsQuery({ studentId }, { refetchOnMountOrArgChange: true });
  const [regenerate, { isFetching: regenerating }] = useLazyGetStudentAiInsightsQuery();
  useAiPolling(data?.ai.status, data?.ai.retryAt, isError, refetch);

  const retryAi = async () => {
    await regenerate({ studentId, refresh: true });
    await refetch();
  };

  const status = data?.ai.status;
  const headerStatus = !data ? (
    isError ? <AiOfflineChip /> : null
  ) : status === "offline" ? (
    <AiOfflineChip title={data.ai.error ?? undefined} />
  ) : status === "generating" ? (
    <span className="inline-flex items-center gap-1 text-[9px] font-medium text-violet-600">
      <LoaderCircle size={10} className="animate-spin" /> Personalising…
    </span>
  ) : null;

  return (
    <section className={cardClass}>
      <div className="pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full bg-cyan-100/60 blur-2xl" />
      <div className="relative">
        <Header right={headerStatus} />

        {isLoading ? (
          <LoadingSkeleton />
        ) : isError || !data ? (
          <div className="mt-3 rounded-lg bg-slate-50/70">
            <ErrorState
              title="Lumina AI is out of service"
              message={aiApiErrorMessage(error)}
              onRetry={() => void refetch()}
              retrying={isFetching}
              visual={<AiBrainOffline />}
            />
          </div>
        ) : (
          <>
            {status === "offline" && (
              <div className="mt-3">
                <AiOfflineBanner
                  message="Your insights below are from your profile and open jobs, with standard advice."
                  retryAt={data.ai.retryAt}
                  error={data.ai.error}
                  onRetry={() => void retryAi()}
                  retrying={regenerating || isFetching}
                  compact
                />
              </div>
            )}

            <div className="mt-3 grid gap-2 md:grid-cols-3">
              {SENTENCE_CARDS.map((card) => (
                <div key={card.key} className={`rounded-lg border p-3 ${card.box}`}>
                  <p className={`text-[10px] font-bold uppercase tracking-wide ${card.title}`}>{card.label}</p>
                  <Sentence sentence={data[card.key]} bold={card.bold} />
                </div>
              ))}
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2">
              <div className="rounded-lg bg-cyan-50/80 p-2.5 text-center">
                <p className="text-sm font-bold text-cyan-700">{data.stats.placementReadiness}/100</p>
                <p className="mt-1 text-[9px] font-medium leading-3 text-slate-500">Placement readiness</p>
              </div>
              <div className="rounded-lg bg-violet-50/80 p-2.5 text-center" title={`${data.stats.coreSkillsReady} of the ${data.stats.inDemandSkills} skills that jobs open to you ask for`}>
                <p className="text-sm font-bold text-violet-700">{data.stats.coreSkillsReady}</p>
                <p className="mt-1 text-[9px] font-medium leading-3 text-slate-500">Core skills ready</p>
              </div>
              <div className="rounded-lg bg-amber-50/80 p-2.5 text-center" title={data.stats.dailyPrepReason}>
                <p className="text-sm font-bold text-amber-700">{data.stats.dailyPrepMinutes} min</p>
                <p className="mt-1 text-[9px] font-medium leading-3 text-slate-500">Daily prep target</p>
              </div>
            </div>

            <div className="mt-3 rounded-lg border border-slate-100 bg-white p-3">
              <div className="flex items-start gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-violet-50 text-violet-600"><Target size={14} /></span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-violet-600">
                    Next Best Action <AiSourceMark source={data.nextBestAction.source} />
                  </p>
                  <p className="mt-1 text-xs font-bold leading-5 text-slate-800">
                    {data.nextBestAction.action} <span className="text-violet-600">→</span> {data.nextBestAction.outcome}
                  </p>
                  <p className={`mt-1 text-[10px] leading-4 text-slate-500 ${status === "generating" && data.nextBestAction.source === "rules" ? "animate-pulse" : ""}`}>
                    {data.nextBestAction.detail}
                  </p>
                </div>
                {(() => {
                  const link = actionLink(data.nextBestAction.target);
                  return (
                    <button
                      type="button"
                      onClick={() => navigate(link.to)}
                      className="inline-flex shrink-0 items-center gap-1 self-center rounded-md bg-violet-50 px-2 py-1 text-[10px] font-semibold text-violet-700 transition hover:bg-violet-100"
                    >
                      {link.label} <ArrowRight size={11} />
                    </button>
                  );
                })()}
              </div>
              <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3 text-[10px] font-semibold text-slate-700">
                {data.cgpa.tone === "positive" ? (
                  <CheckCircle2 size={14} className="shrink-0 text-emerald-500" />
                ) : (
                  <AlertTriangle size={14} className="shrink-0 text-amber-500" />
                )}
                {data.cgpa.message}
              </div>
            </div>

            <div className="mt-3 space-y-1.5 text-[10px] leading-4 text-slate-700">
              <p><span className="font-bold text-emerald-700">What&apos;s helping:</span> {data.helping}</p>
              <p><span className="font-bold text-rose-600">What&apos;s holding you back:</span> {data.holdingBack}</p>
            </div>

            <div className="mt-3 flex items-start gap-2 rounded-lg border border-cyan-100 bg-cyan-50/60 px-3 py-2.5 text-[10px] leading-4 text-cyan-800">
              <TrendingUp size={14} className="mt-0.5 shrink-0 text-cyan-600" />
              <span className={status === "generating" && data.offerTip.source === "rules" ? "animate-pulse" : ""}>
                <span className="font-bold">Offer tip:</span> <AiSourceMark source={data.offerTip.source} className="mr-0.5 inline align-[-1px]" />
                {data.offerTip.text}
              </span>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
