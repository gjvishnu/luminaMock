import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Biohazard,
  Bomb,
  Radiation,
  Skull,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  ClipboardList,
  GraduationCap,
  Layers,
  LoaderCircle,
  Lock,
  Trash2,
  TriangleAlert,
  UserRound,
  Users,
  Wrench,
  X,
} from "lucide-react";
import { useUserRole } from "../context/useUserRole";
import { useAppDispatch } from "../redux";
import { authApi, useDetonateEverythingMutation, useDetonateMutation, type DetonateResponse, type DetonatorTarget } from "../redux/api";
import { clearCredentials, SESSION_EXPIRED_STORAGE_KEY } from "../redux/authSlice";
import { resetRole } from "../redux/roleSlice";
import { getErrorMessage } from "./feedback/errorMessage";

type Target = {
  key: string;
  title: string;
  description: string;
  icon: typeof Bomb;
} & (
  | {
      /** The detonator API for this table. Leave out until the backend has one: the card is then disabled. */
      api: DetonatorTarget;
      /** What the confirmation lists as deleted or changed. */
      effects: string[];
      /** One line naming what was deleted, from the API's counts. */
      summary: (deleted: Record<string, number>) => string;
    }
  | { api?: undefined }
);

type ReadyTarget = Extract<Target, { api: DetonatorTarget }>;

const n = (deleted: Record<string, number>, key: string) => deleted[key] ?? 0;

const targets: Target[] = [
  {
    key: "drives",
    api: "drives",
    title: "Campus Drives",
    description: "Deletes every campus drive, with all their job roles and every student application to them. Companies are kept.",
    icon: CalendarDays,
    effects: ["every campus drive", "all their job roles", "every student application to those roles"],
    summary: (d) => `Deleted ${n(d, "drives")} drives, ${n(d, "roles")} job roles and ${n(d, "applications")} applications.`,
  },
  {
    key: "jobs",
    api: "jobs",
    title: "Jobs",
    description: "Deletes every job (drive role) and every application to them. The drives are kept, with no jobs.",
    icon: BriefcaseBusiness,
    effects: ["every job (drive role) in every drive", "every student application to those jobs", "the drives are kept, with no jobs"],
    summary: (d) => `Deleted ${n(d, "jobs")} jobs and ${n(d, "applications")} applications.`,
  },
  {
    key: "applications",
    api: "applications",
    title: "Applications",
    description: "Deletes every job application from every student. Students, drives and jobs are kept.",
    icon: ClipboardList,
    effects: ["every job application from every student", "students, drives and jobs are kept"],
    summary: (d) => `Deleted ${n(d, "applications")} applications.`,
  },
  {
    key: "companies",
    api: "companies",
    title: "Companies",
    description: "Deletes every company. Their campus drives go too, with all jobs and applications.",
    icon: Building2,
    effects: ["every company", "every campus drive (a company can't be deleted while it has drives)", "all their jobs", "every student application to those jobs"],
    summary: (d) => `Deleted ${n(d, "companies")} companies, ${n(d, "drives")} drives, ${n(d, "jobs")} jobs and ${n(d, "applications")} applications.`,
  },
  {
    key: "students",
    api: "students",
    title: "Students",
    description: "Deletes every student and their login account, with their skills, projects, internships, resumes and applications.",
    icon: UserRound,
    effects: [
      "every student record",
      "every student login account",
      "their skills, projects, internships and resumes",
      "every job application",
    ],
    summary: (d) => `Deleted ${n(d, "students")} students, ${n(d, "accounts")} student accounts and ${n(d, "applications")} applications.`,
  },
  {
    key: "users",
    api: "users",
    title: "Users",
    description: "Deletes every user account except admins: students (with all their data), placement officers and recruiters.",
    icon: Users,
    effects: [
      "every student account, with all their student data and applications",
      "every placement officer account",
      "every recruiter account",
      "admin accounts are kept, so you can still log in",
    ],
    summary: (d) => `Deleted ${n(d, "users")} users: ${n(d, "students")} students, ${n(d, "placementOfficers")} placement officers and ${n(d, "recruiters")} recruiters.`,
  },
  {
    key: "degrees",
    api: "degrees",
    title: "Degrees",
    description: "Deletes every degree. Students are kept, but their degree is cleared.",
    icon: GraduationCap,
    effects: ["every degree", "the degree on every student profile (students are kept)"],
    summary: (d) => `Deleted ${n(d, "degrees")} degrees and cleared the degree of ${n(d, "studentsCleared")} students.`,
  },
  {
    key: "departments",
    api: "departments",
    title: "Departments",
    description: "Deletes every department. Students are kept, but their department is cleared; drive roles lose their department rules.",
    icon: Layers,
    effects: [
      "every department",
      "the department on every student profile (students are kept)",
      "the department rules on every drive role (roles are kept)",
    ],
    summary: (d) => `Deleted ${n(d, "departments")} departments, cleared the department of ${n(d, "studentsCleared")} students and removed ${n(d, "driveRoleLinks")} drive role department rules.`,
  },
  {
    key: "skills",
    api: "skills",
    title: "Skills",
    description: "Deletes every skill, and removes it from student profiles, projects and drive roles.",
    icon: Wrench,
    effects: [
      "every skill",
      "the skills on every student profile",
      "the technologies on every project (projects are kept)",
      "the required skills on every drive role (roles are kept)",
    ],
    summary: (d) => `Deleted ${n(d, "skills")} skills and removed ${n(d, "studentSkillLinks")} student skills, ${n(d, "projectLinks")} project technologies and ${n(d, "driveRoleLinks")} drive role skills.`,
  },
];

