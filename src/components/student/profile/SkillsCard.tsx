import type { ProfileData } from "../shared/types";
import { ProfileSection } from "../shared/ProfileSection";
import { CheckCircle2 } from "lucide-react";
import { AddSectionButton } from "./AddSectionButton";

/** `onAdd` shows an "Add Skill" button (the student's own profile only). */
export function SkillsCard({ profile, onAdd }: { profile: ProfileData; onAdd?: () => void }) {
  return (
    <ProfileSection
      title="Skills"
      icon={CheckCircle2}
      action={
        <div className="flex flex-wrap items-center justify-end gap-2">
          <span className="text-[10px] font-medium text-slate-500">{profile.skillsList.length} skills added</span>
          {onAdd && <AddSectionButton label="Add Skill" onClick={onAdd} />}
        </div>
      }
    >
      <div className="flex flex-wrap gap-2">
        {profile.skillsList.map((skill) => (
          <span key={skill} className="rounded-md bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-600">
            {skill}
          </span>
        ))}
        {profile.skillsList.length === 0 && <p className="text-[11px] text-slate-500">No skills added yet.</p>}
      </div>
    </ProfileSection>
  );
}
