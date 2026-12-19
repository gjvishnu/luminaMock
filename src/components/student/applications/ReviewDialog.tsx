import { type ApplicationRecord, type ReviewDifficulty, type SelectionProcess, useSaveCompanyReviewMutation } from "../../../redux/api";
import { getApiErrorMessage } from "../../formHelpers";
import { Loader2, MessageSquareText, Star, X } from "lucide-react";
import { toast } from "material-react-toastify";
import { useEffect, useState } from "react";

// "Add review" / "Edit review" on the Applications screen (POST /api/companies/:companyId/reviews).
// The review is saved against the company: it shows in "Reviews from Students" on the company's
// jobs, and feeds "What past drives tell us". One review per company; saving again updates it.

const ROUND_TITLES: Record<SelectionProcess, string> = {
  ONLINE_ASSESSMENT: "Online Assessment",
  APTITUDE_TEST: "Aptitude Test",
  TECHNICAL_TEST: "Technical Test",
  GROUP_DISCUSSION: "Group Discussion",
  TECHNICAL_INTERVIEW: "Technical Interview",
  HR_INTERVIEW: "HR Interview",
  MANAGERIAL_INTERVIEW: "Managerial Interview",
  CASE_STUDY: "Case Study",
  CODING_ROUND: "Coding Round",
  OTHER: "Other Round",
};

const DIFFICULTIES: { value: ReviewDifficulty; label: string; tone: string }[] = [
  { value: "EASY", label: "Easy", tone: "border-emerald-300 bg-emerald-50 text-emerald-700" },
  { value: "MODERATE", label: "Moderate", tone: "border-amber-300 bg-amber-50 text-amber-700" },
  { value: "HARD", label: "Hard", tone: "border-rose-300 bg-rose-50 text-rose-700" },
];

const RATING_WORDS = ["", "Poor", "Below average", "Average", "Good", "Excellent"];
const COMMENT_MAX = 500;
const ADVICE_MAX = 300;

