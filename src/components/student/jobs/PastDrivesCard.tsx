import {
  type CompanyReviewInsightsResponse,
  useGetCompanyReviewInsightsQuery,
  useLazyGetCompanyReviewInsightsQuery,
} from "../../../redux/api";
import { useAiPolling } from "../../feedback/useAiPolling";
import { AiGeneratingStatus } from "../../feedback/AiGeneratingStatus";
import { useElapsedSeconds } from "../../feedback/aiStatusWords";
import { DetailCard } from "../shared/DetailCard";
import {
  Compass,
  History,
  LoaderCircle,
  MessagesSquare,
  RefreshCw,
  Rocket,
  Sparkles,
  Target,
  Trophy,
  ZapOff,
  type LucideIcon,
} from "lucide-react";

/**
 * "What past drives tell us" (GET /api/companies/:companyId/reviews/insights): Lumina AI's
 * briefing for candidates, written from what students who applied to this company said in
 * their reviews: an overview, what to expect, where candidates struggled, what worked, and how
 * to prepare. The reviews themselves are shown in "Reviews from Students".
 * - `panel`: the right-hand box inside Lumina's AI Placement Insights.
 * - `card`: a full-width card of its own, for a 100% match where the insights are not shown.
 */
export function PastDrivesCard({
  companyId,
  companyName,
  variant,
}: {
  companyId: string;
  companyName: string;
  variant: "panel" | "card";
}) {
  const { data, isLoading, isError, refetch, isFetching } = useGetCompanyReviewInsightsQuery({ companyId }, { refetchOnMountOrArgChange: true });
  const [regenerate, { isFetching: regenerating }] = useLazyGetCompanyReviewInsightsQuery();
  useAiPolling(data?.ai.status, data?.ai.retryAt, isError, refetch);

  const isCard = variant === "card";
  const reviews = data?.summary.reviews ?? 0;
  const status = data?.ai.status;
  // Nothing from the model yet: show Lumina reading the reviews rather than the standard text.
  const reading = isLoading || (status === "generating" && data?.source === "rules");
  const canRefresh = Boolean(data && reviews > 0 && status !== "none" && !reading);

  const refresh = async () => {
    await regenerate({ companyId, refresh: true });
    await refetch();
  };

  const content = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span
            className={`flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500 to-violet-500 text-white shadow-sm ${isCard ? "h-10 w-10" : "h-8 w-8"}`}
          >
            <MessagesSquare size={isCard ? 18 : 15} />
          </span>
          <div className="min-w-0">
            <p className={`font-bold text-slate-900 ${isCard ? "text-sm sm:text-base" : "text-xs"}`}>What past drives tell us</p>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-slate-500">
              {reviews > 0 ? `From ${reviews} student review${reviews === 1 ? "" : "s"} of ${companyName}` : `Lumina's briefing on ${companyName}`}
              {data && reviews > 0 && <SourceMark data={data} />}
            </p>
          </div>
        </div>
        {canRefresh && (
          <button
            type="button"
            onClick={() => void refresh()}
            disabled={regenerating}
            title="Ask Lumina to read the reviews again"
            aria-label="Refresh briefing"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-500 transition hover:border-cyan-300 hover:text-cyan-600 disabled:cursor-wait disabled:opacity-60"
          >
            <RefreshCw size={13} className={regenerating ? "motion-safe:animate-spin" : ""} />
          </button>
        )}
      </div>

      {reading ? (
        <ReadingState reviews={reviews} isCard={isCard} />
      ) : isError || !data ? (
        <div className="mt-4 flex flex-1 flex-col items-center justify-center rounded-xl bg-slate-50/70 px-4 py-6 text-center">
          <p className="text-xs font-semibold text-slate-700">Couldn&apos;t load what past drives tell us</p>
          <button
            type="button"
            onClick={() => void refetch()}
            disabled={isFetching}
            className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-600 hover:text-cyan-800 disabled:opacity-60"
          >
            <RefreshCw size={12} className={isFetching ? "motion-safe:animate-spin" : ""} /> Try again
          </button>
        </div>
      ) : !data.briefing ? (
        <div className="mt-4 flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/60 px-4 py-6 text-center">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-white text-slate-400 shadow-sm">
            <History size={18} />
          </span>
          <p className="mt-3 text-xs font-semibold text-slate-700">No past drive feedback yet</p>
          <p className="mt-1 max-w-xs text-[10px] leading-4 text-slate-500">
            Lumina will brief you here once students who applied to {companyName} review it from their Applications page.
          </p>
        </div>
      ) : (
        <Briefing briefing={data.briefing} isCard={isCard} />
      )}
    </>
  );

  return isCard ? (
    <DetailCard className="relative flex flex-col overflow-hidden bg-gradient-to-br from-white via-white to-violet-50/60">
      <div className="pointer-events-none absolute -right-16 -top-16 h-44 w-44 rounded-full bg-violet-100/50 blur-3xl" />
      <div className="relative flex flex-1 flex-col">{content}</div>
    </DetailCard>
  ) : (
    <div className="flex flex-col rounded-lg border border-slate-200 bg-white p-4">{content}</div>
  );
}

