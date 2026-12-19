import { ChevronRight, Lightbulb, LoaderCircle, MessageSquareText, Star } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { type CompanyReview, useGetCompanyReviewsQuery } from "../../../redux/api";
import { DetailCard } from "../shared/DetailCard";
import { CardError } from "./MatchCard";

// "Reviews from Students" on the Job Details screen, from GET /api/companies/:companyId/reviews.
// Students write them from the Applications screen (Add review), once they have applied for one
// of the company's jobs. Each shows the student's name and department unless they posted
// anonymously, the job, how it went, and their own words.

const FIRST_PAGE = 3;
const MORE = 5;

const DIFFICULTY_STYLES = {
  EASY: { label: "Easy", tone: "bg-emerald-50 text-emerald-700" },
  MODERATE: { label: "Moderate", tone: "bg-amber-50 text-amber-700" },
  HARD: { label: "Hard", tone: "bg-rose-50 text-rose-700" },
} as const;

const OUTCOME_TONES: Record<string, string> = {
  SELECTED: "bg-emerald-50 text-emerald-700",
  REJECTED: "bg-slate-100 text-slate-600",
};

function Stars({ rating, size = 14 }: { rating: number; size?: number }) {
  const filled = Math.round(rating);
  return (
    <span className="inline-flex items-center gap-0.5" role="img" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Star key={star} size={size} className={star <= filled ? "fill-orange-400 text-orange-400" : "fill-slate-200 text-slate-200"} />
      ))}
    </span>
  );
}

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]!.toUpperCase())
    .join("");

const timeAgo = (iso: string) => {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days < 1) return "Today";
  if (days < 30) return `${days} day${days === 1 ? "" : "s"} ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} month${months === 1 ? "" : "s"} ago`;
  const years = Math.floor(months / 12);
  return `${years} year${years === 1 ? "" : "s"} ago`;
};

export function ReviewsCard({ companyId, companyName }: { companyId: string; companyName: string }) {
  const navigate = useNavigate();
  const [pageSize, setPageSize] = useState(FIRST_PAGE);
  const { data, isLoading, isFetching, isError, refetch } = useGetCompanyReviewsQuery({ companyId, pageSize });
  const viewer = data?.viewer;
  const canAddReview = Boolean(viewer?.canReview && !viewer.myReview);

  return (
    <DetailCard>
      <h2 className="text-sm font-bold text-slate-800 sm:text-base">Reviews from Students</h2>
      {isLoading ? (
        <p className="mt-4 flex items-center gap-2 text-[11px] text-slate-500">
          <LoaderCircle size={14} className="animate-spin" /> Loading reviews…
        </p>
      ) : isError || !data ? (
        <CardError message="We couldn't load reviews for this company." onRetry={() => void refetch()} />
      ) : data.summary.count === 0 || data.summary.averageRating === null ? (
        <div className="mt-3 flex flex-col items-center rounded-lg bg-slate-50 px-3 py-5 text-center">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-slate-400 shadow-xs">
            <MessageSquareText size={17} />
          </span>
          <p className="mt-2 text-[11px] font-semibold text-slate-700">No reviews for {companyName} yet</p>
          <p className="mt-1 text-[11px] leading-4 text-slate-500">Students who apply here can share their experience from the Applications page.</p>
        </div>
      ) : (
        <>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-2xl font-bold text-slate-800">{data.summary.averageRating.toFixed(1)}</span>
            <Stars rating={data.summary.averageRating} />
            <span className="text-[10px] text-slate-500">
              ({data.summary.count} review{data.summary.count === 1 ? "" : "s"})
            </span>
          </div>
          <ul className="mt-3 space-y-3">
            {data.data.map((review) => (
              <ReviewItem key={review.id} review={review} />
            ))}
          </ul>
          {data.pagination.total > data.data.length && (
            <button
              type="button"
              onClick={() => setPageSize((size) => size + MORE)}
              disabled={isFetching}
              className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-semibold text-cyan-600 hover:text-cyan-800 disabled:opacity-60"
            >
              {isFetching && <LoaderCircle size={12} className="animate-spin" />}
              Show more reviews ({data.pagination.total - data.data.length})
            </button>
          )}
        </>
      )}

      {canAddReview && (
        <button
          type="button"
          onClick={() => navigate("/applications")}
          className="mt-4 flex w-full items-center justify-between gap-2 rounded-lg border border-dashed border-cyan-200 bg-cyan-50/40 px-3 py-2.5 text-left text-[11px] text-cyan-800 transition hover:bg-cyan-50"
        >
          <span>
            <span className="font-semibold">You applied to {companyName}.</span> Share your experience to help juniors.
          </span>
          <ChevronRight size={14} className="shrink-0" />
        </button>
      )}
    </DetailCard>
  );
}

function ReviewItem({ review }: { review: CompanyReview }) {
  const difficulty = review.difficulty ? DIFFICULTY_STYLES[review.difficulty] : null;
  return (
    <li className="border-t border-slate-100 pt-3 first:border-0 first:pt-0">
      <div className="flex items-start gap-2.5">
        <span
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${
            review.anonymous ? "bg-slate-100 text-slate-400" : "bg-cyan-50 text-cyan-700"
          }`}
          aria-hidden="true"
        >
          {review.anonymous ? "?" : initialsOf(review.author) || "S"}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[11px] font-semibold text-slate-800">
            {review.author}
            {review.mine && <span className="ml-1 font-medium text-cyan-600">(you)</span>}
          </p>
          <p className="truncate text-[10px] text-slate-500">
            {[review.department, review.jobRole].filter(Boolean).join(" · ") || "Student"}
          </p>
        </div>
        <span className="shrink-0 text-[9px] text-slate-400">{timeAgo(review.updatedAt)}</span>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <Stars rating={review.rating} size={11} />
        {review.outcome && (
          <span className={`rounded px-1.5 py-0.5 text-[9px] font-semibold ${OUTCOME_TONES[review.outcome.status] ?? "bg-blue-50 text-blue-700"}`}>
            {review.outcome.label}
          </span>
        )}
        {difficulty && <span className={`rounded px-1.5 py-0.5 text-[9px] font-semibold ${difficulty.tone}`}>{difficulty.label}</span>}
        {review.toughestRound && (
          <span className="rounded bg-violet-50 px-1.5 py-0.5 text-[9px] font-semibold text-violet-700">Toughest: {review.toughestRound.label}</span>
        )}
      </div>

      {review.comment ? (
        <p className="mt-1.5 whitespace-pre-line text-xs leading-5 text-slate-600">{review.comment}</p>
      ) : (
        !review.advice && <p className="mt-1.5 text-[11px] italic text-slate-400">Rated without a comment</p>
      )}
      {review.advice && (
        <p className="mt-1.5 flex items-start gap-1.5 rounded-md bg-amber-50/70 px-2 py-1.5 text-[11px] leading-4 text-amber-900">
          <Lightbulb size={12} className="mt-0.5 shrink-0 text-amber-500" />
          <span>
            <span className="font-semibold">Advice: </span>
            {review.advice}
          </span>
        </p>
      )}
    </li>
  );
}
