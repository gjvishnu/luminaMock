import { LoaderCircle, MessageSquareText, Star } from "lucide-react";
import { type CompanyReview, useGetCompanyReviewsQuery } from "../../../redux/api";
import { DetailCard } from "../shared/DetailCard";
import { CardError } from "./MatchCard";

// "Reviews from Students" on the Job Details screen, from GET /api/companies/:companyId/reviews.
// Students who applied for one of the company's jobs can review it (POST, same URL).

const SHOWN_REVIEWS = 2;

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

export function ReviewsCard({ companyId, companyName }: { companyId: string; companyName: string }) {
  const { data, isLoading, isError, refetch } = useGetCompanyReviewsQuery({ companyId, pageSize: SHOWN_REVIEWS });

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
          <p className="mt-1 text-[11px] leading-4 text-slate-500">Students who apply here can share their interview experience.</p>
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
        </>
      )}
    </DetailCard>
  );
}

function ReviewItem({ review }: { review: CompanyReview }) {
  return (
    <li className="border-t border-slate-100 pt-3 first:border-0 first:pt-0">
      <Stars rating={review.rating} size={11} />
      {review.comment ? (
        <p className="mt-1.5 text-xs leading-5 text-slate-600">{review.comment}</p>
      ) : (
        <p className="mt-1.5 text-[11px] italic text-slate-400">Rated without a comment</p>
      )}
      <p className="mt-1 text-[10px] font-medium text-slate-500">
        – {review.author}
        {review.mine && <span className="ml-1 text-cyan-600">(you)</span>}
      </p>
    </li>
  );
}
