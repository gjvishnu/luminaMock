import { authApi, type ApplicationStatusValue, type JobDetailRecord, useGetJobMatchQuery, useGetJobQuery } from "../../../redux/api";
import { useAppDispatch } from "../../../redux";
import { getApiErrorMessage } from "../../formHelpers";
import { ProfileLoadError, ProfileLoading } from "../profile/ProfileStatus";
import { CompanyLogo } from "../shared/CompanyLogo";
import { DetailCard } from "../shared/DetailCard";
import { DetailMeta } from "../shared/DetailMeta";
import { EmptyState } from "../shared/EmptyState";
import { PageBreadcrumb } from "../shared/PageBreadcrumb";
import { RequireStudentRecord } from "../shared/RequireStudentRecord";
import { AboutRole } from "./AboutRole";
import { ApplyJobDialog } from "./ApplyJobDialog";
import { AiPlacementInsights } from "./AiPlacementInsights";
import { DetailSkills } from "./DetailSkills";
import { MatchCard } from "./MatchCard";
import { PastDrivesCard } from "./PastDrivesCard";
import { ReviewsCard } from "./ReviewsCard";
import { SelectionProcess } from "./SelectionProcess";
import { TipsCard } from "./TipsCard";
import { WithdrawApplicationDialog } from "./WithdrawApplicationDialog";
import { formatDate, formatDaysLeft, formatJobType, toJobListing } from "./jobHelpers";
import {
  Bookmark,
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FileText,
  MapPin,
  Share2,
  Undo2,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";

// A student can withdraw while the application is still in progress (the server checks the same).
const WITHDRAWABLE: ApplicationStatusValue[] = ["APPLIED", "SHORTLISTED", "INTERVIEW"];

function getErrorStatus(error: unknown) {
  return typeof error === "object" && error !== null && "status" in error ? (error as { status: unknown }).status : undefined;
}

export function StudentJobDetails() {
  const { jobId = "" } = useParams();

  return (
    <RequireStudentRecord
      loadingLabel="Loading job..."
      emptyTitle="Complete your profile to view jobs"
      emptyDescription="Jobs are matched to your department, batch, CGPA and skills. Add your details to see and apply for jobs."
    >
      {(studentId) => <JobDetailsLoader key={jobId} roleId={jobId} studentId={studentId} />}
    </RequireStudentRecord>
  );
}

function JobDetailsLoader({ roleId, studentId }: { roleId: string; studentId: string }) {
  const navigate = useNavigate();
  const { data, isLoading, error, refetch } = useGetJobQuery({ roleId, studentId }, { refetchOnMountOrArgChange: true });
  const dispatch = useAppDispatch();
  const clearedNewJob = data?.isNew === true;

  // Opening a new job clears its notification on the server: refresh the bell and the NEW tags.
  // (The socket also says so, but this covers a dropped connection.)
  useEffect(() => {
    if (clearedNewJob) dispatch(authApi.util.invalidateTags([{ type: "Notifications", id: "LIST" }, { type: "Jobs", id: "LIST" }]));
  }, [clearedNewJob, dispatch]);

  if (isLoading) return <ProfileLoading label="Loading job..." />;

  if (error) {
    // The API returns 404 both for unknown jobs and for jobs the student is no longer eligible for.
    if (getErrorStatus(error) === 404) {
      return (
        <div className="space-y-3 pb-5 text-slate-800">
          <PageBreadcrumb parentLabel="Jobs" to="/jobs" currentLabel="Job" />
          <EmptyState
            title="This job is not available"
            description="It may have closed, been removed, or you may no longer meet its eligibility criteria."
            actionLabel="Back to Jobs"
            onAction={() => navigate("/jobs")}
          />
        </div>
      );
    }
    return <ProfileLoadError message={getApiErrorMessage(error, "Unable to load this job.")} onRetry={() => void refetch()} />;
  }

  if (!data) return null;
  return <JobDetailsContent jobRecord={data} studentId={studentId} />;
}

function JobDetailsContent({ jobRecord, studentId }: { jobRecord: JobDetailRecord; studentId: string }) {
  const [saved, setSaved] = useState(false);
  const [isWithdrawOpen, setIsWithdrawOpen] = useState(false);
  const [isApplyOpen, setIsApplyOpen] = useState(false);
  // Set right after a successful apply, before the refetched job arrives with `application`.
  const [appliedAt, setAppliedAt] = useState<string | null>(null);

  const job = toJobListing(jobRecord);
  // "Your Match" and "Tips Before Applying" come from one API; refetched on every visit so
  // profile changes show up.
  const matchQuery = useGetJobMatchQuery({ roleId: jobRecord.id, studentId }, { refetchOnMountOrArgChange: true });
  const retryMatch = () => void matchQuery.refetch();
  const applicationDate = jobRecord.application?.appliedAt ?? appliedAt;
  const applied = Boolean(applicationDate);
  const application = jobRecord.application;
  const withdrawn = application?.status === "WITHDRAWN";
  const canWithdraw = Boolean(application && WITHDRAWABLE.includes(application.status));
  const batches = jobRecord.eligibility.graduationYears;
  // A 100% match needs no preparation plan: only what past drives tell us is shown.
  const isPerfectMatch = job.match >= 100;

  return (
    <div className="space-y-3 pb-5 text-slate-800">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <PageBreadcrumb
          parentLabel="Jobs"
          to="/jobs"
          currentLabel={job.companyName}
        />
        <div className="flex items-center gap-2">
          {canWithdraw && (
            <button
              type="button"
              onClick={() => setIsWithdrawOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-600 transition hover:border-rose-300 hover:bg-rose-50"
            >
              <Undo2 size={14} />
              Withdraw Application
            </button>
          )}
          <button
            type="button"
            onClick={() => setSaved((value) => !value)}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-2 text-xs font-semibold ${saved ? "border-cyan-300 bg-cyan-50 text-cyan-600" : "border-slate-200 bg-white text-slate-700"}`}
          >
            <Bookmark size={14} fill={saved ? "currentColor" : "none"} />
            {saved ? "Saved" : "Save Job"}
          </button>
          <button
            type="button"
            aria-label="Share job"
            title="Share job"
            className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:border-cyan-300 hover:text-cyan-600"
          >
            <Share2 size={14} />
          </button>
        </div>
      </div>

      <section className="grid overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm lg:grid-cols-[minmax(0,1fr)_270px]">
        <div className="flex items-center gap-5 p-4 sm:p-6">
          <CompanyLogo job={job} large />
          <div className="min-w-0">
            <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
              {job.role}
            </h1>
            <p className="mt-1 text-sm text-slate-600">{job.companyName}</p>
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2">
              <DetailMeta icon={BriefcaseBusiness}>{formatJobType(jobRecord.jobType)}</DetailMeta>
              <DetailMeta icon={MapPin}>{job.location}</DetailMeta>
              <DetailMeta icon={FileText}>{job.ctc}</DetailMeta>
              {batches.length > 0 && (
                <DetailMeta icon={Clock3}>{batches.join(", ")} Batch</DetailMeta>
              )}
            </div>
            {jobRecord.eligibility.degrees?.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {jobRecord.eligibility.degrees.map((degree) => (
                  <span key={degree} className="inline-flex rounded bg-cyan-50 px-2 py-1 text-[10px] font-semibold text-cyan-600">
                    {degree}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
        <aside className="border-t border-slate-100 p-4 sm:p-6 lg:border-l lg:border-t-0">
          <p className="text-xs font-semibold text-slate-700">
            Application Deadline
          </p>
          <p className="mt-2 flex items-center gap-2 text-xs font-semibold text-slate-700">
            <CalendarDays size={15} className="text-slate-500" />
            {job.applyBy}
          </p>
          {withdrawn ? (
            <p className="mt-3 text-xs font-bold text-slate-500">
              You withdrew this application
            </p>
          ) : applied ? (
            <p className="mt-3 text-xs font-bold text-emerald-600">
              Applied on {formatDate(applicationDate!)}
            </p>
          ) : (
            job.daysLeft !== null && (
              <p className="mt-3 text-xs font-bold text-rose-500">
                {formatDaysLeft(job.daysLeft)}
              </p>
            )
          )}
          <button
            type="button"
            disabled={applied}
            onClick={() => setIsApplyOpen(true)}
            className={`mt-4 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-md bg-cyan-500 text-xs font-semibold text-white transition hover:bg-cyan-600 disabled:cursor-not-allowed ${withdrawn ? "disabled:bg-slate-400" : "disabled:bg-emerald-500"}`}
          >
            {withdrawn ? (
              "Withdrawn"
            ) : applied ? (
              <>
                <CheckCircle2 size={14} /> Applied
              </>
            ) : (
              "Apply Now"
            )}
          </button>
          <button
            type="button"
            onClick={() => setSaved((value) => !value)}
            className="mt-2 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-md border border-cyan-300 text-xs font-semibold text-cyan-600 hover:bg-cyan-50"
          >
            <Bookmark size={14} /> Save for Later
          </button>
        </aside>
      </section>

      {isPerfectMatch ? (
        <PastDrivesCard companyId={jobRecord.company.id} companyName={job.companyName} variant="card" />
      ) : (
        <AiPlacementInsights job={job} roleId={jobRecord.id} companyId={jobRecord.company.id} studentId={studentId} />
      )}

      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_275px]">
        <main className="space-y-3">
          {/* Selection process and skills share one card. */}
          <DetailCard>
            <SelectionProcess processes={jobRecord.selectionProcesses ?? []} />
            <div className="my-5 border-t border-slate-100" />
            <DetailSkills skills={jobRecord.skills ?? []} />
          </DetailCard>
          <AboutRole job={jobRecord} />
        </main>
        <aside className="space-y-3">
          <MatchCard data={matchQuery.data} isLoading={matchQuery.isLoading} isError={matchQuery.isError} onRetry={retryMatch} />
          {/* Below a 100% match the tips are part of the AI insights above. */}
          {isPerfectMatch && (
            <TipsCard tips={matchQuery.data?.tips} isLoading={matchQuery.isLoading} isError={matchQuery.isError} onRetry={retryMatch} />
          )}
          <ReviewsCard companyId={jobRecord.company.id} companyName={jobRecord.company.name} />
        </aside>
      </div>

      {isWithdrawOpen && application && (
        <WithdrawApplicationDialog
          applicationId={application.id}
          roleId={jobRecord.id}
          companyName={job.companyName}
          role={job.role}
          onClose={() => setIsWithdrawOpen(false)}
        />
      )}

      {isApplyOpen && (
        <ApplyJobDialog
          studentId={studentId}
          roleId={jobRecord.id}
          companyName={job.companyName}
          role={job.role}
          applyBy={jobRecord.applyBy}
          daysLeft={jobRecord.daysLeft}
          onApplied={setAppliedAt}
          onClose={() => setIsApplyOpen(false)}
        />
      )}
    </div>
  );
}
