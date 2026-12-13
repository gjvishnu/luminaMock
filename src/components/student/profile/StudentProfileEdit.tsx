import { BriefcaseBusiness, Eye, GraduationCap, Info } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { type SkillRecord, useGetSkillsQuery } from "../../../redux/api";
import { getCatalogRecordId, mergeCatalog } from "../../formHelpers";
import { PageHeader } from "../shared/PageHeader";
import { BasicDetailsEditor } from "./BasicDetailsEditor";
import { InternshipsEditor } from "./InternshipsEditor";
import { ProfileGroup } from "./ProfileGroup";
import { ProfileLoadError, ProfileLoading } from "./ProfileStatus";
import { ProjectsEditor } from "./ProjectsEditor";
import { ResumeCard } from "./ResumeCard";
import { SkillsEditor } from "./SkillsEditor";
import { useStudentProfileData } from "./useStudentProfileData";

type ProfileResult = NonNullable<ReturnType<typeof useStudentProfileData>["result"]>;

/** Sections the profile page's "Add" buttons open: /profile/edit?add=<section>. */
const ADD_SECTIONS = ["skills", "internships", "projects"] as const;
type AddSection = (typeof ADD_SECTIONS)[number];
const sectionId = (section: AddSection) => `profile-edit-${section}`;

export function StudentProfileEdit() {
  const data = useStudentProfileData();
  const [searchParams, setSearchParams] = useSearchParams();
  // Read here, not in the form: the form is remounted when the profile reloads.
  const [addSection] = useState(() => ADD_SECTIONS.find((section) => section === searchParams.get("add")) ?? null);

  // Drop ?add so a reload does not add another empty row.
  useEffect(() => {
    if (searchParams.has("add")) setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);

  if (data.isLoading) return <ProfileLoading />;
  if (data.errorMessage || !data.result) return <ProfileLoadError message={data.errorMessage} onRetry={data.refetch} />;

  return <ProfileEditForm data={data.result} addSection={addSection} />;
}

function ProfileEditForm({ data, addSection }: { data: ProfileResult; addSection: AddSection | null }) {
  const navigate = useNavigate();
  const skillsQuery = useGetSkillsQuery();
  const [studentId, setStudentId] = useState(data.student?.id ?? null);
  const [draftProfile, setDraftProfile] = useState(data.profile);
  const [notice, setNotice] = useState("");
  const [createdSkills, setCreatedSkills] = useState<SkillRecord[]>([]);

  // Scroll to the section the profile page's "Add" button was for.
  useEffect(() => {
    if (addSection) document.getElementById(sectionId(addSection))?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [addSection]);

  const skillOptions = useMemo(() => {
    const active = (skillsQuery.data ?? []).filter((skill) => skill.status !== "INACTIVE");
    const selected = [...data.skills, ...data.projects.flatMap((project) => project.technologies), ...createdSkills];
    return mergeCatalog(active, selected).filter((skill) => getCatalogRecordId(skill));
  }, [createdSkills, data.projects, data.skills, skillsQuery.data]);

  const handleSkillCreated = (skill: SkillRecord) => setCreatedSkills((current) => [...current, skill]);

  return (
    <div className="space-y-4 pb-5 text-slate-800">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <PageHeader
          title="Placement Profile"
          description="Build a stronger profile with the skills, experience, and documents recruiters look for."
        />
        <button
          type="button"
          onClick={() => navigate("/profile")}
          className="inline-flex items-center gap-1.5 self-start rounded-lg border border-cyan-300 bg-white px-3.5 py-2 text-xs font-semibold text-cyan-600 shadow-sm transition hover:bg-cyan-50 sm:self-auto"
        >
          <Eye size={15} /> Preview Profile
        </button>
      </div>

      {notice && (
        <p role="status" className="rounded-lg border border-cyan-100 bg-cyan-50 px-3 py-2 text-xs font-medium text-cyan-700">
          {notice}
        </p>
      )}

      <div className="flex items-center gap-2 rounded-xl border border-cyan-100 bg-cyan-50/80 px-4 py-3 text-xs font-medium text-cyan-700 shadow-sm">
        <Info size={16} className="shrink-0 text-cyan-500" />
        Each section saves on its own. Your resume is saved as soon as you upload it.
      </div>

      <ProfileGroup
        title="Basic Information & Academic Performance"
        description="Keep your personal details and academic progress current for placement eligibility."
        icon={GraduationCap}
        badge="Editing enabled"
      >
        <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <BasicDetailsEditor
            userUuid={data.user.userUuid}
            email={data.user.email}
            student={data.student}
            studentId={studentId}
            departments={data.departments}
            degrees={data.degrees}
            onCreated={setStudentId}
          />
          <ResumeCard
            profile={draftProfile}
            onProfileChange={setDraftProfile}
            studentId={studentId}
            isEditing
            onNotice={setNotice}
          />
        </div>
      </ProfileGroup>

      <ProfileGroup
        title="Placement Profile"
        description="Build a stronger profile with the skills, experience, and documents recruiters look for."
        icon={BriefcaseBusiness}
      >
        <div className="grid items-stretch gap-4 xl:grid-cols-2">
          <div className="flex min-w-0 flex-col gap-4">
            <div id={sectionId("skills")} className="scroll-mt-24">
              <SkillsEditor
                initialSkills={data.skills}
                studentId={studentId}
                options={skillOptions}
                isLoadingOptions={skillsQuery.isLoading}
                onSkillCreated={handleSkillCreated}
              />
            </div>
            <div id={sectionId("internships")} className="scroll-mt-24">
              <InternshipsEditor
                initialInternships={data.internships}
                studentId={studentId}
                startWithNewRow={addSection === "internships"}
              />
            </div>
          </div>
          <div id={sectionId("projects")} className="min-w-0 scroll-mt-24">
            <ProjectsEditor
              initialProjects={data.projects}
              studentId={studentId}
              skillOptions={skillOptions}
              isLoadingSkills={skillsQuery.isLoading}
              onSkillCreated={handleSkillCreated}
              startWithNewRow={addSection === "projects"}
            />
          </div>
        </div>
      </ProfileGroup>
    </div>
  );
}
