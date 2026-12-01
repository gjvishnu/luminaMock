import type { ApplicationStudentSummary } from "../../../redux/api";
import { ApplicationsList } from "../applications/StudentApplications";
import { PageHeader } from "../shared/PageHeader";
import { ArrowLeft } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";

function getInitials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("");
}

// The student's details above their applications, from GET /api/applications (`student`).
function StudentHeader({ student }: { student: ApplicationStudentSummary }) {
  const name = student.name?.trim() || student.email;
  const subtitle = [student.degree?.degreeName, student.semester ? `Semester ${student.semester}` : null]
    .filter(Boolean)
    .join(" · ");

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-cyan-100 text-lg font-bold text-cyan-600">
          {getInitials(name)}
        </div>

        <div className="min-w-0">
          <h2 className="truncate text-base font-bold text-slate-900 sm:text-lg">{name}</h2>
          <p className="mt-1 text-xs text-slate-500">{subtitle || student.email}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <span className="rounded-md bg-slate-50 px-2.5 py-1.5 text-[10px] font-semibold text-slate-600">
              Reg. No. {student.registrationNumber}
            </span>
            {student.department && (
              <span className="rounded-md bg-cyan-50 px-2.5 py-1.5 text-[10px] font-semibold text-cyan-600">
                {student.department.name}
              </span>
            )}
            {student.batch && (
              <span className="rounded-md bg-emerald-50 px-2.5 py-1.5 text-[10px] font-semibold text-emerald-600">
                {student.batch} Batch
              </span>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

/** Admin / placement officer view of one student's applications: /students/:studentId/applications */
export function StudentApplicationDetails() {
  const navigate = useNavigate();
  const { studentId } = useParams<{ studentId: string }>();

  return (
    <div className="space-y-4 pb-5 text-slate-800">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <button
            type="button"
            onClick={() => navigate("/students")}
            title="Back to students list"
            className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-600 transition hover:text-cyan-700"
          >
            <ArrowLeft size={15} />
            Back to Students
          </button>

          <PageHeader
            title="Application Details"
            description="View placement applications submitted by this student."
          />
        </div>
      </div>

      {studentId ? (
        <ApplicationsList
          studentId={studentId}
          audience="officer"
          renderHeader={(student) => <StudentHeader student={student} />}
        />
      ) : (
        <p className="text-xs text-slate-500">No student selected.</p>
      )}
    </div>
  );
}
