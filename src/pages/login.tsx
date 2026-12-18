import { useEffect, useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useLoginMutation } from "../redux/api";
import { useAppDispatch, useAppSelector } from "../redux";
import { selectIsAuthenticated, SESSION_EXPIRED_STORAGE_KEY, setCredentials } from "../redux/authSlice";
import { mapBackendRole, setRole } from "../redux/roleSlice";
import { AuthLayout, EmailField, FormError, PasswordField, SubmitButton } from "./authLayout";

function getApiErrorMessage(error: unknown) {
  if (typeof error === "object" && error !== null && "data" in error) {
    const data = (error as { data?: { message?: string } | string }).data;
    if (typeof data === "string") {
      return data;
    }
    if (data?.message) {
      return data.message;
    }
  }

  return "Unable to sign in. Please check your credentials and try again.";
}

export function Login() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const [login, { isLoading, error }] = useLoginMutation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [unsupportedRoleMessage, setUnsupportedRoleMessage] = useState("");
  const [sessionExpiredMessage] = useState(() => {
    if (typeof window === "undefined") return "";
    const message = window.sessionStorage.getItem(SESSION_EXPIRED_STORAGE_KEY) ?? "";
    window.sessionStorage.removeItem(SESSION_EXPIRED_STORAGE_KEY);
    return message;
  });

  useEffect(() => {
    if (isAuthenticated) {
      navigate("/dashboard", { replace: true });
    }
  }, [isAuthenticated, navigate]);

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setUnsupportedRoleMessage("");

    try {
      const response = await login({ email: email.trim(), password }).unwrap();
      const role = mapBackendRole(response.user.role);

      if (!role) {
        setUnsupportedRoleMessage("Recruiter screens are not available yet. Please use an admin, placement officer, or student account.");
        return;
      }

      dispatch(setCredentials(response));
      dispatch(setRole(role));

      const from = (location.state as { from?: string } | null)?.from;
      navigate(from ?? "/dashboard", { replace: true });
    } catch {
      // The mutation error is rendered below.
    }
  };

  const errorMessage = sessionExpiredMessage || unsupportedRoleMessage || (error ? getApiErrorMessage(error) : "");

  return (
    <AuthLayout eyebrow="Welcome" title="Sign in to Lumina" description="Use your platform account to continue.">
      <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
        <EmailField value={email} onChange={setEmail} />
        <div>
          <PasswordField label="Password" value={password} onChange={setPassword} placeholder="Enter your password" autoComplete="current-password" />
          <div className="mt-2 text-right">
            <Link to="/forgot-password" state={{ email: email.trim() }} className="text-xs font-semibold text-cyan-600 hover:text-cyan-800">
              Forgot password?
            </Link>
          </div>
        </div>
        <FormError message={errorMessage} />
        <SubmitButton busy={isLoading} busyLabel="Signing in...">Sign in</SubmitButton>
      </form>
    </AuthLayout>
  );
}
