import { useCallback, useId, useRef, useState } from "react";
import {
  AlertTriangle,
  BrainCircuit,
  BriefcaseBusiness,
  ChevronRight,
  ListChecks,
  LoaderCircle,
  type LucideIcon,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  TrendingUp,
} from "lucide-react";
import {
  type InsightPoint,
  type InsightSentence,
  type MissingSkill,
  type StudentAiInsightsResponse,
  useGetStudentAiInsightsQuery,
  useLazyGetStudentAiInsightsQuery,
} from "../../../redux/api";
import { AiBrainOffline, AiOfflineBanner, AiOfflineChip } from "../../feedback/AiBrainOffline";
import { ErrorState } from "../../feedback/DataStates";
import { aiApiErrorMessage, useAiPolling } from "../../feedback/useAiPolling";
import { MissingSkillsDialog } from "./MissingSkillsDialog";

// "Lumina's AI Insights" on the student dashboard (GET /api/students/dashboard/insights).
// Every fact comes from the database. The AI model rewrites the points as personal advice;
// until it answers, or while it is out of service, the same points have standard wording.

type SectionName = keyof StudentAiInsightsResponse["sections"];

const cardClass =
  "rounded-2xl border shadow-sm relative min-w-0 overflow-hidden border-cyan-200 bg-gradient-to-br from-white via-white to-cyan-50/80 p-4 shadow-md shadow-cyan-100/70 ring-1 ring-cyan-100 sm:p-5 xl:h-full";

const SENTENCE_CARDS = [
  { key: "eligibility", label: "Eligibility", box: "border-cyan-100 bg-cyan-50/60", title: "text-cyan-700", bold: "text-cyan-700" },
  { key: "skillImprovement", label: "Skill Improvement", box: "border-emerald-100 bg-emerald-50/60", title: "text-emerald-700", bold: "text-emerald-700" },
  { key: "missingSkills", label: "Missing Skills", box: "border-rose-100 bg-rose-50/60", title: "text-rose-600", bold: "text-rose-600" },
] as const;

type Section = { key: SectionName; label: string; icon: LucideIcon; box: string; hover: string; title: string; iconColor: string; dot: string; empty: string };

// First how the profile looks today, then what to do about it.
const SECTIONS: Section[] = [
  {
    key: "strengths", label: "Strengths", icon: ThumbsUp,
    box: "border-emerald-200/70 bg-emerald-50", hover: "hover:bg-emerald-100/60", title: "text-emerald-950", iconColor: "text-emerald-600", dot: "bg-emerald-500",
    empty: "Add your CGPA, skills and projects, and Lumina will point out what works in your favour.",
  },
  {
    key: "negatives", label: "Negatives", icon: ThumbsDown,
    box: "border-rose-200/70 bg-rose-50", hover: "hover:bg-rose-100/60", title: "text-rose-950", iconColor: "text-rose-600", dot: "bg-rose-500",
    empty: "Nothing is holding your profile back right now.",
  },
  {
    key: "risks", label: "Risks", icon: AlertTriangle,
    box: "border-orange-200/70 bg-orange-50", hover: "hover:bg-orange-100/60", title: "text-orange-950", iconColor: "text-orange-600", dot: "bg-orange-500",
    empty: "No risks to watch right now.",
  },
  {
    key: "todo", label: "Things to do", icon: ListChecks,
    box: "border-teal-200/70 bg-teal-50", hover: "hover:bg-teal-100/60", title: "text-teal-950", iconColor: "text-teal-600", dot: "bg-teal-500",
    empty: "You're up to date. Check back when new drives open.",
  },
  {
    key: "improvements", label: "Things to improve", icon: TrendingUp,
    box: "border-blue-200/70 bg-blue-50", hover: "hover:bg-blue-100/60", title: "text-blue-950", iconColor: "text-blue-600", dot: "bg-blue-500",
    empty: "Your profile covers what the active jobs ask for.",
  },
  {
    key: "expectations", label: "What they expect", icon: BriefcaseBusiness,
    box: "border-violet-200/70 bg-violet-50", hover: "hover:bg-violet-100/60", title: "text-violet-950", iconColor: "text-violet-600", dot: "bg-violet-500",
    empty: "This fills in when a drive opens for your department and batch.",
  },
];

function Sentence({ sentence, bold }: { sentence: InsightSentence; bold: string }) {
  return (
    <p className="mt-1 text-xs leading-[1.125rem] text-slate-700">
      {sentence.message}
      {sentence.highlight && <span className={`font-bold ${bold}`}>{sentence.highlight}</span>}
    </p>
  );
}

/** "Show missed skills": opens the list of every missing skill and the jobs that ask for it. */
function MissingSkillsButton({ skills }: { skills: MissingSkill[] }) {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => {
    setOpen(false);
    buttonRef.current?.focus();
  }, []);
  if (skills.length === 0) return null;

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-white px-2 py-1 text-[11px] font-semibold text-rose-700 shadow-xs transition hover:border-rose-300 hover:bg-rose-50"
      >
        Show missed skills ({skills.length}) <ChevronRight size={13} />
      </button>
      {open && <MissingSkillsDialog skills={skills} onClose={close} />}
    </>
  );
}

