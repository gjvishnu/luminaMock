import { ArrowLeft, MailCheck } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import { getApiErrorMessage } from "../components/formHelpers";
import { useForgotPasswordMutation } from "../redux/api";
import { AuthLayout, EmailField, FormError, SubmitButton } from "./authLayout";

/** The server sends at most one link per minute to an account. */
const RESEND_SECONDS = 60;

export function ForgotPassword() {
  // The email typed on the Sign in screen, if any.
  const typedEmail = (useLocation().state as { email?: string } | null)?.email ?? "";
  const [email, setEmail] = useState(typedEmail);
  const [sentTo, setSentTo] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [requestLink, { isLoading, error }] = useForgotPasswordMutation();

  useEffect(() => {
    if (secondsLeft === 0) return;
    const timer = window.setTimeout(() => setSecondsLeft((seconds) => seconds - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [secondsLeft]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const address = email.trim();
    try {
      await requestLink({ email: address }).unwrap();
      setSentTo(address);
      setSecondsLeft(RESEND_SECONDS);
    } catch {
      // The mutation error is rendered below.
    }
  };

  const errorMessage = error ? getApiErrorMessage(error, "Couldn't send the reset link. Please try again.") : "";

  return (
    <AuthLayout
      eyebrow="Account help"
      title={sentTo ? "Check your email" : "Forgot password?"}
      description={sentTo ? "Open the link in the email to choose a new password." : "Enter your account email and we'll send you a link to reset your password."}
    >
      <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
        {sentTo ? (
          <div role="status" className="flex items-start gap-3 rounded-lg border border-cyan-100 bg-cyan-50/70 px-4 py-3.5 text-xs leading-5 text-cyan-900">
            <MailCheck size={18} className="mt-0.5 shrink-0 text-cyan-600" />
            <span className="min-w-0 break-words">
              If <span className="font-semibold">{sentTo}</span> has an active Lumina account, a reset link is on its way. It works once and expires in 30 minutes. Check your spam folder if you don't see it.
            </span>
          </div>
        ) : (
          <EmailField value={email} onChange={setEmail} />
        )}

        <FormError message={errorMessage} />

        <SubmitButton busy={isLoading} busyLabel="Sending..." disabled={secondsLeft > 0}>
          {!sentTo ? "Send reset link" : secondsLeft > 0 ? `Send again in ${secondsLeft}s` : "Send again"}
        </SubmitButton>

        <div className="flex items-center justify-between gap-3 text-xs font-semibold">
          <Link to="/login" className="inline-flex items-center gap-1.5 text-cyan-600 hover:text-cyan-800">
            <ArrowLeft size={14} /> Back to sign in
          </Link>
          {sentTo && (
            <button type="button" onClick={() => { setSentTo(""); setSecondsLeft(0); }} className="text-slate-500 hover:text-slate-700">
              Use another email
            </button>
          )}
        </div>
      </form>
    </AuthLayout>
  );
}
