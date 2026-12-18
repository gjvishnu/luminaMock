import { AlertTriangle, Download, ExternalLink, FileText, Loader2, RotateCcw, X } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { PdfPages } from "./PdfPages";
import { loadStoredPdf } from "./pdfFile";

/** What to show: a PDF stored in Lumina (API path), a file picked on this screen, or a link elsewhere. */
export type PdfSource =
  | { type: "stored"; url: string }
  | { type: "local"; file: Blob }
  | { type: "link"; url: string };

type Preview =
  | { status: "loading" }
  | { status: "file"; file: Blob; url: string }
  | { status: "link"; url: string }
  | { status: "error"; message: string };

/**
 * Shows a PDF in a pop-up on the same page. A stored PDF is fetched with the login token and,
 * like a picked file, drawn with PDF.js (works in every browser, Safari Lockdown Mode included).
 * A link to a file stored elsewhere is shown in a frame, with a way to open it in a new tab
 * in case that site does not allow being shown inside another page.
 * `noun` names the document in messages, e.g. "resume" or "job description".
 */
export function PdfPreviewModal({
  source,
  fileName,
  noun,
  onClose,
}: {
  source: PdfSource;
  fileName: string;
  noun: string;
  onClose: () => void;
}) {
  const storedUrl = source.type === "stored" ? source.url : null;
  const localFile = source.type === "local" ? source.file : null;
  const linkUrl = source.type === "link" ? source.url : null;
  const [attempt, setAttempt] = useState(0);
  const [preview, setPreview] = useState<Preview>(linkUrl !== null ? { status: "link", url: linkUrl } : { status: "loading" });

  useEffect(() => {
    if (storedUrl === null && localFile === null) return;
    let fileUrl: string | null = null;
    let active = true;
    const load = localFile ? Promise.resolve(localFile) : loadStoredPdf(storedUrl ?? "", noun);
    load
      .then((file) => {
        if (!active) return;
        fileUrl = URL.createObjectURL(file);
        setPreview({ status: "file", file, url: fileUrl });
      })
      .catch((error: Error) => {
        if (active) setPreview({ status: "error", message: error.message });
      });
    return () => {
      active = false;
      if (fileUrl) URL.revokeObjectURL(fileUrl);
    };
  }, [storedUrl, localFile, noun, attempt]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const showError = useCallback((message: string) => setPreview({ status: "error", message }), []);

  const retry = () => {
    setPreview({ status: "loading" });
    setAttempt((value) => value + 1);
  };

  const download = () => {
    if (preview.status !== "file" && preview.status !== "link") return;
    const link = document.createElement("a");
    link.href = preview.url;
    link.download = fileName.toLowerCase().endsWith(".pdf") ? fileName : `${fileName}.pdf`;
    if (preview.status === "link") {
      link.target = "_blank";
      link.rel = "noopener noreferrer";
    }
    link.click();
  };

  const headerButton =
    "inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-600 transition hover:border-cyan-300 hover:text-cyan-600 disabled:cursor-not-allowed disabled:opacity-50";

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 p-3 sm:p-6" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pdf-preview-title"
        onClick={(event) => event.stopPropagation()}
        className="flex h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl bg-white shadow-2xl"
      >
        <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-3">
          <FileText size={18} className="shrink-0 text-rose-500" />
          <h2 id="pdf-preview-title" className="min-w-0 flex-1 truncate text-sm font-bold text-slate-800" title={fileName}>
            {fileName}
          </h2>
          {linkUrl && (
            <a href={linkUrl} target="_blank" rel="noopener noreferrer" className={headerButton}>
              <ExternalLink size={14} /> <span className="hidden sm:inline">Open in new tab</span>
            </a>
          )}
          <button type="button" onClick={download} disabled={preview.status === "loading" || preview.status === "error"} className={headerButton}>
            <Download size={14} /> <span className="hidden sm:inline">Download</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label={`Close ${noun}`}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          >
            <X size={18} />
          </button>
        </div>

        <div className="relative flex-1 bg-slate-100">
          {preview.status === "loading" && (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-xs text-slate-500">
              <Loader2 size={28} className="animate-spin text-cyan-500" />
              Loading {noun}...
            </div>
          )}
          {preview.status === "error" && (
            <div className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center">
              <AlertTriangle size={28} className="text-rose-500" />
              <p className="text-sm font-semibold text-slate-800">Couldn&apos;t show the {noun}</p>
              <p className="text-xs text-slate-500">{preview.message}</p>
              {source.type !== "link" && (
                <button
                  type="button"
                  onClick={retry}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-md bg-cyan-500 px-3 py-2 text-xs font-semibold text-white hover:bg-cyan-600"
                >
                  <RotateCcw size={14} /> Try again
                </button>
              )}
            </div>
          )}
          {preview.status === "file" && <PdfPages file={preview.file} onError={showError} />}
          {preview.status === "link" && (
            <iframe src={preview.url} title={`${noun}: ${fileName}`} className="h-full w-full border-0 bg-white" />
          )}
        </div>
      </div>
    </div>
  );
}
