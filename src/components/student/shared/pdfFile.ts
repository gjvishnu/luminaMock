import { API_BASE_URL } from "../../../redux/api";
import { store } from "../../../redux/store";

/**
 * Fetches a PDF stored in Lumina (an API path such as /api/students/:id/resume/file) with the
 * login token, as a PDF file in memory. `noun` names it in error messages ("resume", "JD").
 * Throws an Error with a message to show when it cannot be loaded.
 */
export async function loadStoredPdf(path: string, noun: string) {
  const accessToken = store.getState().auth.accessToken;
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
  });
  if (!response.ok) {
    throw new Error(response.status === 404 ? `The ${noun} file was not found.` : `Could not open the ${noun}. Please try again.`);
  }
  // Typed as PDF whatever the server labels it.
  return new Blob([await response.blob()], { type: "application/pdf" });
}

/** "268 KB" or "1.4 MB". */
export function formatFileSize(bytes: number) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(Math.round(bytes / 1024), 1)} KB`;
}
