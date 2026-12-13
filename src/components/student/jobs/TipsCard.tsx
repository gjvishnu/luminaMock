import { ChevronRight, LoaderCircle, PartyPopper } from "lucide-react";
import { useNavigate } from "react-router-dom";
import type { JobTip } from "../../../redux/api";
import { DetailCard } from "../shared/DetailCard";
import { CardError } from "./MatchCard";

// "Tips Before Applying" on the Job Details screen, from GET /api/jobs/:roleId/match:
// deadline, skills this job needs that the student lacks, profile gaps, and preparation
// for the job's own selection rounds.

export function TipsCard({
  tips,
  isLoading,
  isError,
  onRetry,
}: {
  tips: JobTip[] | undefined;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}) {
  const navigate = useNavigate();

  return (
    <DetailCard>
      <h2 className="text-sm font-bold text-slate-800 sm:text-base">Tips Before Applying</h2>
      {isLoading ? (
        <p className="mt-4 flex items-center gap-2 text-[11px] text-slate-500">
          <LoaderCircle size={14} className="animate-spin" /> Preparing tips…
        </p>
      ) : isError || !tips ? (
        <CardError message="We couldn't load tips for this job." onRetry={onRetry} />
      ) : tips.length === 0 ? (
        <div className="mt-3 flex items-start gap-2.5 rounded-lg bg-emerald-50/70 px-3 py-3">
          <PartyPopper size={16} className="mt-0.5 shrink-0 text-emerald-500" />
          <div>
            <p className="text-[11px] font-semibold text-emerald-700">You're all set</p>
            <p className="mt-0.5 text-[11px] leading-4 text-slate-600">Your profile has everything this job asks for. Good luck!</p>
          </div>
        </div>
      ) : (
        <ul className="mt-4 space-y-3">
          {tips.map((tip) => (
            <li key={tip.key} className="flex items-start gap-2 text-[11px] leading-4 text-slate-700">
              <span className="mt-0.5 text-cyan-500" aria-hidden="true">✧</span>
              <span className="min-w-0">
                {tip.text}
                {tip.action && (
                  <button
                    type="button"
                    onClick={() => navigate(tip.action!.to)}
                    className="ml-1 inline-flex items-center font-semibold text-cyan-600 hover:text-cyan-800"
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
      <button
        type="button"
        onClick={() => navigate("/profile")}
        className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-500 hover:text-cyan-700"
      >
        Go to My Profile <ChevronRight size={14} />
      </button>
    </DetailCard>
  );
}