const CONFIRM_WORD = "DELETE";
const CONFIRM_EVERYTHING = "DELETE EVERYTHING";
const DEFAULT_ADMIN_EMAIL = "admin@lm.com";

/** Black and red warning stripes, used as the OG Detonator's frame. */
const hazardStripes = "repeating-linear-gradient(-45deg, #dc2626 0 14px, #0a0a0a 14px 28px)";

export const Detonator = () => {
  const { role } = useUserRole();
  const [confirmTarget, setConfirmTarget] = useState<ReadyTarget | null>(null);
  const [confirmEverything, setConfirmEverything] = useState(false);
  const [result, setResult] = useState<{ target: ReadyTarget; response: DetonateResponse } | null>(null);

  if (role !== "admin") {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center p-6 text-center">
        <Lock size={28} className="text-slate-400" />
        <p className="mt-3 text-sm font-semibold text-slate-700">Only admins can use the Detonator.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
          <Bomb size={22} className="text-rose-500" /> Detonator
        </h1>
        <p className="mt-1 text-xs text-slate-500">Wipe whole tables to reset test data.</p>
      </div>

      <section className="rounded-2xl p-1.5 shadow-lg shadow-red-900/30" style={{ backgroundImage: hazardStripes }} aria-labelledby="og-detonator-title">
        <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-red-950 via-red-900 to-red-700 p-5 text-white sm:p-6">
          <Skull aria-hidden size={180} strokeWidth={1.2} className="pointer-events-none absolute -right-6 -top-6 text-red-500/15" />
          <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-4">
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-red-400 bg-black/40 text-red-300 shadow-[0_0_24px_rgba(248,113,113,0.55)]">
                <Skull size={30} strokeWidth={1.8} />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-black uppercase tracking-[0.3em] text-red-300">The OG Detonator</p>
                <h2 id="og-detonator-title" className="mt-1 text-lg font-black uppercase tracking-wide sm:text-xl">Detonate everything</h2>
                <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-red-100">
                  Deletes <span className="font-bold text-white">every record in every table</span>: users, students, drives, jobs, applications, companies, degrees, departments and skills. Lumina goes back to a fresh install with only the default admin account, and everyone is logged out, including you.
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-red-300" aria-hidden>
                  {[Skull, Radiation, TriangleAlert, Biohazard, Skull].map((Icon, index) => (
                    <span key={index} className="flex h-7 w-7 items-center justify-center rounded-md border border-red-400/40 bg-black/30">
                      <Icon size={15} />
                    </span>
                  ))}
                  <span className="ml-1 rounded-md border border-red-400/40 bg-black/30 px-2 py-1 text-[10px] font-black uppercase tracking-widest text-red-200">No undo</span>
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setConfirmEverything(true)}
              className="inline-flex h-12 w-full shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg border-2 border-red-300 bg-red-600 px-5 text-xs font-black uppercase tracking-wider text-white sm:text-sm lg:w-auto shadow-[0_0_28px_rgba(239,68,68,0.65)] transition hover:bg-red-500 hover:shadow-[0_0_40px_rgba(248,113,113,0.85)] focus:outline-none focus-visible:ring-4 focus-visible:ring-red-300/60"
            >
              <Skull size={18} /> Detonate everything <Skull size={18} />
            </button>
          </div>
        </div>
      </section>

      <div className="flex gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs leading-relaxed text-rose-800">
        <TriangleAlert size={16} className="mt-0.5 shrink-0 text-rose-500" />
        <span>Everything here is permanent. Deleted records cannot be restored, so back up the database before using it on data you care about.</span>
      </div>

      <h2 className="pt-2 text-xs font-bold uppercase tracking-wide text-slate-500">Single tables</h2>

      {result && (
        <div className="flex items-start justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800" role="status">
          <span>
            <span className="font-semibold">{result.response.message}.</span> {result.target.summary(result.response.deleted)}
          </span>
          <button type="button" aria-label="Dismiss" onClick={() => setResult(null)} className="text-emerald-600 hover:text-emerald-800">
            <X size={14} />
          </button>
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {targets.map((target) => {
          const Icon = target.icon;
          const enabled = target.api !== undefined;
          return (
            <section key={target.key} className={`flex flex-col rounded-lg border bg-white p-4 shadow-sm ${enabled ? "border-slate-200" : "border-slate-100"}`}>
              <div className="flex items-center justify-between gap-2">
                <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${enabled ? "bg-rose-50 text-rose-500" : "bg-slate-100 text-slate-400"}`}>
                  <Icon size={18} />
                </span>
                {!enabled && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">Coming soon</span>}
              </div>
              <h2 className={`mt-3 text-sm font-bold ${enabled ? "text-slate-800" : "text-slate-400"}`}>{target.title}</h2>
              <p className={`mt-1 flex-1 text-xs leading-relaxed ${enabled ? "text-slate-600" : "text-slate-400"}`}>{target.description}</p>
              <button
                type="button"
                disabled={!enabled}
                onClick={() => { if (target.api !== undefined) setConfirmTarget(target); }}
                className="mt-4 inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-rose-500 px-3 text-xs font-semibold text-white shadow-sm transition hover:bg-rose-600 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-400 disabled:shadow-none"
              >
                <Trash2 size={14} /> Delete all {target.title.toLowerCase()}
              </button>
            </section>
          );
        })}
      </div>

      {confirmTarget && (
        <DetonateDialog
          key={confirmTarget.key}
          target={confirmTarget}
          onClose={() => setConfirmTarget(null)}
          onDone={(response) => {
            setResult({ target: confirmTarget, response });
            setConfirmTarget(null);
          }}
        />
      )}

      {confirmEverything && <DetonateEverythingDialog onClose={() => setConfirmEverything(false)} />}
    </div>
  );
};

/** Escape closes a dialog, unless it is busy. */
function useEscapeToClose(onClose: () => void, busy: boolean) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [busy, onClose]);
}

function DetonateEverythingDialog({ onClose }: { onClose: () => void }) {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [detonateEverything, { isLoading }] = useDetonateEverythingMutation();
  const confirmed = typed.trim() === CONFIRM_EVERYTHING;
  useEscapeToClose(onClose, isLoading);

  const handleConfirm = async () => {
    if (!confirmed || isLoading) return;
    setError(null);
    try {
      const { deleted } = await detonateEverything().unwrap();
      // Every login is gone, this one too: log out and say why on the login page.
      window.sessionStorage.setItem(
        SESSION_EXPIRED_STORAGE_KEY,
        `Lumina was reset to a fresh install (${deleted.records ?? 0} records deleted). Log in with the default admin account, ${DEFAULT_ADMIN_EMAIL}.`,
      );
      dispatch(clearCredentials());
      dispatch(resetRole());
      dispatch(authApi.util.resetApiState());
      navigate("/login", { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, "Could not reset Lumina. Nothing was deleted. Try again."));
    }
  };

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/70 p-4"
      role="presentation"
      onMouseDown={(event) => { if (event.target === event.currentTarget && !isLoading) onClose(); }}
    >
      <div className="w-full max-w-md rounded-2xl p-1.5 shadow-2xl" style={{ backgroundImage: hazardStripes }}>
        <div className="rounded-xl bg-gradient-to-b from-red-950 to-red-900 p-5 text-white" role="dialog" aria-modal="true" aria-labelledby="detonate-everything-title">
          <div className="flex flex-col items-center text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-red-400 bg-black/40 text-red-300 shadow-[0_0_24px_rgba(248,113,113,0.55)]">
              <Skull size={30} strokeWidth={1.8} />
            </span>
            <h2 id="detonate-everything-title" className="mt-3 text-base font-black uppercase tracking-wide">Detonate everything?</h2>
            <p className="mt-1 text-xs text-red-200">This wipes the whole database. There is no undo.</p>
          </div>

          <ul className="mt-4 space-y-1.5 rounded-lg border border-red-400/30 bg-black/30 p-3 text-xs leading-5 text-red-100">
            {[
              "Every record in every table is deleted",
              "Every account is deleted, admins included, then the default admin is created again",
              "Everyone is logged out, including you",
            ].map((line) => (
              <li key={line} className="flex gap-2">
                <TriangleAlert size={14} className="mt-0.5 shrink-0 text-red-400" />
                {line}
              </li>
            ))}
          </ul>

          <label htmlFor="detonate-everything-confirm" className="mt-4 block text-[11px] font-semibold text-red-100">
            Type <span className="font-mono font-bold text-white">{CONFIRM_EVERYTHING}</span> to confirm
          </label>
          <input
            id="detonate-everything-confirm"
            autoFocus
            autoComplete="off"
            value={typed}
            disabled={isLoading}
            onChange={(event) => setTyped(event.target.value)}
            onKeyDown={(event) => { if (event.key === "Enter") void handleConfirm(); }}
            className="mt-1.5 h-10 w-full rounded-md border border-red-400/50 bg-black/40 px-3 font-mono text-sm text-white outline-none transition placeholder:text-red-300/40 focus:border-red-300 focus:ring-2 focus:ring-red-400/40"
            placeholder={CONFIRM_EVERYTHING}
          />

          {error && <p className="mt-2 rounded-md bg-black/40 px-2.5 py-1.5 text-[11px] font-semibold text-red-200">{error}</p>}

          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button type="button" disabled={isLoading} onClick={onClose} className="h-10 rounded-md border border-red-300/40 px-4 text-xs font-semibold text-red-100 transition hover:bg-white/10 disabled:opacity-50">
              Cancel
            </button>
            <button
              type="button"
              disabled={!confirmed || isLoading}
              onClick={() => void handleConfirm()}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-md border-2 border-red-300 bg-red-600 px-4 text-xs font-black uppercase tracking-wider text-white shadow-[0_0_20px_rgba(239,68,68,0.6)] transition hover:bg-red-500 disabled:cursor-not-allowed disabled:border-red-400/30 disabled:bg-red-900 disabled:text-red-300/60 disabled:shadow-none"
            >
              {isLoading ? <LoaderCircle size={14} className="animate-spin" /> : <Skull size={14} />}
              {isLoading ? "Detonating…" : "Detonate everything"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function DetonateDialog({ target, onClose, onDone }: { target: ReadyTarget; onClose: () => void; onDone: (response: DetonateResponse) => void }) {
  const [typed, setTyped] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [detonate, { isLoading }] = useDetonateMutation();
  const confirmed = typed.trim() === CONFIRM_WORD;
  const name = target.title.toLowerCase();
  useEscapeToClose(onClose, isLoading);

  const handleConfirm = async () => {
    if (!confirmed || isLoading) return;
    setError(null);
    try {
      onDone(await detonate(target.api).unwrap());
    } catch (err) {
      setError(getErrorMessage(err, `Could not delete the ${name}. Try again.`));
    }
  };

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center bg-slate-950/40 p-4"
      role="presentation"
      onMouseDown={(event) => { if (event.target === event.currentTarget && !isLoading) onClose(); }}
    >
      <div className="w-full max-w-sm rounded-xl border border-slate-200 bg-white p-4 shadow-xl" role="dialog" aria-modal="true" aria-labelledby="detonate-title">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-rose-50 text-rose-500">
            <TriangleAlert size={16} />
          </span>
          <h2 id="detonate-title" className="text-sm font-bold text-slate-900">Delete all {name}?</h2>
        </div>
        <p className="mt-3 text-xs leading-5 text-slate-600">This permanently deletes or clears:</p>
        <ul className="mt-1 list-disc space-y-0.5 pl-5 text-xs leading-5 text-slate-600">
          {target.effects.map((effect) => <li key={effect}>{effect}</li>)}
        </ul>
        <p className="mt-2 text-xs leading-5 text-slate-600">It cannot be undone.</p>

        <label htmlFor="detonate-confirm" className="mt-4 block text-[11px] font-semibold text-slate-700">
          Type <span className="font-mono text-rose-600">{CONFIRM_WORD}</span> to confirm
        </label>
        <input
          id="detonate-confirm"
          autoFocus
          autoComplete="off"
          value={typed}
          disabled={isLoading}
          onChange={(event) => setTyped(event.target.value)}
          onKeyDown={(event) => { if (event.key === "Enter") void handleConfirm(); }}
          className="mt-1.5 h-9 w-full rounded-md border border-slate-200 px-2.5 font-mono text-xs text-slate-700 outline-none transition focus:border-rose-300 focus:ring-2 focus:ring-rose-100"
        />

        {error && <p className="mt-2 text-[11px] font-medium text-rose-600">{error}</p>}

        <div className="mt-4 flex justify-end gap-2">
          <button type="button" disabled={isLoading} onClick={onClose} className="h-8 rounded-md border border-slate-200 px-3 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50">
            Cancel
          </button>
          <button
            type="button"
            disabled={!confirmed || isLoading}
            onClick={() => void handleConfirm()}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-rose-500 px-3 text-[11px] font-semibold text-white transition hover:bg-rose-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isLoading ? <LoaderCircle size={12} className="animate-spin" /> : <Trash2 size={12} />}
            Delete all {name}
          </button>
        </div>
      </div>
    </div>
  );
}
