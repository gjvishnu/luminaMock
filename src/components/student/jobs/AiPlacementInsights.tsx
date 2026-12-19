import type { JobListing } from "../shared/types";
import { type JobTip, useGetJobAiInsightsQuery, useLazyGetJobAiInsightsQuery } from "../../../redux/api";
import { AiBrainOffline, AiOfflineBanner, AiOfflineChip } from "../../feedback/AiBrainOffline";
import { ErrorState } from "../../feedback/DataStates";
import { aiApiErrorMessage, useAiPolling } from "../../feedback/useAiPolling";
import { AiGeneratingStatus } from "../../feedback/AiGeneratingStatus";
import { aiStatusWord, useElapsedSeconds } from "../../feedback/aiStatusWords";
import { DetailCard } from "../shared/DetailCard";
import { InsightSignal } from "./InsightSignal";
import { PastDrivesCard } from "./PastDrivesCard";
import { useNavigate } from "react-router-dom";
import {
  AlertTriangle,
  BrainCircuit,
  CheckCircle2,
  ChevronRight,
  Circle,
  FolderGit2,
  Lightbulb,
  ListChecks,
  LoaderCircle,
  PartyPopper,
  RefreshCw,
  Rocket,
  Sparkles,
  Target,
  type LucideIcon,
} from "lucide-react";

/**
 * Lumina's AI Placement Insights (GET /api/jobs/:roleId/insights): the student's strengths,
 * weaknesses, things to improve and tips before applying for this job, written by the local AI model (Qwen) from
 * their profile and the job's data. Shown when the student is not yet a 100% match.
 *
 * Until the model has answered, or while it is out of service, the API returns standard
 * wording worked out from the same data, so the card is never empty.
 */
