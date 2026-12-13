import type { JobListing } from "../shared/types";
import { CompanyLogo } from "../shared/CompanyLogo";
import { SkillChips } from "../shared/SkillChips";
import { formatDaysLeft, getMatchTones } from "./jobHelpers";
import { CalendarDays, ChevronRight, MapPin } from "lucide-react";

export function JobMobileCard({
  job,
  onOpen,
}: {
  job: JobListing;
  onOpen: () => void;
}) {
  const { text: matchTone, badge: badgeTone } = getMatchTones(job.matchLabel);

  return (
    <section
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") onOpen();
      }}
      tabIndex={0}
      className="cursor-pointer rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-cyan-200 focus:border-cyan-400 focus:outline-none"
    >
      <div className="flex items-start gap-3">
        <CompanyLogo job={job} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold text-slate-500">
            {job.companyName}
          </p>
          <h2 className="mt-1 flex items-center gap-2 text-sm font-bold text-slate-800">
            <span className="min-w-0">{job.role}</span>
            {job.isNew && <span className="shrink-0 rounded bg-cyan-500 px-1.5 py-0.5 text-[9px] font-bold leading-none tracking-wide text-white">NEW</span>}
          </h2>
          <SkillChips skills={job.skills} />
        </div>
        <div className="text-right">
          <p className={`text-lg font-bold leading-none ${matchTone}`}>
            {job.match}%
          </p>
          <span
            className={`mt-2 inline-flex rounded-md px-2 py-1 text-[10px] font-semibold ${badgeTone}`}
          >
            {job.matchLabel}
          </span>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3 text-[11px] text-slate-600">
        <span className="flex items-center gap-1.5">
          <MapPin size={14} />
          {job.location}
        </span>
        <span className="font-semibold text-slate-800">{job.ctc}</span>
        <span className="flex items-center gap-1.5">
          <CalendarDays size={14} />
          {job.applyBy}
        </span>
        <span className="font-semibold text-rose-500">
          {formatDaysLeft(job.daysLeft)}
        </span>
      </div>
      <button
        type="button"
        className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-md bg-cyan-500 py-2 text-xs font-semibold text-white hover:bg-cyan-600"
      >
        View Job <ChevronRight size={15} />
      </button>
    </section>
  );
}
