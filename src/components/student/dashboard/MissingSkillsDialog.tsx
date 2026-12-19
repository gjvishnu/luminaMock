import { useEffect } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, Target, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import type { MissingSkill } from "../../../redux/api";

/**
 * "Show missed skills" on Lumina's AI Insights: every skill the active jobs ask for that is not
 * on the student's profile, with the jobs that ask for it.
 */
export function MissingSkillsDialog({ skills, onClose }: { skills: MissingSkill[]; onClose: () => void }) {
  const navigate = useNavigate();

  // Close on Escape and lock background scroll while open.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[2px]" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="missing-skills-title"
        onClick={(event) => event.stopPropagation()}
        className="relative flex max-h-[85vh] w-full max-w-lg flex-col rounded-xl border border-slate-200 bg-white text-slate-800 shadow-xl"
      >
        <div className="flex items-start gap-3 border-b border-slate-100 p-5 pr-12">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-rose-50 text-rose-500">
            <Target size={18} />
          </span>
          <div className="min-w-0">
            <h2 id="missing-skills-title" className="text-base font-bold text-slate-900">
              Missed skills <span className="font-semibold text-slate-500">({skills.length})</span>
            </h2>
            <p className="mt-0.5 text-xs leading-5 text-slate-500">Active jobs ask for these, but they aren&apos;t in your profile skills.</p>
          </div>
          <button
            type="button"
            aria-label="Close"
            autoFocus
            onClick={onClose}
            className="absolute right-3 top-3 flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-slate-500 hover:bg-slate-50 hover:text-slate-700"
          >
            <X size={16} />
          </button>
        </div>

        <ul className="min-h-0 flex-1 divide-y divide-slate-100 overflow-y-auto px-5">
          {skills.map((skill) => (
            <li key={skill.id} className="py-3.5">
              <div className="flex items-baseline justify-between gap-3">
                <p className="min-w-0 break-words text-sm font-semibold text-slate-900">{skill.name}</p>
                <span className="shrink-0 text-xs font-semibold text-rose-600">
                  {skill.jobs} {skill.jobs === 1 ? "job" : "jobs"}
                </span>
              </div>
              {skill.roles.length > 0 && (
                <ul className="mt-1 space-y-0.5 text-xs leading-5 text-slate-600">
                  {skill.roles.map(({ jobRole, company }, index) => (
                    <li key={index} className="break-words">
                      {jobRole} · {company}
                    </li>
                  ))}
                </ul>
              )}
              {skill.inProject && (
                <p className="mt-1 text-xs font-medium leading-5 text-emerald-700">You already used it in a project. Add it to your profile skills.</p>
              )}
            </li>
          ))}
        </ul>

        <div className="flex justify-end border-t border-slate-100 px-5 py-3.5">
          <button
            type="button"
            onClick={() => navigate("/profile/edit")}
            className="inline-flex cursor-pointer items-center gap-1 rounded-md bg-cyan-50 px-3 py-2 text-xs font-semibold text-cyan-700 transition hover:bg-cyan-100"
          >
            Update my skills <ArrowRight size={13} />
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
