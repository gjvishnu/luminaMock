import {
  BarChart3,
  Bomb,
  BriefcaseBusiness,
  CalendarDays,
  CirclePlus,
  ClipboardList,
  ClipboardCheck,
  FileText,
  GraduationCap,
  LayoutDashboard,
  Megaphone,
  UserCheck,
  UserRound,
  Users,
  UploadCloud,
  X,
} from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { useUserRole } from "../context/useUserRole";
import type { UserRole } from "../redux/roleSlice";
import { useUnseenJobs } from "./notifications/useUnseenJobs";

type MenuItem = {
  label: string;
  icon: typeof LayoutDashboard;
  route: string;
};

type MenuSection = {
  /** Section heading; leave out to show the items without one. */
  title?: string;
  items: MenuItem[];
};

const officerMenuSections: MenuSection[] = [
  {
    title: "MAIN",
    items: [
      { label: "Dashboard", icon: LayoutDashboard, route: "dashboard" },
      { label: "Students", icon: Users, route: "students" },
      { label: "Campus Drives", icon: CalendarDays, route: "campusdrive" },
      { label: "Best fit Recommendation", icon: FileText, route: "jdrecommendation" },
      { label: "Reports", icon: BarChart3, route: "reports" },
    ],
  },
  {
    title: "ACTIONS",
    items: [
      { label: "Create Announcements", icon: Megaphone, route: "announcements" },
      { label: "Create Drives", icon: CirclePlus, route: "add_drives" },
      { label: "Track & Update Status", icon: ClipboardCheck, route: "status-tracker" },
    ],
  },
];

const adminMenuSections: MenuSection[] = [
  ...officerMenuSections.map((section) =>
    section.title === "ACTIONS"
      ? {
          ...section,
          items: [
            { label: "Create User", icon: UserCheck, route: "actions" },
            ...section.items,
          ],
        }
      : section,
  ),
  {
    title: "DANGER ZONE",
    items: [
      { label: "Detonator", icon: Bomb, route: "detonator" },
      { label: "Bulk Update", icon: UploadCloud, route: "bulk-update" },
    ],
  },
];

const studentMenuSections: MenuSection[] = [
  {
    items: [
      { label: "Dashboard", icon: LayoutDashboard, route: "dashboard" },
      { label: "Jobs", icon: BriefcaseBusiness, route: "jobs" },
      { label: "Applications", icon: ClipboardList, route: "applications" },
      { label: "Announcements", icon: Megaphone, route: "announcements" },
      { label: "Profile", icon: UserRound, route: "profile" },
    ],
  },
];

// Recruiters only see their own company's drives and applicants.
const recruiterMenuSections: MenuSection[] = [
  {
    items: [
      { label: "Dashboard", icon: LayoutDashboard, route: "dashboard" },
      { label: "Job Drives", icon: BriefcaseBusiness, route: "recruiter/drives" },
    ],
  },
];

const MENUS: Record<UserRole, MenuSection[]> = {
  admin: adminMenuSections,
  placementOfficer: officerMenuSections,
  student: studentMenuSections,
  recruiter: recruiterMenuSections,
};

const NAV_LABELS: Record<UserRole, string> = {
  admin: "Admin",
  placementOfficer: "Placement officer",
  student: "Student",
  recruiter: "Recruiter",
};

type SidebarProps = {
  onClose?: () => void;
};

export const Sidebar = ({ onClose }: SidebarProps) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { role } = useUserRole();
  const menuSections = MENUS[role];
  // Students: a "New update" badge on Jobs while there are new matching jobs they haven't seen there yet.
  const { count: unseenJobs } = useUnseenJobs();

  const isItemActive = (route: string) => {
    const current = location.pathname.replace(/\/+$/, "");
    if (route === "dashboard") {
      return current === "/dashboard" || current === "";
    }
    const routePath = `/${route}`;
    return (
      current === routePath ||
      current.startsWith(`${routePath}/`) ||
      // A recruiter's applicant and student pages belong to Job Drives.
      (route === "recruiter/drives" && current.startsWith("/recruiter/"))
    );
  };

  const handleNavigate = (route: string) => {
    const target = route === "dashboard" ? "/dashboard" : `/${route}`;
    navigate(target);
    onClose?.();
  };

  return (
    <div className={`${onClose ? "flex" : "hidden md:flex"} relative h-full w-[280px] shrink-0 flex-col overflow-y-auto border-r border-gray-200 bg-white p-5 scrollbar-hidden md:w-[25%] lg:w-[15%]`}>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Close navigation"
          className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-700"
        >
          <X size={18} />
        </button>
      )}

      <div className="flex items-center gap-3 border-b border-gray-100 pb-6">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cyan-500">
          <GraduationCap size={25} className="text-white" strokeWidth={2} />
        </div>
        <div className="min-w-0">
          <h1 className="text-base font-bold text-gray-900">Lumina</h1>
          <p className="whitespace-nowrap text-[9px] text-gray-500">{role === "student" ? "Student placement hub" : role === "recruiter" ? "Recruiter workspace" : "Placement intelligence"}</p>
        </div>
      </div>

      <nav className="mt-7 flex-1" aria-label={`${NAV_LABELS[role]} navigation`}>
        {menuSections.map((section, index) => (
          <div key={section.title ?? index} className="mb-7">
            {section.title && <p className="mb-3 text-[10px] font-bold tracking-wide text-gray-500">{section.title}</p>}
            <div className="space-y-1">
              {section.items.map((item) => {
                const Icon = item.icon;
                const active = isItemActive(item.route);
                const showBadge = item.route === "jobs" && unseenJobs > 0;

                return (
                  <button
                    key={item.label}
                    type="button"
                    className={`flex w-full cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2.5 text-left transition ${active ? "bg-cyan-500 text-white shadow-sm font-semibold" : "text-gray-700 hover:bg-gray-50"}`}
                    onClick={() => handleNavigate(item.route)}
                  >
                    <Icon size={17} strokeWidth={1.8} className="shrink-0" />
                    <span className={`${showBadge ? "shrink-0" : "truncate"} text-[11px] font-medium`}>{item.label}</span>
                    {showBadge && (
                      <span
                        title={`${unseenJobs} new ${unseenJobs === 1 ? "job" : "jobs"}`}
                        className="-ml-1 shrink-0 whitespace-nowrap rounded-full bg-red-50 px-1.5 py-0.5 text-[9px] font-semibold leading-none text-red-600 ring-1 ring-red-200"
                      >
                        {/* The sidebar is narrowest at 1024–1279px (15% wide): "New" fits there. */}
                        <span className="lg:max-xl:hidden">New update</span>
                        <span className="hidden lg:max-xl:inline">New</span>
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>
    </div>
  );
};
