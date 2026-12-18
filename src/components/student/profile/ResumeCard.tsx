import type { ProfileData } from "../shared/types";
import { DetailCard } from "../shared/DetailCard";
import { toProfileResume } from "../shared/helpers";
import { checkResumeFile, openResume } from "../shared/resumeFile";
import { ResumePreviewModal } from "../shared/ResumePreviewModal";
import { getApiErrorMessage } from "../../formHelpers";
import { useDeleteResumeMutation, useUploadResumeFileMutation } from "../../../redux/api";
import { CheckCircle2, Download, Eye, FileText, Loader2, Trash2, Upload } from "lucide-react";
import { useRef, useState } from "react";

const keepProfile = () => {};

/**
 * The student's resume. The PDF is uploaded to Lumina (stored in the database) as soon as it is
 * picked, so it does not wait for the rest of the profile to be saved.
 * Without `studentId` (no student record yet) or with `readOnly`, the resume can only be viewed.
 */
export function ResumeCard({
  profile,
  onProfileChange = keepProfile,
  studentId,
  isEditing,
  readOnly = false,
  onNotice,
}: {
  profile: ProfileData;
  onProfileChange?: React.Dispatch<React.SetStateAction<ProfileData>>;
  studentId?: string | null;
  isEditing?: boolean;
  readOnly?: boolean;
  onNotice: (message: string) => void;
}) {
  const resume = profile.resume;
  const hasResume = Boolean(resume.url);
  const canChange = !readOnly;
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploadResume, { isLoading: isUploading }] = useUploadResumeFileMutation();
  const [deleteResume, { isLoading: isDeleting }] = useDeleteResumeMutation();
  const isBusy = isUploading || isDeleting;
  // View Resume shows the PDF in a pop-up on this page, not in a new tab.
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const resumeLink = { url: resume.url, fileName: resume.name, mimeType: resume.mimeType };

  const setResume = (next: ProfileData["resume"]) => onProfileChange((prev) => ({ ...prev, resume: next }));

  const pickFile = () => {
    if (!studentId) {
      onNotice("Save your basic details first, then upload your resume.");
      return;
    }
    inputRef.current?.click();
  };

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !studentId) return;

    const problem = checkResumeFile(file);
    if (problem) {
      onNotice(problem);
      return;
    }

    try {
      const result = await uploadResume({ studentId, file }).unwrap();
      setResume(toProfileResume(result.resume));
      onNotice(`Resume uploaded: ${result.resume.fileName ?? file.name}`);
    } catch (error) {
      onNotice(getApiErrorMessage(error, "Could not upload the resume. Please try again."));
    }
  };

  const handleDelete = async () => {
    if (!studentId || !window.confirm("Delete your resume? Recruiters will no longer see it.")) return;

    try {
      await deleteResume(studentId).unwrap();
      setResume(toProfileResume(null));
      onNotice("Resume deleted.");
    } catch (error) {
      onNotice(getApiErrorMessage(error, "Could not delete the resume. Please try again."));
    }
  };

  const handleDownload = () => {
    openResume(resumeLink, { download: true }).catch((error: Error) => onNotice(error.message));
  };

  const details = ["PDF", resume.size, resume.updated && `Updated ${resume.updated}`].filter(Boolean).join(" · ");
  const outlineButton =
    "inline-flex items-center gap-1.5 rounded-md border border-cyan-300 px-3 py-2 text-xs font-semibold text-cyan-600 transition hover:bg-cyan-50 disabled:cursor-not-allowed disabled:opacity-60";

  return (
    <DetailCard>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-rose-50 text-rose-500">
            <FileText size={18} />
          </span>
          <div>
            <h2 className="text-sm font-bold text-slate-800 sm:text-base">Resume</h2>
            <p className="mt-1 text-[10px] text-slate-500">
              {readOnly ? "The student's latest resume." : "Your latest resume shared with recruiters. PDF, up to 2 MB."}
            </p>
          </div>
        </div>
        {isEditing ? (
          <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-600">Editing enabled</span>
        ) : (
          hasResume && <span className="rounded-md bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-600">Ready to share</span>
        )}
      </div>

      {canChange && (
        <input
          type="file"
          ref={inputRef}
          className="hidden"
          accept="application/pdf,.pdf"
          onChange={handleFileChange}
        />
      )}

      <div className="mt-4 flex items-center gap-3 rounded-lg border border-slate-100 bg-slate-50/80 p-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-rose-50 text-rose-500">
          <FileText size={20} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-bold text-slate-800" title={resume.name}>
            {isUploading ? "Uploading…" : resume.name}
          </p>
          {hasResume && !isUploading && <p className="mt-1 text-[10px] text-slate-500">{details}</p>}
        </div>
        {hasResume && !canChange && <CheckCircle2 size={17} className="shrink-0 text-emerald-500" />}
        {hasResume && canChange && (
          <button
            type="button"
            onClick={handleDelete}
            disabled={isBusy}
            title="Delete resume"
            aria-label="Delete resume"
            className="shrink-0 rounded-md border border-rose-200 bg-white p-1.5 text-rose-500 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isDeleting ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
          </button>
        )}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {hasResume && (
          <button type="button" onClick={() => setIsPreviewOpen(true)} disabled={isBusy} className={outlineButton}>
            <Eye size={14} /> View Resume
          </button>
        )}
        {canChange && (
          <button
            type="button"
            onClick={pickFile}
            disabled={isBusy}
            className="inline-flex items-center gap-1.5 rounded-md bg-cyan-500 px-3 py-2 text-xs font-semibold text-white transition hover:bg-cyan-600 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isUploading ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />}
            {hasResume ? "Replace Resume" : "Upload Resume"}
          </button>
        )}
        {hasResume && (
          <button type="button" onClick={handleDownload} disabled={isBusy} className={outlineButton}>
            <Download size={14} /> Download Resume
          </button>
        )}
      </div>

      {isPreviewOpen && hasResume && <ResumePreviewModal resume={resumeLink} onClose={() => setIsPreviewOpen(false)} />}
    </DetailCard>
  );
}