export function ReviewDialog({ application, onClose }: { application: ApplicationRecord; onClose: () => void }) {
  const { job } = application;
  const existing = application.companyReview ?? null;
  // The review is about this application's job unless an earlier review named another one of
  // the company's jobs and the student is only editing it from here.
  const sameJob = !existing?.driveRoleId || existing.driveRoleId === job.id;
  const rounds = job.selectionProcesses ?? [];

  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [hoverRating, setHoverRating] = useState(0);
  const [toughestRound, setToughestRound] = useState<SelectionProcess | "">(
    sameJob && existing?.toughestRound && rounds.includes(existing.toughestRound) ? existing.toughestRound : "",
  );
  const [difficulty, setDifficulty] = useState<ReviewDifficulty | null>(existing?.difficulty ?? null);
  const [comment, setComment] = useState(existing?.comment ?? "");
  const [advice, setAdvice] = useState(existing?.advice ?? "");
  const [anonymous, setAnonymous] = useState(existing?.anonymous ?? false);
  const [error, setError] = useState("");
  const [saveReview, { isLoading }] = useSaveCompanyReviewMutation();

  // Close on Escape (not while saving) and lock background scroll while open.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isLoading) onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [isLoading, onClose]);

  const close = () => {
    if (!isLoading) onClose();
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (rating === 0) {
      setError("Choose a star rating.");
      return;
    }
    setError("");
    try {
      await saveReview({
        companyId: job.company.id,
        rating,
        comment: comment.trim() || null,
        driveRoleId: job.id,
        toughestRound: toughestRound || null,
        difficulty,
        advice: advice.trim() || null,
        anonymous,
      }).unwrap();
      toast.success(existing ? "Your review was updated." : "Thanks! Your review was posted.");
      onClose();
    } catch (saveError) {
      setError(getApiErrorMessage(saveError, "Unable to save your review. Please try again."));
    }
  };

  const shownRating = hoverRating || rating;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]" onClick={close}>
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="review-modal-title"
        aria-busy={isLoading}
        onClick={(event) => event.stopPropagation()}
        onSubmit={(event) => void submit(event)}
        className="relative flex max-h-[92vh] w-full max-w-lg flex-col rounded-xl border border-slate-200 bg-white text-slate-800 shadow-xl"
      >
        <div className="flex items-start gap-3 border-b border-slate-100 p-5 pr-12">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-cyan-50 text-cyan-500">
            <MessageSquareText size={20} />
          </span>
          <div className="min-w-0">
            <h2 id="review-modal-title" className="text-base font-bold text-slate-900 sm:text-lg">
              {existing ? "Edit your review" : "Review"} {job.company.name}
            </h2>
            <p className="mt-0.5 text-[11px] leading-4 text-slate-500">
              About your application for <span className="font-semibold text-slate-700">{job.jobRole}</span>. It helps students preparing
              for {job.company.name}'s next drive.
            </p>
          </div>
          {!isLoading && (
            <button
              type="button"
              aria-label="Close"
              onClick={close}
              className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-slate-50 hover:text-slate-600"
            >
              <X size={16} />
            </button>
          )}
        </div>

        <div className="space-y-4 overflow-y-auto p-5">
          {/* Rating */}
          <fieldset>
            <legend className="text-xs font-semibold text-slate-700">
              Overall experience <span className="text-rose-500">*</span>
            </legend>
            <div className="mt-2 flex items-center gap-3">
              <div className="flex items-center gap-1" onMouseLeave={() => setHoverRating(0)}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    aria-label={`${star} star${star === 1 ? "" : "s"}`}
                    aria-pressed={rating === star}
                    onClick={() => setRating(star)}
                    onMouseEnter={() => setHoverRating(star)}
                    className="rounded p-0.5 transition hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
                  >
                    <Star size={26} className={star <= shownRating ? "fill-orange-400 text-orange-400" : "fill-slate-100 text-slate-300"} />
                  </button>
                ))}
              </div>
              <span className="text-xs font-medium text-slate-500">{RATING_WORDS[shownRating] || "Tap to rate"}</span>
            </div>
          </fieldset>

          {/* Toughest round */}
          {rounds.length > 0 && (
            <label className="block">
              <span className="text-xs font-semibold text-slate-700">Toughest round</span>
              <select
                value={toughestRound}
                onChange={(event) => setToughestRound(event.target.value as SelectionProcess | "")}
                className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-700 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
              >
                <option value="">Not sure / didn't reach the rounds</option>
                {[...new Set(rounds)].map((round) => (
                  <option key={round} value={round}>
                    {ROUND_TITLES[round] ?? round}
                  </option>
                ))}
              </select>
            </label>
          )}

          {/* Difficulty */}
          <fieldset>
            <legend className="text-xs font-semibold text-slate-700">How hard was the process?</legend>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {DIFFICULTIES.map((option) => {
                const active = difficulty === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setDifficulty(active ? null : option.value)}
                    className={`h-9 rounded-lg border text-xs font-semibold transition ${
                      active ? option.tone : "border-slate-200 bg-white text-slate-600 hover:border-cyan-300"
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          {/* Experience */}
          <label className="block">
            <span className="flex items-center justify-between text-xs font-semibold text-slate-700">
              Your experience
              <span className="text-[10px] font-normal text-slate-400">
                {comment.length}/{COMMENT_MAX}
              </span>
            </span>
            <textarea
              value={comment}
              onChange={(event) => setComment(event.target.value.slice(0, COMMENT_MAX))}
              rows={4}
              placeholder="How did the rounds go? What did they ask? How was the interview panel?"
              className="mt-1.5 w-full resize-none rounded-lg border border-slate-200 px-3 py-2 text-xs leading-5 text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
            />
          </label>

          {/* Advice */}
          <label className="block">
            <span className="flex items-center justify-between text-xs font-semibold text-slate-700">
              Advice for juniors
              <span className="text-[10px] font-normal text-slate-400">
                {advice.length}/{ADVICE_MAX}
              </span>
            </span>
            <textarea
              value={advice}
              onChange={(event) => setAdvice(event.target.value.slice(0, ADVICE_MAX))}
              rows={2}
              placeholder="One thing you wish you had prepared better"
              className="mt-1.5 w-full resize-none rounded-lg border border-slate-200 px-3 py-2 text-xs leading-5 text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
            />
          </label>

          {/* Anonymous */}
          <label className="flex items-start gap-2.5 rounded-lg bg-slate-50 px-3 py-2.5">
            <input
              type="checkbox"
              checked={anonymous}
              onChange={(event) => setAnonymous(event.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 accent-cyan-500"
            />
            <span className="text-[11px] leading-4 text-slate-600">
              <span className="font-semibold text-slate-700">Post anonymously</span>
              <br />
              Otherwise your name and department are shown with your review.
            </span>
          </label>

          {error && (
            <p role="alert" className="rounded-lg border border-rose-100 bg-rose-50 px-3 py-2.5 text-[11px] leading-4 text-rose-600">
              {error}
            </p>
          )}
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-slate-100 p-4 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={close}
            disabled={isLoading}
            className="h-9 rounded-md border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:border-cyan-300 hover:text-cyan-600 disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isLoading}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-cyan-500 px-4 text-xs font-semibold text-white transition hover:bg-cyan-600 disabled:cursor-wait disabled:opacity-70"
          >
            {isLoading && <Loader2 size={14} className="animate-spin" />}
            {existing ? "Update review" : "Post review"}
          </button>
        </div>
      </form>
    </div>
  );
}
