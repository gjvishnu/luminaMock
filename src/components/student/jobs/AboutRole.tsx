import type { JobDetailRecord } from "../../../redux/api";
import { DetailCard } from "../shared/DetailCard";
import { JdDocumentButton } from "../shared/JdDocumentButton";

/** The role's job description: the typed text, or the JD PDF to open in a pop-up. */
export function AboutRole({ job }: { job: Pick<JobDetailRecord, "jobDescription" | "jdPdfUrl" | "jdFile"> }) {
  const text = job.jobDescription?.trim();

  return (
    <DetailCard>
      <h2 className="text-sm font-bold text-slate-800 sm:text-base">Job Description</h2>
      {text ? (
        <p className="mt-3 whitespace-pre-line text-xs leading-5 text-slate-600">{text}</p>
      ) : job.jdPdfUrl ? (
        <p className="mt-3 text-xs leading-5 text-slate-600">The job description for this role is shared as a PDF.</p>
      ) : (
        <p className="mt-3 text-xs leading-5 text-slate-400">The placement cell has not added a job description for this role yet.</p>
      )}
      <JdDocumentButton jdPdfUrl={job.jdPdfUrl} jdFile={job.jdFile} className="mt-3" />
    </DetailCard>
  );
}
