import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAppSelector } from "../../redux";
import { selectUser } from "../../redux/authSlice";
import { mapBackendRole, selectActiveRole } from "../../redux/roleSlice";

// Recruiters see only the dashboard and the /recruiter screens; nobody else sees those.
// The role comes from the logged-in user, so a page reload is checked correctly before the
// stored role catches up. The API enforces the same rules; this keeps people off screens
// that would only show "access denied".
export function RoleGate() {
  const { pathname } = useLocation();
  const activeRole = useAppSelector(selectActiveRole);
  const user = useAppSelector(selectUser);
  const role = mapBackendRole(user?.role) ?? activeRole;

  const path = pathname.replace(/\/+$/, "");
  const isRecruiterScreen = path === "/recruiter" || path.startsWith("/recruiter/");
  const allowed = role === "recruiter" ? isRecruiterScreen || path === "/dashboard" : !isRecruiterScreen;

  return allowed ? <Outlet /> : <Navigate to="/dashboard" replace />;
}
