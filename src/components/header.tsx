import {
  Bell,
  BellOff,
  ChevronDown,
  LogOut,
  Menu,
  ShieldCheck,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Sidebar } from "./sideBar";
import { NotificationBell } from "./notifications/NotificationBell";
import { useNotificationSocket } from "./notifications/useNotificationSocket";
import { type UserRole } from "../context/roleContext";
import { useUserRole } from "../context/useUserRole";
import { authApi, useGetRecruiterProfileQuery, useGetStudentProfileQuery, useLogoutMutation } from "../redux/api";
import { type BackendRole, clearCredentials } from "../redux/authSlice";
import { resetRole } from "../redux/roleSlice";
import { selectUser, useAppDispatch, useAppSelector } from "../redux";

// Only the role wording lives here; the name, email and initials come from the
// logged-in user (login response) and, for students, their student profile.
const BACKEND_ROLE_LABELS: Record<BackendRole, string> = {
  ADMIN: "Admin",
  PLACEMENT_OFFICER: "Placement Officer",
  STUDENT: "Student",
  RECRUITER: "Recruiter",
};

const ROLE_LABELS: Record<UserRole, string> = {
  admin: "Admin",
  placementOfficer: "Placement Officer",
  student: "Student",
  recruiter: "Recruiter",
};

const ROLE_SUBTITLES: Record<UserRole, string> = {
  admin: "Manage users, placements, drives and the entire platform.",
  placementOfficer: "Placement Officer Dashboard",
  student: "Student Dashboard",
  recruiter: "Recruiter Dashboard",
};

