import type { ReactNode } from "react";
import {
  CloudOff,
  Inbox,
  LoaderCircle,
  RotateCcw,
  type LucideIcon,
} from "lucide-react";

/**
 * Shared loading / error / empty fallbacks used across the app.
 *
 * - `size="sm"`: compact, for cards and table bodies (scales down on mobile like
 *   the dashboard cards do).
 * - `size="md"`: for full pages and large panels.
 */
type StateSize = "sm" | "md";

const sizes = {
  sm: {
    wrapper:
      "min-h-[230px] px-4 max-sm:min-h-[120px] max-sm:px-1",
    iconWrap:
      "h-11 w-11 max-sm:h-6 max-sm:w-6",
    icon: 20,
    iconClass: "max-sm:h-3 max-sm:w-3",
    title: "mt-3 text-[12px] max-sm:mt-1.5 max-sm:text-[7px]",
    text: "mt-1 max-w-[260px] text-[10px] max-sm:mt-0.5 max-sm:text-[6px]",
    button:
      "mt-3 gap-1.5 px-3 py-1.5 text-[11px] max-sm:mt-1.5 max-sm:gap-0.5 max-sm:px-1.5 max-sm:py-0.5 max-sm:text-[6px]",
    buttonIcon: 12,
    buttonIconClass: "max-sm:h-2 max-sm:w-2",
  },
  md: {
    wrapper: "min-h-64 px-4 py-10",
    iconWrap: "h-14 w-14",
    icon: 24,
    iconClass: "",
    title: "mt-4 text-sm sm:text-base",
    text: "mt-1.5 max-w-sm text-xs sm:text-sm",
    button: "mt-5 gap-1.5 px-4 py-2 text-xs sm:text-sm",
    buttonIcon: 14,
    buttonIconClass: "",
  },
} satisfies Record<StateSize, Record<string, string | number>>;

function StateShell({
  size,
  className = "",
  role,
  children,
}: {
  size: StateSize;
  className?: string;
  role?: string;
  children: ReactNode;
}) {
  return (
    <div
      role={role}
      className={`flex w-full flex-col items-center justify-center text-center ${sizes[size].wrapper} ${className}`}
    >
      {children}
    </div>
  );
}

function StateIcon({
  icon: Icon,
  size,
  tone,
  spin = false,
}: {
  icon: LucideIcon;
  size: StateSize;
  tone: "red" | "slate" | "cyan";
  spin?: boolean;
}) {
  const toneClass = {
    red: "bg-red-50 text-red-500 ring-4 ring-red-50/50 max-sm:ring-2",
    slate: "bg-slate-50 text-slate-400",
    cyan: "bg-cyan-50 text-cyan-500",
  }[tone];

  return (
    <div
      className={`flex items-center justify-center rounded-full ${sizes[size].iconWrap} ${toneClass}`}
    >
      <Icon
        size={sizes[size].icon}
        className={`${sizes[size].iconClass} ${spin ? "animate-spin" : ""}`}
      />
    </div>
  );
}

export function ErrorState({
  title = "Couldn't load this data",
  message = "Something went wrong while fetching data. Check your connection and try again.",
  onRetry,
  retrying = false,
  secondaryAction,
  visual,
  size = "md",
  className,
}: {
  title?: string;
  message?: string;
  /** Replaces the default cloud icon, e.g. the animated AI-offline brain. */
  visual?: ReactNode;
  onRetry?: () => void;
  retrying?: boolean;
  /** e.g. "Back to list" — rendered as a quiet link-style button next to Try again. */
  secondaryAction?: { label: string; onClick: () => void };
  size?: StateSize;
  className?: string;
}) {
  const s = sizes[size];

  return (
    <StateShell size={size} role="alert" className={className}>
      {visual ?? <StateIcon icon={CloudOff} size={size} tone="red" />}

      <p className={`font-semibold text-slate-700 ${s.title}`}>{title}</p>
      <p className={`leading-relaxed text-slate-400 ${s.text}`}>{message}</p>

      {(onRetry || secondaryAction) && (
        <div className="flex flex-wrap items-center justify-center gap-2">
          {secondaryAction && (
            <button
              type="button"
              onClick={secondaryAction.onClick}
              className={`inline-flex items-center rounded-md font-medium text-slate-500 transition hover:bg-gray-50 hover:text-slate-700 ${s.button}`}
            >
              {secondaryAction.label}
            </button>
          )}
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              disabled={retrying}
              className={`inline-flex items-center rounded-md border border-gray-200 bg-white font-medium text-slate-700 shadow-sm transition hover:bg-gray-50 disabled:cursor-wait disabled:opacity-60 ${s.button}`}
            >
              <RotateCcw
                size={s.buttonIcon}
                className={`${s.buttonIconClass} ${
                  retrying ? "animate-spin [animation-direction:reverse]" : ""
                }`}
              />
              {retrying ? "Retrying..." : "Try again"}
            </button>
          )}
        </div>
      )}
    </StateShell>
  );
}

export function EmptyState({
  title,
  description,
  icon = Inbox,
  action,
  size = "md",
  className,
}: {
  title: string;
  description?: string;
  icon?: LucideIcon;
  action?: { label: string; onClick: () => void };
  size?: StateSize;
  className?: string;
}) {
  const s = sizes[size];

  return (
    <StateShell size={size} className={className}>
      <StateIcon icon={icon} size={size} tone="slate" />

      <p className={`font-semibold text-slate-700 ${s.title}`}>{title}</p>
      {description && (
        <p className={`leading-relaxed text-slate-400 ${s.text}`}>
          {description}
        </p>
      )}

      {action && (
        <button
          type="button"
          onClick={action.onClick}
          className={`inline-flex items-center rounded-md bg-cyan-500 font-medium text-white shadow-sm transition hover:bg-cyan-600 ${s.button}`}
        >
          {action.label}
        </button>
      )}
    </StateShell>
  );
}

export function LoadingState({
  label = "Loading...",
  size = "md",
  className,
}: {
  label?: string;
  size?: StateSize;
  className?: string;
}) {
  const s = sizes[size];

  return (
    <StateShell size={size} role="status" className={className}>
      <StateIcon icon={LoaderCircle} size={size} tone="cyan" spin />
      <p className={`font-medium text-slate-500 ${s.title}`}>{label}</p>
    </StateShell>
  );
}
