import { useEffect, type ReactNode } from "react";
import { RoleContext, type UserRole } from "./roleContext";
import { clearCredentials, selectUser, setUser as setStoredUser } from "../redux/authSlice";
import { mapBackendRole, selectActiveRole, setRole } from "../redux/roleSlice";
import { useAppDispatch, useAppSelector } from "../redux";

export function RoleProvider({ children }: { children: ReactNode }) {
  const dispatch = useAppDispatch();
  const activeRole = useAppSelector(selectActiveRole);
  const user = useAppSelector(selectUser);
  // The logged-in user's role wins, so the first render after a page reload already
  // shows the right screens (the stored role starts as the default until the effect runs).
  const role = mapBackendRole(user?.role) ?? activeRole;

  useEffect(() => {
    const authenticatedRole = mapBackendRole(user?.role);
    if (authenticatedRole) {
      dispatch(setRole(authenticatedRole));
    }
  }, [dispatch, user?.role]);

  const setActiveRole = (nextRole: UserRole) => dispatch(setRole(nextRole));
  const setUser = (nextUser: typeof user) => {
    if (nextUser) {
      dispatch(setStoredUser(nextUser));
    } else {
      dispatch(clearCredentials());
    }
  };
  const logout = () => dispatch(clearCredentials());

  return (
    <RoleContext.Provider
      value={{ role, setRole: setActiveRole, user, setUser, logout }}
    >
      {children}
    </RoleContext.Provider>
  );
}
