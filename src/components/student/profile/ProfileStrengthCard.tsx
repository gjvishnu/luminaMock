import type { ProfileData } from "../shared/types";
import { getPlacementReadiness, getProfileCompletion } from "../shared/helpers";
import { ProfileChecklist } from "./ProfileChecklist";
import { ProfileProgressRing } from "./ProfileProgressRing";
import { ChevronRight, Gauge } from "lucide-react";

// The order the checklist is shown in. Every item counts towards profile completion;
// all but Personal Details also count towards placement readiness.
const CHECKLIST_ORDER = ["Personal Details", "CGPA", "Resume", "Skills", "Projects", "Internships"];

function getReadinessMessage(score: number) {
  if (score >= 80) return { text: "Ready for placement drives.", tone: "text-emerald-600" };
  if (score >= 50) return { text: "Almost ready: finish the remaining items.", tone: "text-amber-600" };
  return { text: "Not ready yet: complete the items below.", tone: "text-amber-600" };
}

/**
 * Profile completion and placement readiness in one card, with one shared checklist.
 * Used on the student's own profile and on the Student Details page for admins and
 * placement officers. `onComplete` shows the "Complete Profile" button (the student only);
 * `emptyMessage` replaces the readiness score, for a student who has no details yet.
 */
export function ProfileStrengthCard({
  profile,
  onComplete,
  emptyMessage,
}: {
  profile: ProfileData;
  onComplete?: () => void;
  emptyMessage?: string;
}) {
  const completion = getProfileCompletion(profile);
  const readinessScore = emptyMessage ? 0 : getPlacementReadiness(profile).score;
  const message = emptyMessage ? { text: emptyMessage, tone: "text-slate-500" } : getReadinessMessage(readinessScore);

  const checklist = completion.checklistItems
    .map((item) => (item.label === "Internship Details" ? { ...item, label: "Internships" } : item))
    .sort((a, b) => CHECKLIST_ORDER.indexOf(a.label) - CHECKLIST_ORDER.indexOf(b.label));

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-800">Profile Strength</h2>
          <p className="mt-1 text-[10px] text-slate-500">Profile completion and readiness for placement drives.</p>
        </div>
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cyan-50 text-cyan-600">
          <Gauge size={16} />
        </span>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[auto_minmax(0,1fr)] lg:items-center lg:gap-8">
        <div className="flex flex-wrap justify-center gap-6 sm:gap-10 lg:justify-start">
          <div className="flex flex-col items-center gap-2">
            <ProfileProgressRing value={completion.percentage} label="Profile completion" />
            <span className="text-[11px] font-semibold text-slate-700">Profile completion</span>
          </div>
          <div className="flex flex-col items-center gap-2">
            <ProfileProgressRing value={readinessScore} label="Placement readiness" caption="ready" color="#45c484" />
            <span className="text-[11px] font-semibold text-slate-700">Placement readiness</span>
          </div>
        </div>

        <div className="min-w-0 border-t border-slate-100 pt-4 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
          <p className={`text-xs font-semibold ${message.tone}`}>{message.text}</p>
          <div className="mt-3">
            <ProfileChecklist items={checklist} />
          </div>
          {onComplete && (
            <button
              type="button"
              onClick={onComplete}
              className="mt-4 inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-cyan-500 px-3 text-xs font-semibold text-white shadow-sm transition hover:bg-cyan-600"
            >
              Complete Profile
              <ChevronRight size={14} />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
