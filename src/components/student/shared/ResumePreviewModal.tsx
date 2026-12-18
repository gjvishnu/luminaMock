import { PdfPreviewModal } from "./PdfPreviewModal";
import { isStoredResume, type ResumeLink } from "./resumeFile";

/**
 * Shows a resume in a pop-up on the same page: a resume stored in Lumina is fetched with the
 * login token and drawn with PDF.js; a link to a file stored elsewhere is shown in a frame.
 */
export function ResumePreviewModal({ resume, onClose }: { resume: ResumeLink; onClose: () => void }) {
  const url = resume.url ?? "";
  return (
    <PdfPreviewModal
      source={isStoredResume(resume) ? { type: "stored", url } : { type: "link", url }}
      fileName={resume.fileName || "Resume"}
      noun="resume"
      onClose={onClose}
    />
  );
}
