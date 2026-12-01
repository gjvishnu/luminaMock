import { useState } from "react";
import {
  isRouteErrorResponse,
  useNavigate,
  useRouteError,
} from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  ChevronDown,
  FileQuestion,
  Home,
  Lock,
  RotateCcw,
  ServerCrash,
  type LucideIcon,
} from "lucide-react";

type ErrorContent = {
  icon: LucideIcon;
  tone: { ring: string; bg: string; text: string };
  code?: string;
  title: string;
  description: string;
};

const tones = {
  cyan: { ring: "ring-cyan-100", bg: "bg-cyan-50", text: "text-cyan-600" },
  amber: { ring: "ring-amber-100", bg: "bg-amber-50", text: "text-amber-600" },
  red: { ring: "ring-red-100", bg: "bg-red-50", text: "text-red-500" },
};

function getErrorContent(error: unknown): ErrorContent {
  if (isRouteErrorResponse(error)) {
    if (error.status === 404) {
      return {
        icon: FileQuestion,
        tone: tones.cyan,
        code: "404",
        title: "Page not found",
        description:
          "The page you're looking for doesn't exist or may have been moved.",
      };
    }

    if (error.status === 401 || error.status === 403) {
      return {
        icon: Lock,
        tone: tones.amber,
        code: String(error.status),
        title: "Access denied",
        description:
          "You don't have permission to view this page. Try signing in again or contact your administrator.",
      };
    }

    return {
      icon: ServerCrash,
      tone: tones.red,
      code: String(error.status),
      title: error.statusText || "Server error",
      description:
        "The server couldn't complete this request. Please try again in a moment.",
    };
  }

  return {
    icon: AlertTriangle,
    tone: tones.red,
    title: "Something went wrong",
    description:
      "An unexpected error occurred while loading this page. Try reloading — if it keeps happening, let the support team know.",
  };
}

function getErrorDetails(error: unknown): string | null {
  if (error instanceof Error) return error.stack || error.message;
  if (isRouteErrorResponse(error)) {
    return typeof error.data === "string"
      ? error.data
      : JSON.stringify(error.data, null, 2);
  }
  if (error == null) return null;
  try {
    return typeof error === "string" ? error : JSON.stringify(error, null, 2);
  } catch {
    return String(error);
  }
}

/**
 * Route error boundary.
 * - `variant="page"` (default): full-screen, used at the app root.
 * - `variant="inline"`: fills the content area so the sidebar/header stay usable.
 */
export const RouterError = ({
  variant = "page",
}: {
  variant?: "page" | "inline";
}) => {
  const error = useRouteError();
  const navigate = useNavigate();
  const [showDetails, setShowDetails] = useState(false);

  const { icon: Icon, tone, code, title, description } =
    getErrorContent(error);
  // Stack traces are only useful (and safe to show) during development.
  const details = import.meta.env.DEV ? getErrorDetails(error) : null;

  const canGoBack = window.history.length > 1;

  return (
    <div
      role="alert"
      className={`flex w-full items-center justify-center px-4 py-10 ${
        variant === "page" ? "min-h-dvh bg-slate-50" : "h-full min-h-[60vh]"
      }`}
    >
      <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 text-center shadow-sm sm:p-8">
        <div
          className={`mx-auto flex h-14 w-14 items-center justify-center rounded-2xl ring-8 ${tone.bg} ${tone.ring} ${tone.text}`}
        >
          <Icon size={26} strokeWidth={2} />
        </div>

        {code && (
          <p className="mt-5 text-xs font-semibold uppercase tracking-widest text-gray-400">
            Error {code}
          </p>
        )}

        <h1
          className={`${code ? "mt-1" : "mt-5"} text-lg font-semibold text-gray-900 sm:text-xl`}
        >
          {title}
        </h1>

        <p className="mt-2 text-sm leading-relaxed text-gray-500">
          {description}
        </p>

        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-center">
          {canGoBack && (
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
            >
              <ArrowLeft size={15} />
              Go back
            </button>
          )}

          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
          >
            <RotateCcw size={15} />
            Try again
          </button>

          <button
            type="button"
            // Full navigation so a crashed render tree starts fresh.
            onClick={() => window.location.assign("/dashboard")}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-cyan-600"
          >
            <Home size={15} />
            Dashboard
          </button>
        </div>

        {details && (
          <div className="mt-6 border-t border-gray-100 pt-4 text-left">
            <button
              type="button"
              onClick={() => setShowDetails((open) => !open)}
              aria-expanded={showDetails}
              className="flex w-full items-center justify-between text-xs font-medium text-gray-500 transition hover:text-gray-700"
            >
              Technical details
              <ChevronDown
                size={14}
                className={`transition-transform ${showDetails ? "rotate-180" : ""}`}
              />
            </button>

            {showDetails && (
              <pre className="mt-3 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-gray-50 p-3 text-[11px] leading-relaxed text-gray-600">
                {details}
              </pre>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