export function AiPlacementInsights({
  job,
  roleId,
  companyId,
  studentId,
}: {
  job: JobListing;
  roleId: string;
  companyId: string;
  studentId: string;
}) {
  const { data, isLoading, isFetching, isError, error, refetch } = useGetJobAiInsightsQuery(
    { roleId, studentId },
    { refetchOnMountOrArgChange: true },
  );
  const [regenerate, { isFetching: regenerating }] = useLazyGetJobAiInsightsQuery();
  useAiPolling(data?.ai.status, data?.ai.retryAt, isError, refetch);

  const status = data?.ai.status;
  const isWriting = status === "generating";
  // While the model writes (and nothing it wrote is cached yet), show its progress instead of
  // the standard wording; once it answers, or if it cannot, the insights replace it.
  const showThinking = isLoading || (isWriting && data?.source === "rules");

  const refreshAnalysis = async () => {
    await regenerate({ roleId, studentId, refresh: true });
    await refetch();
  };

  const statusChip = !data ? (
    isError ? <AiOfflineChip /> : null
  ) : status === "offline" ? (
    <AiOfflineChip title={data.ai.error ?? undefined} />
  ) : isWriting ? (
    <ThinkingChip />
  ) : data.source === "ai" ? (
    <span className="inline-flex items-center gap-1 text-[10px] font-medium text-violet-600" title={`Written by ${data.ai.model}`}>
      <Sparkles size={12} /> Written by Lumina AI
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-500">
      <BrainCircuit size={13} className="text-cyan-500" /> Based on your profile
    </span>
  );

  return (
    <DetailCard className="relative overflow-hidden border-cyan-100 bg-gradient-to-br from-white via-white to-cyan-50/70 p-0">
      <div className="pointer-events-none absolute -right-12 -top-16 h-40 w-40 rounded-full bg-cyan-100/50 blur-3xl" />
      <div className="relative p-4 sm:p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-cyan-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-cyan-700">
                <Sparkles size={12} />
                Lumina&apos;s AI Placement Insights
              </span>
              {statusChip}
            </div>
            <h2 className="mt-3 text-base font-bold text-slate-900 sm:text-lg">Your preparation plan for {job.company}</h2>
            <p className="mt-1 max-w-2xl text-[11px] leading-5 text-slate-600 sm:text-xs">
              Your current strengths, weaknesses and what to improve for this role, from your profile and this role&apos;s requirements.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void refreshAnalysis()}
            disabled={isLoading || regenerating || isWriting}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 self-start rounded-md border border-cyan-200 bg-white px-3 py-2 text-[10px] font-semibold text-cyan-700 transition hover:border-cyan-400 hover:bg-cyan-50 disabled:cursor-wait disabled:opacity-70"
          >
            <RefreshCw size={13} className={regenerating || isWriting ? "animate-spin" : ""} />
            {regenerating || isWriting ? "Analysing..." : "Refresh analysis"}
          </button>
        </div>

        {showThinking ? (
          <ThinkingView signals={data?.signals}>
            <PastDrivesCard companyId={companyId} companyName={job.company} variant="panel" />
          </ThinkingView>
        ) : isError || !data ? (
          <div className="mt-5 rounded-lg bg-slate-50/70">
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
              <div className="mt-4">
                <AiOfflineBanner
                  message="Your insights below are worked out from your profile and this role, without AI personalisation."
                  retryAt={data.ai.retryAt}
                  error={data.ai.error}
                  onRetry={() => void refreshAnalysis()}
                  retrying={regenerating || isFetching}
                  compact
                />
              </div>
            )}

            <div className="mt-5 grid gap-3 xl:grid-cols-[1.15fr_.85fr]">
              <div className="flex flex-col rounded-lg border border-cyan-100 bg-white p-4 shadow-sm">
                <div className="flex items-start gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-cyan-50 text-cyan-600">
                    <Lightbulb size={18} />
                  </span>
                  <div>
                    <p className="text-[10px] font-bold uppercase tracking-wide text-cyan-600">Personalized recommendation</p>
                    <p className="mt-1.5 text-xs font-semibold leading-5 text-slate-800">{data.summary}</p>
                  </div>
                </div>
                <div className="mt-auto grid grid-cols-3 gap-2 pt-4">
                  <InsightSignal icon={Target} label="Profile fit" value={`${data.signals.matchPercentage}%`} tone="bg-emerald-50 text-emerald-600" />
                  <InsightSignal
                    icon={CheckCircle2}
                    label="Skills matched"
                    value={data.signals.totalSkills === 0 ? "None listed" : `${data.signals.matchedSkills} of ${data.signals.totalSkills}`}
                    tone="bg-violet-50 text-violet-600"
                  />
                  <InsightSignal
                    icon={FolderGit2}
                    label="Relevant projects"
                    value={`${data.signals.relevantProjects} of ${data.signals.projects}`}
                    tone="bg-amber-50 text-amber-600"
                  />
                </div>
              </div>

              <PastDrivesCard companyId={companyId} companyName={job.company} variant="panel" />
            </div>

            <div className="mt-3 grid gap-3 lg:grid-cols-3">
              <InsightList
                title="Strengths"
                icon={CheckCircle2}
                tone={{ border: "border-emerald-100", chip: "bg-emerald-50 text-emerald-600", marker: "text-emerald-500" }}
                items={data.strengths}
                emptyText="Add your skills, projects and CGPA to your profile to see what already works for you."
              />
              <InsightList
                title="Weaknesses"
                icon={AlertTriangle}
                tone={{ border: "border-rose-100", chip: "bg-rose-50 text-rose-600", marker: "text-rose-500" }}
                items={data.weaknesses}
                emptyText="Nothing is holding you back for this role. Keep your profile up to date."
              />
              <InsightList
                title="Things to improve"
                icon={Rocket}
                tone={{ border: "border-amber-100", chip: "bg-amber-50 text-amber-600", marker: "bg-amber-100 text-amber-700" }}
                items={data.improvements}
                emptyText="You're well prepared. Keep practising for the selection rounds."
                numbered
              />
            </div>

            <TipsSection tips={data.tips} source={data.tipsSource} writing={isWriting && data.tipsSource === "rules"} />
          </>
        )}

      </div>
    </DetailCard>
  );
}

