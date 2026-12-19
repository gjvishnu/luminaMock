import { Star } from "lucide-react";

/** `rating`: the student's rating of the company, or null when they have not reviewed it yet. */
export type ReviewAction = { rating: number | null; onClick: () => void };

// "Add review" / "Edit review" on an application (desktop row and mobile card).
export function ReviewButton({ review, className = "" }: { review: ReviewAction; className?: string }) {
  const reviewed = review.rating !== null;
  return (
    <button
      type="button"
      onClick={review.onClick}
      title={reviewed ? `You rated this company ${review.rating} out of 5` : "Share your experience with this company"}
      className={`inline-flex items-center justify-center gap-1 rounded-md border px-2 font-semibold transition ${
        reviewed ? "border-amber-200 bg-amber-50/60 text-amber-700 hover:bg-amber-50" : "border-slate-200 text-slate-600 hover:border-amber-300 hover:text-amber-700"
      } ${className}`}
    >
      <Star size={12} className={reviewed ? "fill-amber-400 text-amber-400" : ""} />
      {reviewed ? `${review.rating} · Edit review` : "Add review"}
    </button>
  );
}
