import { useState, type ReactNode } from "react";
import {
  ArrowLeft,
  BadgeCheck,
  BookOpen,
  BriefcaseBusiness,
  Building2,
  ClipboardList,
  Code2,
  ExternalLink,
  FileText,
  GraduationCap,
  Mail,
  MapPin,
  Phone,
  SearchX,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { type RecruiterStudentResponse, useGetRecruiterStudentQuery } from "../../redux/api";
import { EmptyState, LoadingState } from "../feedback/DataStates";
import { PdfPreviewModal } from "../student/shared/PdfPreviewModal";
import { formatFileSize } from "../student/shared/pdfFile";
import { formatDate, formatDay, initialsOf } from "./recruiterFormat";
import { ApplicationStatusActions, ApplicationStatusBadge, RecruiterLoadError } from "./recruiterUi";

type Student = RecruiterStudentResponse["student"];

// A student who applied to the recruiter's company: details, qualifications, skills,
// projects, internships and resume, and their applications to this company.
export function RecruiterStudentProfile() {
  const { studentId = "" } = useParams();
  const { data, isLoading, isFetching, error, refetch } = useGetRecruiterStudentQuery(studentId, { skip: !studentId, refetchOnMountOrArgChange: true });

  if (isLoading) return <LoadingState label="Loading student profile..." />;
  if (!data) {
    const notFound = typeof error === "object" && error !== null && "status" in error && error.status === 404;
    return (
      <div className="space-y-4 pb-5">
        <BackButton />
        {notFound ? (
          <div className="rounded-xl border border-gray-200 bg-white shadow-sm">
            <EmptyState icon={SearchX} title="Student not found" description="You can only view students who applied to your company's job roles." />
          </div>
        ) : (
          <RecruiterLoadError error={error} fallback="We couldn't load this student. Please try again." onRetry={() => void refetch()} retrying={isFetching} />
        )}
      </div>
    );
  }

  const { student, applications } = data;
  const name = student.name || "Name not added";
  const academic = [student.degree, student.department?.name, student.batch && `${student.batch} Batch`].filter(Boolean).join(" · ");

  return (
    <div className="space-y-4 pb-5 text-slate-800">
      <BackButton />

      <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-cyan-100 text-xl font-bold text-cyan-600">{initialsOf(student.name)}</div>
          <div className="min-w-0">
            <h1 className="text-lg font-bold text-slate-900">{name}</h1>
            {academic && <p className="mt-1 text-xs text-slate-600">{academic}</p>}
            <div className="mt-2 flex flex-wrap gap-2">
              <Chip icon={FileText} text={`Reg. No. ${student.registrationNumber}`} />
              <Chip icon={Mail} text={student.email} href={`mailto:${student.email}`} />
              {student.phone && <Chip icon={Phone} text={student.phone} href={`tel:${student.phone}`} />}
              {student.location && <Chip icon={MapPin} text={student.location} />}
            </div>
          </div>
        </div>
      </section>

      <Card title="Applications to Your Company" icon={ClipboardList}>
        <ul className="divide-y divide-gray-100">
          {applications.map((application) => (
            <li key={application.id} className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0">
                <Link to={`/recruiter/roles/${application.role.id}`} className="text-sm font-semibold text-gray-900 hover:text-cyan-700">{application.role.jobRole}</Link>
                <p className="mt-0.5 text-[11px] text-gray-500">Drive on {formatDate(application.drive.driveDate)} · Applied {formatDay(application.appliedAt)} · Updated {formatDay(application.updatedAt)}</p>
                {application.status === "REJECTED" && application.rejectionReason && (
                  <p className="mt-1 text-[11px] text-rose-600">Reason: {application.rejectionReason}</p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <ApplicationStatusBadge status={application.status} />
                <ApplicationStatusActions applicationId={application.id} status={application.status} studentName={name} jobRole={application.role.jobRole} />
              </div>
            </li>
          ))}
        </ul>
      </Card>

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <Card title="Academic Details" icon={GraduationCap}>
          <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
            <Detail label="Degree" value={student.degree} />
            <Detail label="Department" value={student.department?.name} />
            <Detail label="Batch (Graduation Year)" value={student.batch} />
            <Detail label="CGPA" value={student.cgpa} />
            <Detail label="Backlogs" value={student.backlogs} />
            <Detail label="Registration No." value={student.registrationNumber} />
          </dl>
        </Card>
        <ResumeCard student={student} />
      </div>

      <Card title="Skills" icon={Sparkles}>
        {student.skills.length === 0 ? (
          <Empty text="No skills added." />
        ) : (
          <div className="flex flex-wrap gap-2">
            {student.skills.map((skill) => (
              <span key={skill.id} className="rounded-full border border-cyan-100 bg-cyan-50 px-3 py-1 text-[11px] font-medium text-cyan-700">{skill.skill}</span>
            ))}
          </div>
        )}
      </Card>

      <div className="grid items-start gap-4 xl:grid-cols-2">
        <Card title="Projects" icon={Code2}>
          {student.projects.length === 0 ? (
            <Empty text="No projects added." />
          ) : (
            <ul className="space-y-3">
              {student.projects.map((project) => (
                <li key={project.id} className="rounded-lg border border-gray-100 bg-gray-50/60 p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-xs font-semibold text-gray-900">{project.title}</p>
                    <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-medium text-gray-500 ring-1 ring-gray-200">{project.projectType}</span>
                  </div>
                  <p className="mt-1.5 whitespace-pre-line text-[11px] leading-5 text-gray-600">{project.description}</p>
                  {project.technologies.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {project.technologies.map((technology) => (
                        <span key={technology.id} className="rounded-md bg-white px-2 py-0.5 text-[10px] font-medium text-gray-600 ring-1 ring-gray-200">{technology.skill}</span>
                      ))}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Internships" icon={BriefcaseBusiness}>
          {student.internships.length === 0 ? (
            <Empty text="No internships added." />
          ) : (
            <ul className="space-y-3">
              {student.internships.map((internship) => (
                <li key={internship.id} className="rounded-lg border border-gray-100 bg-gray-50/60 p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-xs font-semibold text-gray-900">{internship.title}</p>
                    {internship.isVerified && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-600"><BadgeCheck size={11} />Verified</span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] text-gray-500">
                    <Building2 size={11} className="mr-1 inline" />{internship.companyName} · {formatDate(internship.startDate)} – {internship.endDate ? formatDate(internship.endDate) : "Present"}
                  </p>
                  <p className="mt-1.5 whitespace-pre-line text-[11px] leading-5 text-gray-600">{internship.description}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

function BackButton() {
  const navigate = useNavigate();
  return (
    <button
      type="button"
      // Back to the applicant list (or wherever the profile was opened from).
      onClick={() => (window.history.state?.idx > 0 ? navigate(-1) : navigate("/recruiter/drives"))}
      className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-600 hover:text-cyan-700"
    >
      <ArrowLeft size={15} /> Back
    </button>
  );
}

function Card({ title, icon: Icon, children }: { title: string; icon: LucideIcon; children: ReactNode }) {
  return (
    <section className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="mb-4 flex items-center gap-2">
        <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyan-50 text-cyan-600"><Icon size={15} /></span>
        <h2 className="text-sm font-bold text-gray-900">{title}</h2>
      </div>
      {children}
    </section>
  );
}

function Chip({ icon: Icon, text, href }: { icon: LucideIcon; text: string; href?: string }) {
  const className = "inline-flex max-w-full items-center gap-1.5 rounded-full border border-gray-200 bg-gray-50 px-2.5 py-1 text-[11px] font-medium text-gray-600";
  const content = <><Icon size={12} className="shrink-0 text-cyan-600" /><span className="truncate">{text}</span></>;
  return href ? <a href={href} className={`${className} hover:border-cyan-200 hover:text-cyan-700`}>{content}</a> : <span className={className}>{content}</span>;
}

function Detail({ label, value }: { label: string; value: string | number | null | undefined }) {
  return (
    <div>
      <dt className="text-[10px] font-medium uppercase tracking-wide text-gray-400">{label}</dt>
      <dd className="mt-1 text-sm font-semibold text-gray-900">{value === null || value === undefined || value === "" ? "—" : value}</dd>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="rounded-lg bg-gray-50 p-3 text-center text-xs text-gray-500">{text}</p>;
}

function ResumeCard({ student }: { student: Student }) {
  const [isOpen, setIsOpen] = useState(false);
  const { resume } = student;
  const fileName = resume?.fileName || "Resume";

  return (
    <Card title="Resume" icon={BookOpen}>
      {!resume ? (
        <Empty text="No resume uploaded." />
      ) : (
        <div className="space-y-3">
          <div className="flex items-center gap-3 rounded-lg border border-gray-100 bg-gray-50/60 p-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-rose-50 text-rose-500"><FileText size={18} /></span>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-gray-900">{fileName}</p>
              <p className="text-[10px] text-gray-500">{[resume.fileSize ? formatFileSize(resume.fileSize) : "", `Updated ${formatDay(resume.updatedAt)}`].filter(Boolean).join(" · ")}</p>
            </div>
          </div>
          {resume.uploaded ? (
            <button type="button" onClick={() => setIsOpen(true)} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-600">
              <FileText size={14} /> View Resume
            </button>
          ) : !/^https?:\/\//i.test(resume.url) ? (
            <Empty text="The resume link is not a web address." />
          ) : (
            <a href={resume.url} target="_blank" rel="noopener noreferrer" className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-600">
              <ExternalLink size={14} /> Open Resume Link
            </a>
          )}
        </div>
      )}
      {isOpen && resume && (
        <PdfPreviewModal source={{ type: "stored", url: resume.url }} fileName={fileName} noun="resume" onClose={() => setIsOpen(false)} />
      )}
    </Card>
  );
}
