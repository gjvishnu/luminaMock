import { API_BASE_URL } from "../../../redux/api";
import { loadStoredPdf } from "./pdfFile";

export const MAX_RESUME_BYTES = 2 * 1024 * 1024;

export type ResumeLink = {
  url?: string | null;
  fileName?: string | null;
  mimeType?: string | null;
};

/** A resume uploaded to Lumina (the PDF is in the database), as opposed to a link to a file stored elsewhere. */
export const isStoredResume = (resume: ResumeLink | null | undefined) => Boolean(resume?.mimeType && resume.url);

/** Where a resume link points. A stored resume is served by the API. */
export const resumeHref = (resume: ResumeLink) =>
  isStoredResume(resume) ? `${API_BASE_URL}${resume.url}` : (resume.url ?? "");

/** Checks a file before upload; returns the problem, or "" when it can be uploaded. */
export function checkResumeFile(file: File) {
  const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
  if (!isPdf) return "Upload your resume as a PDF file.";
  if (file.size > MAX_RESUME_BYTES) return "The resume must be 2 MB or smaller.";
  if (file.size === 0) return "The selected file is empty.";
  return "";
}

/**
 * Fetches a stored resume with the login token and returns an in-memory URL for it
 * (for opening or downloading). Call URL.revokeObjectURL on it when done.
 * Throws an Error with a message to show when the resume cannot be loaded.
 */
export async function loadResumeFile(resume: ResumeLink) {
  return URL.createObjectURL(await loadResumeBlob(resume));
}

/** Fetches a stored resume with the login token, as a PDF file in memory. */
export function loadResumeBlob(resume: ResumeLink) {
  return loadStoredPdf(resume.url ?? "", "resume");
}

/**
 * Opens a resume in a new tab, or downloads it. A stored resume needs the login token, so it
 * is fetched and opened from memory; a link to a file stored elsewhere opens directly.
 * Throws an Error with a message to show when the resume cannot be opened.
 */
export async function openResume(resume: ResumeLink, { download = false } = {}) {
  if (!resume.url) throw new Error("This student has no resume.");

  if (!isStoredResume(resume)) {
    window.open(resume.url, "_blank", "noopener,noreferrer");
    return;
  }

  // Open the tab now: a tab opened after the file has loaded is blocked as a pop-up.
  const tab = download ? null : window.open("", "_blank");

  try {
    const fileUrl = await loadResumeFile(resume);

    if (download) {
      const link = document.createElement("a");
      link.href = fileUrl;
      link.download = resume.fileName || "resume.pdf";
      link.click();
    } else if (tab) {
      tab.location.href = fileUrl;
    } else {
      window.open(fileUrl, "_blank");
    }

    window.setTimeout(() => URL.revokeObjectURL(fileUrl), 60_000);
  } catch (error) {
    tab?.close();
    throw error instanceof Error ? error : new Error("Could not open the resume. Please try again.");
  }
}

/**
 * For an <a href={resumeHref(resume)}> link: a stored resume is opened with the login token
 * instead of following the link. Links to files stored elsewhere are followed as usual.
 */
export function handleResumeLinkClick(event: { preventDefault: () => void }, resume: ResumeLink) {
  if (!isStoredResume(resume)) return;
  event.preventDefault();
  openResume(resume).catch((error: Error) => window.alert(error.message));
}