function SourceMark({ data }: { data: CompanyReviewInsightsResponse }) {
  if (data.ai.status === "generating") {
    return (
      <span className="inline-flex items-center gap-1 font-medium text-violet-600">
        <LoaderCircle size={10} className="motion-safe:animate-spin" /> Updating…
      </span>
    );
  }
  if (data.source === "ai") {
    return (
      <span className="inline-flex items-center gap-1 font-medium text-violet-600">
        <Sparkles size={10} /> Written by Lumina AI
      </span>
    );
  }
  if (data.ai.status === "offline") {
    return (
      <span className="inline-flex items-center gap-1 font-medium text-slate-500" title={data.ai.error ?? undefined}>
        <ZapOff size={10} /> Lumina AI is offline: standard summary
      </span>
    );
  }
  return <span className="font-medium text-slate-500">Standard summary</span>;
}

// What Lumina is doing, by time (the API only says "generating").
const READING_STEPS = [
  { label: "Reading what past candidates said", from: 0 },
  { label: "Finding where they struggled", from: 12 },
  { label: "Spotting what worked for them", from: 30 },
  { label: "Writing your briefing", from: 50 },
];

function ReadingState({ reviews, isCard }: { reviews: number; isCard: boolean }) {
  const seconds = useElapsedSeconds();
  const step = READING_STEPS.reduce((index, item, itemIndex) => (seconds >= item.from ? itemIndex : index), 0);

  return (
    <div className="mt-4 flex flex-1 flex-col gap-3">
      <AiGeneratingStatus
        title={`Lumina is reading ${reviews > 0 ? `${reviews} review${reviews === 1 ? "" : "s"}` : "the reviews"}`}
        detail={READING_STEPS[step].label}
        expectedSeconds={90}
        seconds={seconds}
      />
      <div className={`grid gap-3 ${isCard ? "md:grid-cols-2" : ""}`} aria-hidden="true">
        {[0, 1, 2, 3].slice(0, isCard ? 4 : 2).map((index) => (
          <div key={index} className="space-y-2 rounded-xl border border-slate-100 bg-white p-4">
            <div className="h-3 w-1/3 rounded-full bg-slate-100 motion-safe:animate-pulse" />
            <div className="h-2.5 w-full rounded-full bg-slate-100 motion-safe:animate-pulse" />
            <div className="h-2.5 w-4/5 rounded-full bg-slate-100 motion-safe:animate-pulse" />
          </div>
        ))}
      </div>
    </div>
  );
}

const SECTIONS = [
  { key: "expect", title: "What to expect", icon: Compass, chip: "bg-cyan-50 text-cyan-600", bullet: "bg-cyan-400", numbered: false },
  { key: "challenges", title: "Where candidates struggled", icon: Target, chip: "bg-rose-50 text-rose-600", bullet: "bg-rose-400", numbered: false },
  { key: "whatWorked", title: "What worked for others", icon: Trophy, chip: "bg-emerald-50 text-emerald-600", bullet: "bg-emerald-400", numbered: false },
  { key: "prepTips", title: "How to prepare", icon: Rocket, chip: "bg-violet-50 text-violet-600", bullet: "bg-violet-100 text-violet-700", numbered: true },
] as const;

function Briefing({ briefing, isCard }: { briefing: NonNullable<CompanyReviewInsightsResponse["briefing"]>; isCard: boolean }) {
  const sections = SECTIONS.filter(({ key }) => briefing[key].length > 0);

  return (
    <div className="mt-4 flex flex-1 flex-col gap-3">
      <div className="relative rounded-xl bg-gradient-to-br from-cyan-50 via-white to-violet-50 p-4 ring-1 ring-cyan-100">
        <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-violet-600">
          <Sparkles size={12} /> Lumina&apos;s take
        </p>
        <p className={`mt-1.5 font-medium text-slate-800 ${isCard ? "text-[13px] leading-6" : "text-xs leading-5"}`}>{briefing.overview}</p>
      </div>

      {sections.length > 0 && (
        <div className={`grid gap-3 ${isCard ? "md:grid-cols-2" : ""}`}>
          {sections.map(({ key, ...section }) => (
            <BriefingSection key={key} {...section} items={briefing[key]} />
          ))}
        </div>
      )}
    </div>
  );
}

function BriefingSection({
  title,
  icon: Icon,
  chip,
  bullet,
  numbered,
  items,
}: {
  title: string;
  icon: LucideIcon;
  chip: string;
  bullet: string;
  numbered: boolean;
  items: string[];
}) {
  return (
    <section className="rounded-xl border border-slate-100 bg-white p-4 shadow-xs">
      <div className="flex items-center gap-2">
        <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${chip}`}>
          <Icon size={14} />
        </span>
        <h3 className="text-xs font-bold text-slate-800">{title}</h3>
      </div>
      <ul className="mt-3 space-y-2">
        {items.map((item, index) => (
          <li key={`${index}-${item}`} className="flex items-start gap-2 text-xs leading-5 text-slate-700">
            {numbered ? (
              <span className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[9px] font-bold ${bullet}`}>{index + 1}</span>
            ) : (
              <span className={`mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full ${bullet}`} />
            )}
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