// Admins and placement officers have no name in the backend, only an email:
// "priya.nair_92@college.edu" -> "Priya Nair".
function nameFromEmail(email: string | null | undefined) {
  const localPart = email?.split("@")[0] ?? "";
  return localPart
    .split(/[._\-+\d]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

// "Priya Nair" -> "PN", "Admin" -> "AD"
function getInitials(name: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

type OpenMenu = "profile" | "notifications" | null;

export const Header = () => {
  const { role } = useUserRole();
  const user = useAppSelector(selectUser);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [logout, { isLoading: isLoggingOut }] = useLogoutMutation();
  const [sideBar, setSideBar] = useState(false);
  const [openMenu, setOpenMenu] = useState<OpenMenu>(null);
  const menusRef = useRef<HTMLDivElement>(null);

  const isStudent = role === "student";
  const userId = user?.userUuid ?? "";
  const { data: studentProfile, isLoading: isProfileLoading } = useGetStudentProfileQuery(userId, {
    skip: !isStudent || !userId,
  });

  // Recruiters: their name and company come from their recruiter profile.
  const isRecruiter = role === "recruiter";
  const { data: recruiterProfile, isLoading: isRecruiterLoading } = useGetRecruiterProfileQuery(undefined, {
    skip: !isRecruiter || !userId,
  });

  // Live notifications are for students with a student record (students only for now).
  const hasNotifications = isStudent && Boolean(studentProfile?.student?.id);
  useNotificationSocket(hasNotifications);

  const roleLabel = (user?.role && BACKEND_ROLE_LABELS[user.role]) || ROLE_LABELS[role];
  const displayName =
    studentProfile?.student?.name?.trim() || recruiterProfile?.recruiter.name || nameFromEmail(user?.email) || roleLabel;
  const firstName = displayName.split(/\s+/)[0];
  const isNameLoading = (isStudent && isProfileLoading) || (isRecruiter && isRecruiterLoading);
  const subtitle = isRecruiter && recruiterProfile ? `Recruiter · ${recruiterProfile.company.name}` : ROLE_SUBTITLES[role];
  const greeting = role === "admin" ? `Welcome, ${firstName}` : `Welcome, ${firstName} 👋`;

  useEffect(() => {
    if (!sideBar) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [sideBar]);

  useEffect(() => {
    if (!openMenu) {
      return;
    }

    const closeMenu = (event: MouseEvent) => {
      if (menusRef.current && !menusRef.current.contains(event.target as Node)) {
        setOpenMenu(null);
      }
    };

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpenMenu(null);
      }
    };

    document.addEventListener("mousedown", closeMenu);
    document.addEventListener("keydown", closeOnEscape);

    return () => {
      document.removeEventListener("mousedown", closeMenu);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [openMenu]);

  const toggleMenu = (menu: Exclude<OpenMenu, null>) => setOpenMenu((current) => (current === menu ? null : menu));

  const handleLogout = async () => {
    try {
      await logout().unwrap();
    } catch {
      // Clear the local session even when the access token has already expired.
    } finally {
      dispatch(clearCredentials());
      dispatch(resetRole());
      dispatch(authApi.util.resetApiState());
      setOpenMenu(null);
      navigate("/login", { replace: true });
    }
  };

  return (
    <div className="relative">
      <header className="w-full border-b border-gray-200 bg-white">
        <div className="flex h-17 items-center justify-between px-3 sm:px-6 lg:px-4">
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <button
              onClick={() => setSideBar(true)}
              type="button"
              aria-label="Open navigation"
              className="shrink-0 rounded-md p-1.5 text-gray-700 transition hover:bg-gray-100 md:hidden"
            >
              <Menu size={22} strokeWidth={2} />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                {isNameLoading ? (
                  <span className="h-5 w-40 animate-pulse rounded bg-gray-100 sm:h-6" aria-label="Loading your name" />
                ) : (
                  <h1 className="truncate text-base font-semibold leading-5 text-gray-900 sm:text-xl">{greeting}</h1>
                )}
                {role === "admin" && (
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-cyan-500 text-white shadow-sm">
                    <ShieldCheck size={14} />
                  </span>
                )}
              </div>
              <p className="mt-1 truncate text-xs leading-4 text-gray-500">{subtitle}</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-5" ref={menusRef}>
            {hasNotifications ? (
              <NotificationBell
                open={openMenu === "notifications"}
                onToggle={() => toggleMenu("notifications")}
                onClose={() => setOpenMenu(null)}
              />
            ) : (
            // Admins, placement officers and students without a profile have no notifications yet.
            <div className="relative">
              <button
                type="button"
                aria-label="Notifications"
                aria-haspopup="dialog"
                aria-expanded={openMenu === "notifications"}
                onClick={() => toggleMenu("notifications")}
                className="relative rounded-full p-2 text-gray-600 transition hover:bg-gray-100"
              >
                <Bell size={21} strokeWidth={1.8} />
              </button>

              {openMenu === "notifications" && (
                <div className="absolute right-0 top-full z-50 mt-2 w-[min(18rem,calc(100vw-1.5rem))] rounded-xl border border-slate-200 bg-white shadow-lg" role="dialog" aria-label="Notifications">
                  <p className="border-b border-slate-100 px-3 py-2.5 text-xs font-semibold text-gray-900">Notifications</p>
                  <div className="flex flex-col items-center px-4 py-6 text-center">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-400">
                      <BellOff size={18} />
                    </span>
                    <p className="mt-2 text-xs font-semibold text-gray-700">No notifications yet</p>
                    <p className="mt-1 text-[11px] text-gray-500">Updates about drives, applications and announcements will show up here.</p>
                  </div>
                </div>
              )}
            </div>
            )}

            <div className="relative">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={openMenu === "profile"}
                onClick={() => toggleMenu("profile")}
                className="flex items-center gap-2 rounded-lg p-1.5 transition hover:bg-gray-50"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-cyan-100 text-xs font-bold text-cyan-700">
                  {isNameLoading ? "" : getInitials(displayName)}
                </span>
                <div className="hidden max-w-40 text-left sm:block">
                  {isNameLoading ? (
                    <span className="block h-3.5 w-24 animate-pulse rounded bg-gray-100" />
                  ) : (
                    <p className="truncate text-xs font-semibold leading-4 text-gray-900">{displayName}</p>
                  )}
                  <p className="text-[10px] leading-4 text-gray-500">{roleLabel}</p>
                </div>
                <ChevronDown size={16} className={`hidden text-gray-500 transition sm:block ${openMenu === "profile" ? "rotate-180" : ""}`} />
              </button>

              {openMenu === "profile" && (
                <div className="absolute right-0 top-full z-50 mt-2 w-60 overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg" role="menu">
                  <div className="mb-1 border-b border-slate-100 px-2.5 pb-2.5 pt-1.5">
                    <p className="truncate text-xs font-semibold text-gray-900">{displayName}</p>
                    {user?.email && <p className="truncate text-[11px] text-gray-500">{user.email}</p>}
                    <span className="mt-1.5 inline-block rounded-full bg-cyan-50 px-2 py-0.5 text-[10px] font-semibold text-cyan-700">{roleLabel}</span>
                    {isStudent && studentProfile?.freshUser && (
                      <p className="mt-1.5 text-[10px] text-amber-600">Complete your profile to show your name here.</p>
                    )}
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={handleLogout}
                    disabled={isLoggingOut}
                    className="flex w-full items-center gap-3 rounded-lg px-2.5 py-2.5 text-left text-rose-600 transition hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-rose-50">
                      <LogOut size={15} />
                    </span>
                    <span className="text-xs font-semibold">{isLoggingOut ? "Logging out..." : "Logout"}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {sideBar && (
        <div
          className="fixed inset-0 z-[999] flex h-dvh w-full overflow-hidden bg-black/50"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSideBar(false);
            }
          }}
        >
          <Sidebar onClose={() => setSideBar(false)} />
        </div>
      )}
    </div>
  );
};