/** One list as a coloured row: its title and first point, and every point once opened. */
function SectionRow({ section, points, writing, defaultOpen }: { section: Section; points: InsightPoint[]; writing: boolean; defaultOpen: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const listId = useId();
  const Icon = section.icon;
  const pulse = (point: InsightPoint) => (writing && point.source === "rules" ? "motion-safe:animate-pulse" : "");
  const rowClass = "flex w-full items-center gap-3 px-4 py-2.5 text-left text-[13px] leading-5";

  if (points.length === 0) {
    return (
      <div className={`rounded-xl border ${section.box} ${rowClass}`}>
        <Icon size={18} className={`shrink-0 ${section.iconColor}`} />
        <p className="min-w-0 flex-1 text-slate-600">
          <span className={`font-bold ${section.title}`}>{section.label}:</span> {section.empty}
        </p>
      </div>
    );
  }

  return (
    <div className={`overflow-hidden rounded-xl border ${section.box}`}>
      <h3>
        <button type="button" aria-expanded={open} aria-controls={listId} onClick={() => setOpen(!open)} className={`${rowClass} transition ${section.hover}`}>
          <Icon size={18} className={`shrink-0 ${section.iconColor}`} />
          <span className="line-clamp-2 min-w-0 flex-1 break-words text-slate-700 sm:line-clamp-1">
            <span className={`font-bold ${section.title}`}>{section.label}{!open && ":"}</span>
            {!open && <span className={pulse(points[0])}> {points[0].text}</span>}
          </span>
          <ChevronRight size={17} className={`shrink-0 transition-transform ${section.iconColor} ${open ? "rotate-90" : ""}`} />
        </button>
      </h3>
      <ul id={listId} hidden={!open} className="space-y-1.5 pb-3 pl-[2.875rem] pr-4">
        {points.map((point) => (
          <li key={point.key} className="flex items-start gap-2 text-[13px] leading-5 text-slate-700">
            <span className={`mt-2 h-1 w-1 shrink-0 rounded-full ${section.dot}`} />
            <span className={`min-w-0 flex-1 break-words ${pulse(point)}`}>{point.text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Header({ right }: { right: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div>
        <div className="flex items-center gap-1.5 text-cyan-600">
          <Sparkles size={15} />
          <span className="text-[15px] font-bold uppercase tracking-wide">Lumina&apos;s AI Insights</span>
        </div>
        <p className="mt-1 text-[11px] leading-4 text-slate-500">Based on your profile and the jobs open on campus today.</p>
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
    <div className="mt-3 space-y-2" role="status" aria-label="Preparing your insights">
      <div className="grid gap-2 md:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className={`${block} h-16`} />)}</div>
      {SECTIONS.map(({ key }) => <div key={key} className={`${block} h-10`} />)}
    </div>
  );
}

export function LuminaAiInsightsCard({ studentId }: { studentId: string }) {
  const { data: response, isLoading, isFetching, isError, error, refetch } = useGetStudentAiInsightsQuery({ studentId }, { refetchOnMountOrArgChange: true });
  const [regenerate, { isFetching: regenerating }] = useLazyGetStudentAiInsightsQuery();
  useAiPolling(response?.ai.status, response?.ai.retryAt, isError, refetch);

  // A backend older than this screen answers without `sections`.
  const outdated = response !== undefined && !response.sections;
  const data = outdated ? undefined : response;

  const retryAi = async () => {
    await regenerate({ studentId, refresh: true });
    await refetch();
  };

  const status = data?.ai.status;
  const hasAiWording = data !== undefined && SECTIONS.some(({ key }) => data.sections[key].some(({ source }) => source === "ai"));
  const headerStatus =
    status === "offline" ? (
      <AiOfflineChip />
    ) : status === "generating" ? (
      <span className="inline-flex items-center gap-1 text-[10px] font-medium text-violet-600">
        <LoaderCircle size={11} className="animate-spin" /> Personalising…
      </span>
    ) : hasAiWording ? (
      <span className="inline-flex items-center gap-1 text-[10px] font-medium text-violet-600">
        <Sparkles size={11} /> Worded by Lumina AI
      </span>
    ) : null;

  return (
    <section className={cardClass}>
      <div className="pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full bg-cyan-100/60 blur-2xl" />
      <div className="relative">
        <Header right={headerStatus} />

        {isLoading ? (
          <LoadingSkeleton />
        ) : !data ? (
          <div className="mt-3 rounded-lg bg-slate-50/70">
            <ErrorState
              title="Your insights aren't available right now"
              message={outdated ? aiApiErrorMessage({ status: 404 }) : aiApiErrorMessage(error)}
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
                  title="Lumina AI is taking a break"
                  message="These suggestions are still worked out from your profile and today's open jobs. Only the AI wording is missing."
                  retryAt={data.ai.retryAt}
                  onRetry={() => void retryAi()}
                  retrying={regenerating || isFetching}
                  compact
                />
              </div>
            )}

            <div className="mt-3 grid gap-2 md:grid-cols-3">
              {SENTENCE_CARDS.map((card) => (
                <div key={card.key} className={`min-w-0 rounded-lg border px-3 py-2.5 ${card.box}`}>
                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                    <p className={`text-[11px] font-bold uppercase tracking-wide ${card.title}`}>{card.label}</p>
                    {card.key === "missingSkills" && <MissingSkillsButton skills={data.missingSkills.skills} />}
                  </div>
                  <Sentence sentence={data[card.key]} bold={card.bold} />
                </div>
              ))}
            </div>

            <div className="mt-3 space-y-2">
              {SECTIONS.map((section, index) => (
                <SectionRow key={section.key} defaultOpen={index === 0} section={section} points={data.sections[section.key]} writing={status === "generating"} />
              ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
