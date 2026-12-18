import { FileText } from "lucide-react";
import { useState } from "react";
import type { DriveRoleJdFile } from "../../../redux/api";
import { PdfPreviewModal } from "./PdfPreviewModal";
import { formatFileSize } from "./pdfFile";

/**
 * "View JD document" for a job role whose JD is a PDF: opens it in a pop-up on the same page.
 * A PDF uploaded to Lumina (jdFile set, jdPdfUrl is an API path) is fetched with the login
 * token; a link to a file elsewhere is shown in a frame. Renders nothing without a JD PDF.
 */
export function JdDocumentButton({
  jdPdfUrl,
  jdFile,
  className = "",
}: {
  jdPdfUrl?: string | null;
  jdFile?: DriveRoleJdFile | null;
  className?: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  if (!jdPdfUrl) return null;

  const stored = Boolean(jdFile) || jdPdfUrl.startsWith("/");
  const fileName = jdFile?.fileName ?? (jdPdfUrl.split("/").pop() || "Job description");

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-cyan-300 hover:text-cyan-600 ${className}`}
      >
        <FileText size={13} className="text-rose-500" />
        View JD document
        {jdFile && <span className="font-medium text-slate-400">· {formatFileSize(jdFile.fileSize)}</span>}
      </button>
      {isOpen && (
        <PdfPreviewModal
          source={stored ? { type: "stored", url: jdPdfUrl } : { type: "link", url: jdPdfUrl }}
          fileName={fileName}
          noun="job description"
          onClose={() => setIsOpen(false)}
        />
      )}
    </>
  );
}
