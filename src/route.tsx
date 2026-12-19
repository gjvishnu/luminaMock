import { createBrowserRouter, Navigate, Outlet } from "react-router-dom";

import { Home } from "./pages/home";
import { Dashboard } from "./components/dashboard";
import { Students } from "./components/students";
import { UserManagement } from "./components/userManagement";
import { RouterError } from "./components/routerError";
import { CampusDrive } from "./components/campusDrive";
import { DriveDetails } from "./components/driveDetails";
import { EditDrive } from "./components/editDrive";
import { JDRecommendation } from "./components/jdRecommendation";
import { DriveStudents } from "./components/driveStudents";
import { AddDrive } from "./components/addDrive";
import { AnnouncementsRoute } from "./components/announcementsRoute";
import { Reports } from "./components/reports";
import { ReportCompanyDetails } from "./components/reportCompanyDetails";
import { StatusTracker } from "./components/statusTracker";
import { Detonator } from "./components/detonator";
import { BulkUpdate } from "./components/bulkUpdate";
import { RoleProvider } from "./context/roleProvider";
import { RequireAuth } from "./components/requireAuth";
import { ForgotPassword } from "./pages/forgotPassword";
import { Login } from "./pages/login";
import { ResetPassword } from "./pages/resetPassword";

import { ApplicationDetailRoute } from "./components/student/applications/ApplicationDetailRoute";
import { StudentApplicationDetailRoute } from "./components/student/applications/StudentApplicationDetailRoute";
import { StudentApplications } from "./components/student/applications/StudentApplications";
import { StudentJobDetails } from "./components/student/jobs/StudentJobDetails";
import { StudentJobs } from "./components/student/jobs/StudentJobs";
import { StudentApplicationDetails } from "./components/student/misc/StudentApplicationDetails";
import { StudentDetails } from "./components/student/misc/StudentDetails";
import { StudentResume } from "./components/student/misc/StudentResume";
import { StudentProfile } from "./components/student/profile/StudentProfile";
import { StudentProfileEdit } from "./components/student/profile/StudentProfileEdit";
import { HandCursorScreen } from "./components/HandCursorScreen";
import { RoleGate } from "./components/recruiter/RoleGate";
import { RecruiterApplicants } from "./components/recruiter/RecruiterApplicants";
import { RecruiterDrives } from "./components/recruiter/RecruiterDrives";
import { RecruiterStudentProfile } from "./components/recruiter/RecruiterStudentProfile";

function AppLayout() {
  return (
    <RoleProvider>
      <Outlet />
    </RoleProvider>
  );
}

export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    errorElement: <RouterError />,
    children: [
      {
        path: "/login",
        element: <Login />,
      },
      {
        path: "/forgot-password",
        element: <ForgotPassword />,
      },
      {
        // Opened from the link in the password reset email.
        path: "/reset-password",
        element: <ResetPassword />,
      },
      {
        element: <RequireAuth />,
        children: [
          {
            path: "/",
            element: <Navigate to="/dashboard" replace />,
          },
          {
            path: "/",
            element: <Home />,
            children: [
              {
                // Page-level boundary: a crash in one page keeps the sidebar and header.
                errorElement: <RouterError variant="inline" />,
                // Recruiters reach only the dashboard and their own screens.
                element: <RoleGate />,
                children: [
                  {
                    path: "dashboard",
                    element: <Dashboard />,
                  },
                  {
                    path: "actions",
                    element: <HandCursorScreen><UserManagement /></HandCursorScreen>,
                  },
                  {
                    path: "bulk-update",
                    element: <BulkUpdate />,
                  },
                  {
                    // Old address of the Users tab.
                    path: "bulk-users",
                    element: <Navigate to="/bulk-update" replace />,
                  },
                  {
                    path: "user-management",
                    element: <Navigate to="/actions" replace />,
                  },
                  {
                    path: "students",
                    element: <HandCursorScreen><Students /></HandCursorScreen>,
                  },
                  {
                    path: "students/:studentId",
                    element: <HandCursorScreen><StudentDetails /></HandCursorScreen>,
                  },
                  {
                    path: "students/:studentId/applications",
                    element: <HandCursorScreen><StudentApplicationDetails /></HandCursorScreen>,
                  },
                  {
                    path: "students/:studentId/applications/:applicationId",
                    element: <HandCursorScreen><StudentApplicationDetailRoute /></HandCursorScreen>,
                  },
                  {
                    path: "campusdrive",
                    element: <HandCursorScreen><CampusDrive /></HandCursorScreen>,
                  },
                  {
                    path: "campusdrive/:driveId",
                    element: <HandCursorScreen><DriveDetails /></HandCursorScreen>,
                  },
                  {
                    path: "campusdrive/:driveId/edit",
                    element: <HandCursorScreen><EditDrive /></HandCursorScreen>,
                  },
                  {
                    path: "jdrecommendation",
                    element: <HandCursorScreen><JDRecommendation /></HandCursorScreen>,
                  },
                  {
                    path: "jdrecommendation/:driveId/students",
                    element: <HandCursorScreen><DriveStudents /></HandCursorScreen>,
                  },
                  {
                    path: "jdrecommendation/students",
                    element: <HandCursorScreen><DriveStudents /></HandCursorScreen>,
                  },
                  {
                    path: "add_drives",
                    element: <HandCursorScreen><AddDrive /></HandCursorScreen>,
                  },
                  {
                    path: "announcements",
                    element: <AnnouncementsRoute />,
                  },
                  {
                    path: "reports",
                    element: <HandCursorScreen><Reports /></HandCursorScreen>,
                  },
                  {
                    path: "reports/companies/:companyId",
                    element: <HandCursorScreen><ReportCompanyDetails /></HandCursorScreen>,
                  },
                  {
                    path: "status-tracker",
                    element: <HandCursorScreen><StatusTracker /></HandCursorScreen>,
                  },
                  {
                    path: "status-tracker/:driveId",
                    element: <HandCursorScreen><StatusTracker /></HandCursorScreen>,
                  },
                  {
                    path: "detonator",
                    element: <Detonator />,
                  },
                  {
                    path: "jobs",
                    element: <HandCursorScreen><StudentJobs /></HandCursorScreen>,
                  },
                  {
                    path: "jobs/:jobId",
                    element: <HandCursorScreen><StudentJobDetails /></HandCursorScreen>,
                  },
                  {
                    path: "applications",
                    element: <HandCursorScreen><StudentApplications /></HandCursorScreen>,
                  },
                  {
                    path: "applications/:applicationId",
                    element: <HandCursorScreen><ApplicationDetailRoute /></HandCursorScreen>,
                  },
                  {
                    path: "profile",
                    element: <HandCursorScreen><StudentProfile /></HandCursorScreen>,
                  },
                  {
                    path: "profile/edit",
                    element: <HandCursorScreen><StudentProfileEdit /></HandCursorScreen>,
                  },
                  {
                    path: "resume",
                    element: <HandCursorScreen><StudentResume /></HandCursorScreen>,
                  },
                  {
                    path: "recruiter/drives",
                    element: <HandCursorScreen><RecruiterDrives /></HandCursorScreen>,
                  },
                  {
                    path: "recruiter/roles/:roleId",
                    element: <HandCursorScreen><RecruiterApplicants /></HandCursorScreen>,
                  },
                  {
                    path: "recruiter/students/:studentId",
                    element: <HandCursorScreen><RecruiterStudentProfile /></HandCursorScreen>,
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
]);