// Tips Before Applying, inside the AI section: the same tips and links as the Your Match API,
// reworded for the student by the AI model when `source` is "ai".
// `writing`: the insights are ready but the model is still rewording the tips, so the
// standard tips show, dimmed, until its version arrives.
function TipsSection({ tips, source, writing }: { tips: JobTip[]; source: "ai" | "rules"; writing: boolean }) {
  const navigate = useNavigate();

  return (
    <section className="mt-3 rounded-lg border border-cyan-100 bg-white p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-cyan-50 text-cyan-600">
          <ListChecks size={15} />
        </span>
        <h3 className="text-xs font-bold text-slate-800">Tips before applying</h3>
        {!writing && source === "ai" && tips.length > 0 && (
          <span className="inline-flex items-center gap-1 rounded-full bg-violet-50 px-2 py-0.5 text-[9px] font-semibold text-violet-600">
            <Sparkles size={10} /> Personalised
          </span>
        )}
        <button
          type="button"
          onClick={() => navigate("/profile")}
          className="ml-auto inline-flex items-center gap-1 text-[10px] font-semibold text-cyan-600 transition hover:text-cyan-800"
        >
          Go to My Profile <ChevronRight size={12} />
        </button>
      </div>

      {writing && tips.length > 0 && (
        <div className="mt-3">
          <AiGeneratingStatus variant="compact" title="personalising your tips" expectedSeconds={150} />
        </div>
      )}

      {tips.length === 0 ? (
        <div className="mt-3 flex items-start gap-2.5 rounded-md bg-emerald-50/70 px-3 py-3">
          <PartyPopper size={16} className="mt-0.5 shrink-0 text-emerald-500" />
          <div>
            <p className="text-[11px] font-semibold text-emerald-700">You're all set</p>
            <p className="mt-0.5 text-[11px] leading-4 text-slate-600">Your profile has everything this job asks for. Good luck!</p>
          </div>
        </div>
      ) : (
        <ul className={`mt-3 grid gap-2 transition-opacity sm:grid-cols-2 ${writing ? "opacity-60 motion-safe:animate-pulse" : ""}`}>
          {tips.map((tip) => (
            <li key={tip.key} className="flex items-start gap-2 rounded-md bg-cyan-50/50 px-3 py-2.5 text-[11px] leading-5 text-slate-700">
              <span className="mt-px text-cyan-500" aria-hidden="true">✧</span>
              <span className="min-w-0">
                {tip.text}
                {tip.action && (
                  <button
                    type="button"
                    onClick={() => navigate(tip.action!.to)}
                    className="ml-1 inline-flex items-center font-semibold text-cyan-600 transition hover:text-cyan-800"
                  >
                    {tip.action.label}
                    <ChevronRight size={12} />
                  </button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function InsightList({
  title,
  icon: Icon,
  tone,
  items,
  emptyText,
  numbered = false,
}: {
  title: string;
  icon: LucideIcon;
  tone: { border: string; chip: string; marker: string };
  items: string[];
  emptyText: string;
  numbered?: boolean;
}) {
  return (
    <section className={`rounded-lg border bg-white p-4 ${tone.border}`}>
      <div className="flex items-center gap-2">
        <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${tone.chip}`}>
          <Icon size={15} />
        </span>
        <h3 className="text-xs font-bold text-slate-800">{title}</h3>
        {items.length > 0 && <span className={`ml-auto rounded-full px-2 py-0.5 text-[10px] font-bold ${tone.chip}`}>{items.length}</span>}
      </div>
      {items.length === 0 ? (
        <p className="mt-3 text-[11px] leading-5 text-slate-500">{emptyText}</p>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {items.map((item, index) => (
            <li key={`${index}-${item}`} className="flex items-start gap-2 text-[11px] leading-5 text-slate-700">
              {numbered ? (
                <span className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9px] font-bold ${tone.marker}`}>{index + 1}</span>
              ) : (
                <span className={`mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-current ${tone.marker}`} />
              )}
              <span>{item}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// Shown while the API loads and while the AI model writes. The API only says "generating",
// so the steps move on by time: about what the model is doing, at a typical pace.
const THINKING_STEPS = [
  { label: "Reading your profile", from: 0 },
  { label: "Reading past drive history", from: 4 },
  { label: "Matching your skills to this role", from: 10 },
  { label: "Thinking", from: 18 },
  { label: "Generating your insights", from: 40 },
];

// The header chip while the model writes: "Lumina is booping…", changing with the status word.
function ThinkingChip() {
  const seconds = useElapsedSeconds();
  return (
    <span className="inline-flex items-center gap-1 text-[10px] font-medium text-violet-600">
      <LoaderCircle size={12} className="motion-safe:animate-spin" /> Lumina is {aiStatusWord(seconds).toLowerCase()}…
    </span>
  );
}

function ThinkingView({
  signals,
  children,
}: {
  signals?: { matchPercentage: number; matchedSkills: number; totalSkills: number; relevantProjects: number; projects: number };
  children: React.ReactNode;
}) {
  const seconds = useElapsedSeconds();
  const current = THINKING_STEPS.reduce((index, step, stepIndex) => (seconds >= step.from ? stepIndex : index), 0);

  return (
    <div className="mt-5 space-y-3">
      <div className="grid gap-3 xl:grid-cols-[1.15fr_.85fr]">
        <div className="flex flex-col rounded-lg border border-violet-100 bg-white p-4 shadow-sm">
          <AiGeneratingStatus
            title="Lumina is preparing your insights"
            detail={THINKING_STEPS[current].label}
            expectedSeconds={120}
            seconds={seconds}
          />

          <ol className="mt-4 space-y-2">
            {THINKING_STEPS.map((step, index) => {
              const done = index < current;
              const active = index === current;
              return (
                <li key={step.label} className="flex items-center gap-2 text-[11px]">
                  {done ? (
                    <CheckCircle2 size={14} className="shrink-0 text-emerald-500" />
                  ) : active ? (
                    <LoaderCircle size={14} className="shrink-0 text-violet-500 motion-safe:animate-spin" />
                  ) : (
                    <Circle size={14} className="shrink-0 text-slate-300" />
                  )}
                  <span className={done ? "text-slate-500" : active ? "font-semibold text-slate-800" : "text-slate-400"}>{step.label}</span>
                </li>
              );
            })}
          </ol>

          <p className="mt-4 text-[10px] leading-4 text-slate-400">
            {signals
              ? `Looking at your ${signals.matchPercentage}% match, ${signals.matchedSkills} of ${signals.totalSkills} skills and ${signals.projects} project${signals.projects === 1 ? "" : "s"}. `
              : ""}
            You can keep reading the job meanwhile.
          </p>
        </div>

        {children}
      </div>

      <div className="grid gap-3 lg:grid-cols-3" aria-hidden="true">
        {[
          { title: "Strengths", icon: CheckCircle2, chip: "bg-emerald-50 text-emerald-600" },
          { title: "Weaknesses", icon: AlertTriangle, chip: "bg-rose-50 text-rose-600" },
          { title: "Things to improve", icon: Rocket, chip: "bg-amber-50 text-amber-600" },
        ].map(({ title, icon: Icon, chip }) => (
          <section key={title} className="rounded-lg border border-slate-100 bg-white p-4">
            <div className="flex items-center gap-2">
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${chip}`}>
                <Icon size={15} />
              </span>
              <h3 className="text-xs font-bold text-slate-800">{title}</h3>
              <span className="ml-auto text-[10px] font-medium text-slate-400">Writing…</span>
            </div>
            <div className="mt-3 space-y-2.5">
              {["w-full", "w-11/12", "w-4/5"].map((width) => (
                <div key={width} className={`h-2.5 rounded-full bg-slate-100 motion-safe:animate-pulse ${width}`} />
              ))}
            </div>
          </section>
        ))}
      </div>

      <section className="rounded-lg border border-slate-100 bg-white p-4" aria-hidden="true">
        <div className="flex items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-cyan-50 text-cyan-600">
            <ListChecks size={15} />
          </span>
          <h3 className="text-xs font-bold text-slate-800">Tips before applying</h3>
          <span className="ml-auto text-[10px] font-medium text-slate-400">Writing…</span>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {[0, 1, 2, 3].map((index) => (
            <div key={index} className="h-9 rounded-md bg-slate-100 motion-safe:animate-pulse" />
          ))}
        </div>
      </section>
    </div>
  );
}
