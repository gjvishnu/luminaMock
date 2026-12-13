import { AlertTriangle, CheckCircle2, ChevronRight, Info, LoaderCircle, RefreshCw } from "lucide-react";
import { useNavigate } from "react-router-dom";
import type { JobMatchCheck, JobMatchResponse } from "../../../redux/api";
import { DetailCard } from "../shared/DetailCard";

// "Your Match" on the Job Details screen: the match score and why, from
// GET /api/jobs/:roleId/match (the student's real profile against this job's criteria).

const LABEL_TONES: Record<JobMatchResponse["match"]["label"], { ring: string; track: string; text: string }> = {
  Excellent: { ring: "#16b979", track: "#e2f6ef", text: "text-emerald-600" },
  Great: { ring: "#16b979", track: "#e2f6ef", text: "text-emerald-600" },
  Good: { ring: "#06b6d4", track: "#e0f7fb", text: "text-cyan-600" },
  Fair: { ring: "#f59e0b", track: "#fdf1dc", text: "text-amber-600" },
};

const CHECK_ICONS: Record<JobMatchCheck["status"], { icon: React.ElementType; tone: string }> = {
  met: { icon: CheckCircle2, tone: "text-emerald-500" },
  missing: { icon: AlertTriangle, tone: "text-rose-500" },
  info: { icon: Info, tone: "text-amber-500" },
};

export function MatchCard({
  data,
  isLoading,
  isError,
  onRetry,
}: {
  data: JobMatchResponse | undefined;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}) {
  const navigate = useNavigate();

  return (
    <DetailCard>
      <h2 className="text-sm font-bold text-slate-800 sm:text-base">Your Match</h2>
      {isLoading ? (
        <p className="mt-4 flex items-center gap-2 text-[11px] text-slate-500">
          <LoaderCircle size={14} className="animate-spin" /> Checking your match…
        </p>
      ) : isError || !data ? (
        <CardError message="We couldn't check your match for this job." onRetry={onRetry} />
      ) : (
        <MatchDetails match={data.match} onImprove={(to) => navigate(to)} />
      )}
    </DetailCard>
  );
}

function MatchDetails({ match, onImprove }: { match: JobMatchResponse["match"]; onImprove: (to: string) => void }) {
  const radius = 25;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (match.percentage / 100) * circumference;
  const tone = LABEL_TONES[match.label];

  return (
    <>
      <div className="mt-4 flex items-center gap-4">
        <div className="relative h-16 w-16 shrink-0" role="img" aria-label={`${match.percentage}% match`}>
          <svg viewBox="0 0 64 64" className="h-full w-full -rotate-90">
            <circle cx="32" cy="32" r={radius} fill="none" stroke={tone.track} strokeWidth="6" />
            <circle
              cx="32"
              cy="32"
              r={radius}
              fill="none"
              stroke={tone.ring}
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
            />
          </svg>
          <span className={`absolute inset-0 flex items-center justify-center text-sm font-bold ${tone.text}`}>{match.percentage}%</span>
        </div>
        <div>
          <p className={`text-xs font-bold ${tone.text}`}>{match.headline}</p>
          <p className="mt-1 text-[11px] leading-4 text-slate-600">{match.message}</p>
        </div>
      </div>
      <ul className="mt-4 space-y-2.5 text-[11px] text-slate-700">
        {match.checks.map((item) => {
          const { icon: Icon, tone: iconTone } = CHECK_ICONS[item.status];
          return (
            <li key={item.key} className="flex items-start gap-2">
              <Icon size={15} className={`shrink-0 ${iconTone}`} />
              <span className="leading-4">{item.text}</span>
            </li>
          );
        })}
      </ul>
      {match.improveAction && (
        <button
          type="button"
          onClick={() => onImprove(match.improveAction!.to)}
          className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-500 hover:text-cyan-700"
        >
          {match.improveAction.label} <ChevronRight size={14} />
        </button>
      )}
    </>
  );
}

export function CardError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="mt-3 rounded-lg bg-slate-50 px-3 py-4 text-center">
      <p className="text-[11px] text-slate-500">{message}</p>
      <button type="button" onClick={onRetry} className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-600 hover:text-cyan-800">
        <RefreshCw size={12} /> Try again
      </button>
    </div>
  );
}
