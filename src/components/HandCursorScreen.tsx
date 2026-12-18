import type { ReactNode } from "react";

/**
 * Wraps a screen so every enabled button and link inside it shows a hand cursor on hover,
 * which Tailwind v4's preflight no longer does (see `.hand-cursor-screen` in index.css).
 * `contents` keeps the wrapper out of the layout.
 */
export function HandCursorScreen({ children }: { children: ReactNode }) {
  return <div className="hand-cursor-screen contents">{children}</div>;
}
