import { ArrowLeft, CheckCircle2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { MIN_PASSWORD_LENGTH } from "../components/bulkUpdate/bulkUserRows";
import { getApiErrorMessage } from "../components/formHelpers";
import { useAppDispatch } from "../redux";
import { useResetPasswordMutation } from "../redux/api";
import { clearCredentials } from "../redux/authSlice";
import { resetRole } from "../redux/roleSlice";
import { AuthLayout, FormError, PasswordField, SubmitButton } from "./authLayout";

const linkButton = "flex h-11 w-full items-center justify-center rounded-lg bg-cyan-500 text-sm font-semibold text-white shadow-sm transition hover:bg-cyan-600";

const isInvalidLink = (error: unknown) => (error as { data?: { code?: string } } | undefined)?.data?.code === "INVALID_RESET_LINK";

/** Opened from the link in the reset email: /reset-password?token=... */
export function ResetPassword() {
  const dispatch = useAppDispatch();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [problem, setProblem] = useState("");
  const [resetPassword, { isLoading, isSuccess, error }] = useResetPasswordMutation();

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const issue =
      password.length < MIN_PASSWORD_LENGTH
        ? `Use at least ${MIN_PASSWORD_LENGTH} characters.`
        : password !== confirmation
          ? "The two passwords don't match."
          : "";
    setProblem(issue);
    if (issue) return;

    try {
      await resetPassword({ token, password }).unwrap();
      // The reset logged the account out everywhere, including in this browser.
      dispatch(clearCredentials());
      dispatch(resetRole());
    } catch {
      // The mutation error is rendered below.
    }
  };

  if (isSuccess) {
    return (
      <AuthLayout eyebrow="All done" title="Password changed" description="You were signed out on every device. Sign in with your new password.">
        <div className="mt-8 space-y-5">
          <p role="status" className="flex items-center gap-2.5 rounded-lg border border-emerald-100 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
            <CheckCircle2 size={17} className="shrink-0 text-emerald-600" /> Your new password is ready to use.
          </p>
          {/* A full page load, so nothing cached for an earlier login is left. */}
          <a href="/login" className={linkButton}>Go to sign in</a>
        </div>
      </AuthLayout>
    );
  }

  if (!token || isInvalidLink(error)) {
    return (
      <AuthLayout eyebrow="Account help" title="This link doesn't work" description="It has expired, was already used, or is incomplete. Reset links work once, for 30 minutes.">
        <div className="mt-8 space-y-5">
          <Link to="/forgot-password" className={linkButton}>Request a new link</Link>
          <BackToSignIn />
        </div>
      </AuthLayout>
    );
  }

  const errorMessage = problem || (error ? getApiErrorMessage(error, "Couldn't reset your password. Please try again.") : "");

  return (
    <AuthLayout eyebrow="Account help" title="Reset password" description={`Choose a new password with at least ${MIN_PASSWORD_LENGTH} characters.`}>
      <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
        <PasswordField label="New password" value={password} onChange={setPassword} placeholder="Enter a new password" autoComplete="new-password" />
        <PasswordField label="Confirm new password" value={confirmation} onChange={setConfirmation} placeholder="Enter it again" autoComplete="new-password" />
        <FormError message={errorMessage} />
        <SubmitButton busy={isLoading} busyLabel="Saving...">Reset password</SubmitButton>
        <BackToSignIn />
      </form>
    </AuthLayout>
  );
}

function BackToSignIn() {
  return (
    <Link to="/login" className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-600 hover:text-cyan-800">
      <ArrowLeft size={14} /> Back to sign in
    </Link>
  );
}
