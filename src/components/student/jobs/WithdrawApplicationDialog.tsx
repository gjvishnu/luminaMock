import { AlertTriangle, Loader2, X } from "lucide-react";
import { useEffect } from "react";
import { useWithdrawApplicationMutation } from "../../../redux/api";
import { getApiErrorMessage } from "../../formHelpers";

// Confirms, then withdraws the student's application. The job reloads afterwards and shows "Withdrawn".
export function WithdrawApplicationDialog({
  applicationId,
  roleId,
  companyName,
  role,
  onClose,
}: {
  applicationId: string;
  roleId: string;
  companyName: string;
  role: string;
  onClose: () => void;
}) {
  const [withdraw, { isLoading, error, reset }] = useWithdrawApplicationMutation();

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isLoading) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isLoading, onClose]);

  const confirm = async () => {
    reset();
    try {
      // The "Application withdrawn" notification pops up on its own, so no toast here.
      await withdraw({ applicationId, roleId }).unwrap();
      onClose();
    } catch {
      // Shown in the dialog.
    }
  };

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 p-4"
      onClick={() => !isLoading && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="withdraw-modal-title"
        aria-busy={isLoading}
        onClick={(event) => event.stopPropagation()}
        className="relative w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 text-slate-800 shadow-xl sm:p-6"
      >
        {!isLoading && (
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="absolute right-3 top-3 flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-slate-400 hover:bg-slate-50 hover:text-slate-600"
          >
            <X size={16} />
          </button>
        )}
        <div className="flex items-center gap-3 pr-8">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-500">
            <AlertTriangle size={22} />
          </span>
          <h2 id="withdraw-modal-title" className="text-base font-bold text-slate-900 sm:text-lg">
            Withdraw your application?
          </h2>
        </div>
        <p className="mt-3 text-xs leading-5 text-slate-600">
          You are withdrawing your application for <span className="font-semibold text-slate-800">{role}</span> at{" "}
          {companyName}. The placement cell will see it as withdrawn.
        </p>
        <p className="mt-3 rounded-lg bg-rose-50 px-3 py-2.5 text-[11px] font-medium leading-4 text-rose-700">
          This cannot be undone: you will not be able to apply for this job again.
        </p>
        {error && (
          <p role="alert" className="mt-3 rounded-lg border border-rose-100 bg-rose-50 px-3 py-2.5 text-[11px] leading-4 text-rose-600">
            {getApiErrorMessage(error, "Couldn't withdraw your application. Please try again.")}
          </p>
        )}
        <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="h-9 cursor-pointer rounded-md border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 transition hover:border-cyan-300 hover:text-cyan-600 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Keep Application
          </button>
          <button
            type="button"
            onClick={() => void confirm()}
            disabled={isLoading}
            className="inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-md bg-rose-500 px-4 text-xs font-semibold text-white transition hover:bg-rose-600 disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isLoading && <Loader2 size={14} className="animate-spin" />}
            {isLoading ? "Withdrawing..." : error ? "Try Again" : "Yes, Withdraw"}
          </button>
        </div>
      </div>
    </div>
  );
}
