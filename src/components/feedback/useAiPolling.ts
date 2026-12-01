import { useEffect } from "react";

const POLL_MS = 5000;
const ERROR_RETRY_MS = 60000;

type AiStatus = "ready" | "generating" | "offline" | "failed" | "none";

/**
 * Keeps an AI-backed query fresh:
 * - while the model is writing (`generating`), refetch every few seconds;
 * - while it is out of service (`offline`), refetch once the server is due to retry it;
 * - while the API itself fails, refetch every minute.
 */
export function useAiPolling(status: AiStatus | undefined, retryAt: string | null | undefined, isError: boolean, refetch: () => unknown) {
  useEffect(() => {
    if (status === "generating") {
      const timer = setInterval(() => void refetch(), POLL_MS);
      return () => clearInterval(timer);
    }
    if (status === "offline" && retryAt) {
      const timer = setTimeout(() => void refetch(), Math.max(POLL_MS, new Date(retryAt).getTime() - Date.now() + 1000));
      return () => clearTimeout(timer);
    }
    if (isError) {
      const timer = setInterval(() => void refetch(), ERROR_RETRY_MS);
      return () => clearInterval(timer);
    }
    return undefined;
  }, [status, retryAt, isError, refetch]);
}

/** Copy for when an AI insights API fails: not deployed (404), server unreachable, or an error. */
export function aiApiErrorMessage(error: unknown) {
  const status = typeof error === "object" && error !== null && "status" in error ? (error as { status: unknown }).status : null;
  if (status === 404 || status === "PARSING_ERROR") {
    return "The insights service isn't available on this server yet. Lumina will keep checking, or ask your administrator to update the backend.";
  }
  if (status === "FETCH_ERROR" || status === "TIMEOUT_ERROR") {
    return "Can't reach the Lumina server right now. Check your connection and try again.";
  }
  return "Something went wrong while preparing your insights. Try again in a moment.";
}
