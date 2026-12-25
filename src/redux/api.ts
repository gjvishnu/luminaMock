import { createApi, fetchBaseQuery, type BaseQueryFn, type FetchArgs, type FetchBaseQueryError } from "@reduxjs/toolkit/query/react";
import { clearCredentials, SESSION_EXPIRED_MESSAGE, SESSION_EXPIRED_STORAGE_KEY, type AuthCredentials, type AuthUser } from "./authSlice";
import { resetRole } from "./roleSlice";

export type LoginCredentials = {
  email: string;
  password: string;
};

export type LoginResponse = {
  message: string;
  user: AuthUser;
  accessToken: string;
  refreshToken: string;
  tokenType: "Bearer" | string;
};

export type LogoutResponse = {
  message: string;
};

export type ApiStatus = "ACTIVE" | "INACTIVE" | string;

export type SkillRecord = {
  id?: string | number;
  skillId?: string;
  skillUuid?: string;
  skill: string;
  category: string;
  domain: string;
  status?: ApiStatus;
  createdAt?: string;
  updatedAt?: string;
};

export type DepartmentRecord = {
  id?: string | number;
  departmentId?: string;
  departmentUuid?: string;
  name: string;
  status?: ApiStatus;
  createdAt?: string;
  updatedAt?: string;
};

export type DegreeRecord = {
  id?: string | number;
  degreeName: string;
  status?: ApiStatus;
  createdAt?: string;
};

export type ManagedUser = {
  userUuid: string;
  /** Only in the create-user response: true when an inactive (deleted) account with this email was restored. */
  restored?: boolean;
  email: string;
  role: string;
  status: ApiStatus;
  createdAt?: string;
  updatedAt?: string;
  /** The student's name; null for users without a student record or name. */
  name?: string | null;
  student?: {
    id: string;
    name: string | null;
    registrationNumber: string;
    batch: number | null;
    semester: number | null;
    department: { id: string; name: string } | null;
  } | null;
  /** Recruiters only: their profile and company. Null for a recruiter not linked to a company yet. */
  recruiter?: { id: string; name: string; company: { id: string; name: string } } | null;
};

export type UserListParams = {
  role?: "STUDENT" | "PLACEMENT_OFFICER" | "ADMIN" | "RECRUITER";
  status?: "ACTIVE" | "INACTIVE";
  search?: string;
  departmentId?: string;
  batch?: number;
  page?: number;
  pageSize?: number;
};

/** GET /api/users: the Actions screen. */
export type UserListResponse = {
  summary: { students: number; placementOfficers: number; admins: number; recruiters: number; total: number };
  filters: {
    departments: { value: string; label: string }[];
    batches: { value: number; label: string }[];
    statuses: { value: "ACTIVE" | "INACTIVE"; label: string }[];
  };
  data: ManagedUser[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
};

export type StudentPlacementStatus = {
  status?: string;
  label?: string;
  message?: string;
  offers?: number;
  offerDetails?: unknown[];
};

export type StudentResumeInfo = {
  uploaded?: boolean;
  label?: string;
  id?: string | null;
  url?: string | null;
  fileName?: string | null;
  fileSize?: number | null;
  /** Set when the PDF itself is stored in Lumina; `url` is then the download API, which needs the login token. */
  mimeType?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
};

/** The resume returned by the resume APIs. */
export type ResumeRecord = {
  id: string;
  url: string;
  fileName: string | null;
  fileSize: number | null;
  mimeType: string | null;
  createdAt: string;
  updatedAt: string;
};

export type StudentRecord = {
  id?: string | number;
  studentId?: string;
  studentUuid?: string;
  userUuid?: string;
  name?: string;
  fullName?: string;
  email?: string;
  registrationNumber?: string;
  registrationNo?: string;
  department?: string | { name?: string };
  departmentName?: string;
  program?: string;
  batch?: string | number;
  semester?: string | number;
  cgpa?: string | number;
  backlogs?: string | number;
  /** Skill names, or "No skills added" from GET /api/students when there are none. */
  skills?: string[] | { name?: string; skill?: string }[] | string;
  placementStatus?: string | StudentPlacementStatus;
  drives?: string | number | { applied?: number; applications?: number };
  resume?: string | boolean | StudentResumeInfo;
  resumeUrl?: string | null;
  profile?: string | number;
  profileCompletion?: string | number;
  status?: ApiStatus;
  /** false for an account whose student has not filled in their profile yet; only the email is set. */
  profileCompleted?: boolean;
  profileMessage?: string | null;
  createdAt?: string;
  updatedAt?: string;
  user?: {
    name?: string;
    fullName?: string;
    email?: string;
  };
};

/** Query parameters for GET /api/students. Leave a field out for "All". */
export type StudentListFilters = {
  departmentId?: string;
  batch?: number;
  cgpaMin?: number;
  cgpaMax?: number;
  placementStatus?: "PLACED" | "NOT_PLACED" | "NOT_ELIGIBLE";
  backlogsMin?: number;
  backlogsMax?: number;
  search?: string;
};

export type StudentListPageParams = StudentListFilters & { page: number; pageSize: number };

export type StudentListPage = {
  students: StudentRecord[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
};

export type StudentFilterOptions = {
  departments: { id: string; name: string }[];
  batches: { value: number; label: string }[];
  cgpaRanges: { value: string; label: string; cgpaMin: number | null; cgpaMax: number | null }[];
  placementStatuses: { value: NonNullable<StudentListFilters["placementStatus"]>; label: string }[];
  backlogs: { value: string; label: string; backlogsMin: number | null; backlogsMax: number | null }[];
};

export type StudentAttentionKey =
  /** Active STUDENT accounts that have no student profile yet. */
  | "PROFILE_NOT_CREATED"
  | "LOW_CGPA"
  | "ACTIVE_BACKLOGS"
  | "NO_RESUME"
  | "INCOMPLETE_PROFILE"
  | "NO_DRIVE_APPLICATIONS";

/** GET /api/students/insights: campus-wide numbers for the admin Students screen. */
export type StudentInsights = {
  totalStudents: number;
  departmentWiseEligible: {
    totalEligible: number;
    departments: {
      id: string | null;
      name: string;
      status: ApiStatus | null;
      eligible: number;
      percentage: number;
    }[];
  };
  needAttention: {
    key: StudentAttentionKey;
    title: string;
    description: string;
    count: number;
  }[];
};

/** GET /api/students/insights/attention: the students behind one Need Attention item. */
export type AttentionStudentsParams = {
  key: StudentAttentionKey;
  departmentId?: string;
  batch?: number;
  search?: string;
  page: number;
  pageSize: number;
};

export type AttentionStudent = {
  /** The student record; null for an account that has no student profile yet. */
  id: string | null;
  userUuid?: string;
  /** False for an account that has no student profile yet. */
  profileCompleted?: boolean;
  name: string | null;
  email: string;
  registrationNumber: string | null;
  department: { id: string; name: string } | null;
  batch: number | null;
  semester: number | null;
  cgpa: number | null;
  backlogs: number | null;
  placementEligible: boolean;
  hasResume: boolean;
  applications: number;
  profileCompletion: number;
  missingItems: string[];
  /** Why the student is in this item, ready to show, e.g. "CGPA 5.89". */
  detail: string;
};

export type AttentionStudentsResponse = {
  key: StudentAttentionKey;
  title: string;
  description: string;
  students: AttentionStudent[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
};

export type PlacementTrendPoint = {
  year: number;
  label: string;
  students: number;
  eligibleStudents: number;
  studentsPlaced: number;
  placementRate: number;
  avgCtcLpa: number | null;
  highestCtcLpa: number | null;
  companies: number;
};

export type PlacementTrendMetricKey =
  | "placementRate"
  | "avgCtcLpa"
  | "highestCtcLpa"
  | "companies"
  | "studentsPlaced";

/** One line of the Placement Trend chart and its summary box, with display text ready to show. */
export type PlacementTrendMetric = {
  key: PlacementTrendMetricKey;
  label: string;
  color: string;
  latest: number | null;
  latestLabel: string;
  previous: number | null;
  /** The year `previous` and `change` compare against: the most recent earlier year with a value. */
  previousYear: number | null;
  change: number | null;
  changeLabel: string;
  direction: "up" | "down" | "flat" | "none";
  series: { year: number; value: number | null; label: string }[];
};

export type AdminDashboardCardKey =
  | "TOTAL_STUDENTS"
  | "PLACEMENT_ELIGIBLE"
  | "STUDENTS_PLACED"
  | "PLACEMENT_PERCENTAGE"
  | "AVG_CTC"
  | "HIGHEST_CTC"
  | "DRIVES_CONDUCTED";

/** GET /api/admin/dashboard: stat cards and Placement Trend for admins and placement officers. */
export type AdminDashboard = {
  stats: {
    totalStudents: { count: number };
    /** Active students only, every batch. */
    placementEligible: { count: number; percentageOfTotal: number };
    studentsPlaced: { count: number; placementRate: number };
    placementPercentage: { value: number };
    /** Average CTC offered by the job roles of drives in the system (draft/cancelled drives left out). */
    avgCtc: { amount: number | null; lpa: number | null; rolesCounted: number; drivesCounted: number; rolesWithoutCtc: number };
    /** Highest CTC offered by a job role of a drive in the system. */
    highestCtc: { amount: number | null; lpa: number | null; company: string | null; jobRole: string | null; driveId: string | null };
    drivesConducted: { count: number; academicYear: { label: string; from: string; to: string } };
    /** The stat cards in display order, with their text ready to show. */
    cards: {
      key: AdminDashboardCardKey;
      title: string;
      value: string;
      description: string;
      link: string | null;
    }[];
  };
  placementTrend: {
    title: string;
    subtitle: string;
    rangeLabel: string;
    fromYear: number;
    toYear: number;
    hasData: boolean;
    emptyState: { title: string; description: string };
    points: PlacementTrendPoint[];
    metrics: PlacementTrendMetric[];
  };
};

export type StudentProfileRecord = {
  id: string;
  userUuid: string;
  name: string | null;
  registrationNumber: string;
  departmentId: string | null;
  degreeId: string | null;
  batch: number | null;
  semester: number | null;
  cgpa: number | null;
  backlogs: number | null;
  phone: string | null;
  dateOfBirth: string | null;
  location: string | null;
  status: ApiStatus;
  resume?: StudentResumeInfo;
  createdAt: string;
  updatedAt: string;
};

export type StudentProfileResponse = {
  freshUser: boolean;
  student: StudentProfileRecord | null;
};

export type StudentRequest = {
  userUuid: string;
  name?: string;
  registrationNumber?: string;
  departmentId?: string | null;
  degreeId?: string | null;
  batch?: number | null;
  semester?: number | null;
  cgpa?: number | null;
  backlogs?: number | null;
  phone?: string | null;
  dateOfBirth?: string | null;
  location?: string | null;
};

export type InternshipRecord = {
  id: string;
  studentId: string;
  title: string;
  companyName: string;
  startDate: string;
  endDate: string | null;
  description: string;
  isVerified: boolean;
};

export type InternshipRequest = Pick<InternshipRecord, "title" | "companyName" | "startDate" | "endDate" | "description">;

export type ProjectRecord = {
  id: string;
  studentId: string;
  title: string;
  projectType: string;
  description: string;
  technologies: SkillRecord[];
};

export type ProjectRequest = Pick<ProjectRecord, "title" | "projectType" | "description"> & {
  technologies: string[];
};

export type CreateUserRequest = {
  email: string;
  password: string;
  role: "STUDENT" | "PLACEMENT_OFFICER" | "ADMIN" | "RECRUITER";
  /** Recruiters only (required for them): their name and the company they hire for. */
  name?: string;
  companyId?: string;
};

export type UpdateUserRequest = Partial<Pick<CreateUserRequest, "email" | "password" | "role" | "name" | "companyId">> & {
  status?: "ACTIVE" | "INACTIVE";
};

export type CreateSkillRequest = {
  skill: string;
  category: string;
  domain: string;
};

export type CreateDepartmentRequest = {
  name: string;
};

export type CreateDegreeRequest = {
  degreeName: string;
};

export type CompanyRecord = {
  id?: string | number;
  companyId?: string;
  companyUuid?: string;
  name: string;
  website?: string | null;
  /** "About Company" text, or null when not set. */
  description?: string | null;
  location?: string | null;
  status?: ApiStatus;
  createdAt?: string;
  updatedAt?: string;
};

export type CreateCompanyRequest = {
  name: string;
  website?: string;
  description?: string;
  location: string;
};

/** PUT /api/companies/:id. Send null to clear website or description. */
export type UpdateCompanyRequest = {
  name?: string;
  website?: string | null;
  description?: string | null;
  location?: string;
};

export type DriveStatus = "DRAFT" | "UPCOMING" | "ONGOING" | "COMPLETED" | "CANCELLED";
export type DriveJobType = "FULL_TIME" | "PART_TIME" | "INTERNSHIP" | "CONTRACT" | "APPRENTICESHIP";
export type SelectionProcess =
  | "ONLINE_ASSESSMENT"
  | "APTITUDE_TEST"
  | "TECHNICAL_TEST"
  | "GROUP_DISCUSSION"
  | "TECHNICAL_INTERVIEW"
  | "HR_INTERVIEW"
  | "MANAGERIAL_INTERVIEW"
  | "CASE_STUDY"
  | "CODING_ROUND"
  | "OTHER";

export type CreateDriveRoleRequest = {
  jobRole: string;
  jobLocation: string;
  jobType: DriveJobType;
  ctcPackage: string;
  numberOfOpenings: number;
  departments: string[];
  graduationYears: number[];
  minimumCgpa: number;
  maximumBacklogs: number;
  /** Degree names the role is open to; at least one. */
  degrees: string[];
  otherCriteria: string[];
  jobDescription?: string;
  jdPdfUrl?: string | null;
  selectionProcesses: SelectionProcess[];
  skillIds: string[];
};

export type CreateDriveRequest = {
  companyId: string;
  driveDate: string;
  driveTime: string;
  venue: string;
  registrationEndDate: string;
  status: DriveStatus;
  roles: CreateDriveRoleRequest[];
};

export type DriveRoleRecord = Partial<CreateDriveRoleRequest> & {
  id?: string | number;
  roleId?: string;
  roleUuid?: string;
};

export type DriveRecord = {
  id?: string | number;
  driveId?: string;
  driveUuid?: string;
  companyId?: string;
  companyName?: string;
  company?: string | { name?: string; website?: string | null; location?: string | null };
  driveDate?: string;
  driveTime?: string;
  venue?: string;
  registrationEndDate?: string;
  status?: DriveStatus | string;
  roles?: DriveRoleRecord[];
  applications?: number;
  eligibleStudents?: number;
  totalApplicants?: number;
};

export type UpdateDriveRequest = Partial<Omit<CreateDriveRequest, "roles">>;
export type UpdateDriveRoleRequest = Partial<CreateDriveRoleRequest>;

/** A JD uploaded as a PDF (the file itself is downloaded from the role's jdPdfUrl). */
export type DriveRoleJdFile = { fileName: string; fileSize: number; updatedAt: string };

// ---- Recruiter screens (/api/recruiter): only the recruiter's own company. ----

/** Application statuses a recruiter sees (withdrawn applications are hidden from them). */
export type RecruiterApplicationStatus = "APPLIED" | "SHORTLISTED" | "INTERVIEW" | "SELECTED" | "REJECTED";
/** The statuses a recruiter can set. */
export type RecruiterStatusUpdate = "SHORTLISTED" | "SELECTED" | "REJECTED";
export type RecruiterStatusCounts = Record<RecruiterApplicationStatus, number>;

export type RecruiterCompany = { id: string; name: string; location: string; website: string | null; status: ApiStatus };

export type RecruiterProfileResponse = {
  recruiter: { id: string; name: string; email: string };
  company: RecruiterCompany;
};

export type RecruiterDriveRole = {
  id: string;
  jobRole: string;
  jobType: string;
  jobLocation: string | null;
  ctcPackage: string;
  numberOfOpenings: number;
  graduationYears: number[];
  applications: number;
  statusCounts: RecruiterStatusCounts;
};

export type RecruiterDrive = {
  id: string;
  driveDate: string;
  driveTime: string;
  venue: string;
  registrationEndDate: string | null;
  status: DriveStatus;
  applications: number;
  roles: RecruiterDriveRole[];
};

export type RecruiterDashboardResponse = {
  company: RecruiterCompany;
  summary: { drives: number; activeDrives: number; roles: number; applications: number; statusCounts: RecruiterStatusCounts };
  drives: RecruiterDrive[];
};

export type RecruiterApplicant = {
  id: string;
  status: RecruiterApplicationStatus;
  currentRound: number | null;
  rejectionReason: string | null;
  appliedAt: string;
  updatedAt: string;
  student: {
    id: string;
    name: string | null;
    registrationNumber: string;
    email: string;
    department: { id: string; name: string } | null;
    degree: string | null;
    batch: number | null;
    cgpa: number | null;
    backlogs: number | null;
    hasResume: boolean;
  };
};

export type RecruiterApplicantGroup = { label: string; total: number; statusCounts: RecruiterStatusCounts };

export type RecruiterRoleApplicantsResponse = {
  role: {
    id: string;
    jobRole: string;
    jobType: string;
    jobLocation: string | null;
    ctcPackage: string;
    numberOfOpenings: number;
    graduationYears: number[];
    minimumCgpa: number | null;
    maximumBacklogs: number | null;
    jdPdfUrl: string | null;
    jdFile: DriveRoleJdFile | null;
    drive: { id: string; driveDate: string; driveTime: string; venue: string; registrationEndDate: string | null; status: DriveStatus };
  };
  summary: { total: number; statusCounts: RecruiterStatusCounts };
  byDepartment: (RecruiterApplicantGroup & { departmentId: string | null })[];
  byBatch: (RecruiterApplicantGroup & { batch: number | null })[];
  applicants: RecruiterApplicant[];
};

export type RecruiterStudentResponse = {
  student: {
    id: string;
    name: string | null;
    registrationNumber: string;
    email: string;
    batch: number | null;
    cgpa: number | null;
    backlogs: number | null;
    phone: string | null;
    location: string | null;
    department: { id: string; name: string } | null;
    degree: string | null;
    /** uploaded: the PDF is read from `url` (the recruiter API); otherwise `url` is a link. */
    resume: { fileName: string | null; fileSize: number | null; mimeType: string | null; updatedAt: string; uploaded: boolean; url: string } | null;
    skills: { id: string; skill: string; category: string | null }[];
    projects: { id: string; title: string; projectType: string; description: string; technologies: { id: string; skill: string }[] }[];
    internships: { id: string; title: string; companyName: string; startDate: string; endDate: string | null; description: string; isVerified: boolean }[];
  };
  applications: {
    id: string;
    status: RecruiterApplicationStatus;
    currentRound: number | null;
    rejectionReason: string | null;
    appliedAt: string;
    updatedAt: string;
    role: { id: string; jobRole: string };
    drive: { id: string; driveDate: string; status: DriveStatus };
  }[];
};

export type RecruiterApplicationUpdate = { id: string; status: RecruiterStatusUpdate; rejectionReason?: string | null };

export type DriveDetailRole = Omit<DriveRoleRecord, "departments" | "skillIds" | "jobLocation" | "minimumCgpa" | "maximumBacklogs" | "degrees" | "jobDescription"> & {
  /** Set when the JD was uploaded as a PDF; jdPdfUrl is then its download API. */
  jdFile?: DriveRoleJdFile | null;
  jobLocation?: string | null;
  minimumCgpa?: number | null;
  maximumBacklogs?: number | null;
  degrees?: string[];
  jobDescription?: string | null;
  departments?: DepartmentRecord[];
  skills?: SkillRecord[];
};

export type DriveDetailRecord = Omit<DriveRecord, "company" | "roles"> & {
  company?: { name?: string; website?: string | null; description?: string | null; location?: string | null };
  roles?: DriveDetailRole[];
};

export type DriveListParams = {
  page?: number;
  pageSize?: number;
  search?: string;
  companyId?: string;
  status?: DriveStatus;
  driveDate?: string;
  driveDateFrom?: string;
  driveDateTo?: string;
  jobRole?: string;
  jobType?: DriveJobType;
};

export type DrivePagination = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

/** GET /api/drives/summary: the four cards on the Campus Drives screen. */
export type DriveSummaryCard = {
  key: "TOTAL_DRIVES" | "UPCOMING_DRIVES" | "APPLICATIONS" | "COMPLETED_DRIVES";
  title: string;
  value: number;
  /** Against last year; null for Upcoming Drives, which shows `caption` instead. */
  change: { value: number | null; direction: "up" | "down" | "flat"; label: string } | null;
  caption?: string;
};

export type DriveSummary = { year: number; cards: DriveSummaryCard[] };

export type DriveListResponse = {
  drives: DriveRecord[];
  pagination: DrivePagination;
};

function unwrapList<T>(response: unknown, collectionKey: string): T[] {
  if (Array.isArray(response)) {
    return response as T[];
  }

  if (!response || typeof response !== "object") {
    return [];
  }

  const record = response as Record<string, unknown>;
  const nested = record[collectionKey] ?? record.data ?? record.items ?? record.results;

  if (Array.isArray(nested)) {
    return nested as T[];
  }

  if (nested && typeof nested === "object") {
    return unwrapList<T>(nested, collectionKey);
  }

  return [];
}

function unwrapEntity<T>(response: unknown, entityKey: string): T {
  if (response && typeof response === "object") {
    const record = response as Record<string, unknown>;
    const nested = record[entityKey] ?? record.data;
    if (nested && typeof nested === "object" && !Array.isArray(nested)) {
      return nested as T;
    }
  }

  return response as T;
}

export type JobSortBy = "newest" | "applyBy" | "match";

export type JobListParams = {
  studentId: string;
  search?: string;
  companyId?: string;
  jobRole?: string;
  jobLocation?: string;
  jobType?: DriveJobType;
  sortBy?: JobSortBy;
  page?: number;
  pageSize?: number;
};

export type JobRecord = {
  id: string;
  jobRole: string;
  jobLocation: string | null;
  jobType: DriveJobType;
  ctcPackage: string | null;
  numberOfOpenings: number | null;
  company: { id: string; name: string; website: string | null; location: string | null };
  drive: { id: string; driveDate: string | null; driveTime: string | null; venue: string | null; status: DriveStatus };
  applyBy: string | null;
  daysLeft: number | null;
  skills: { id: string; skill: string; category: string; domain: string; matched: boolean }[];
  match: { percentage: number; label: "Excellent" | "Great" | "Good" | "Fair"; matchedSkills: number; totalSkills: number };
  eligibility: { minimumCgpa: number | null; maximumBacklogs: number | null; graduationYears: number[]; degrees: string[] };
  // null until the student applies for this job.
  application: { id: string; status: ApplicationStatusValue; appliedAt: string } | null;
  createdAt: string;
  /** The student has an unread "new job" notification for it (not opened yet). In the job detail response: true when this view cleared it. */
  isNew?: boolean;
};

export type JobDetailRecord = JobRecord & {
  jobDescription: string | null;
  jdPdfUrl: string | null;
  /** Set when the JD was uploaded as a PDF; jdPdfUrl is then its download API. */
  jdFile?: DriveRoleJdFile | null;
  selectionProcesses: SelectionProcess[];
  eligibility: JobRecord["eligibility"] & {
    departments: { id: string; name: string }[];
    otherCriteria: string[];
  };
};

/** One department row (or the totals row) of the drive details tables. Rates are percentages, or null when the base is 0. */
export type DriveDepartmentRow = {
  department: { id: string | null; name: string };
  eligible: number;
  applied: number;
  notApplied: number;
  shortlisted: number;
  interviewInProgress: number;
  selected: number;
  rejected: number;
  eligibleShare: number | null;
  appliedRate: number | null;
  notAppliedRate: number | null;
  shortlistedRate: number | null;
  interviewInProgressRate: number | null;
  selectedRate: number | null;
  rejectedRate: number | null;
};

/** GET /api/drives/:id/overview: the drive details screen for one job role. */
export type DriveOverview = {
  driveId: string;
  roleId: string;
  roles: { id: string; jobRole: string; ctcPackage: string }[];
  header: {
    title: string;
    status: DriveStatus;
    statusLabel: string;
    company: { id: string; name: string; location: string | null; website: string | null };
    driveDate: string | null;
    driveDateLabel: string;
    driveTime: string | null;
    venue: string | null;
    ctcPackage: string;
  };
  schedule: { label: string; value: string }[];
  selectionProcess: { round: number; process: string; title: string }[];
  funnel: {
    key: string;
    label: string;
    count: number;
    percentage: number | null;
    percentageLabel: string;
    round?: number;
    process?: string;
  }[];
  statusBreakdown: {
    title: string;
    total: number;
    totalLabel: string;
    segments: { key: string; label: string; color: string; count: number; percentage: number | null; percentageLabel: string }[];
    withdrawn: number;
  };
  departments: { rows: DriveDepartmentRow[]; totals: DriveDepartmentRow };
};

export type DriveStudentGroup = "APPLIED" | "SHORTLISTED" | "INTERVIEW" | "SELECTED" | "REJECTED" | "NOT_APPLIED";

export type DriveStudentRow = {
  applicationId: string | null;
  student: {
    id: string;
    name: string | null;
    email: string;
    registrationNumber: string;
    department: { id: string | null; name: string };
    batch: number | null;
    cgpa: number | null;
    backlogs: number | null;
  };
  /** False when the student applied but no longer meets the role's criteria. */
  meetsCriteria: boolean;
  status: ApplicationStatusValue | null;
  statusLabel: string;
  currentRound: number | null;
  currentRoundLabel: string | null;
  /** Why the application was rejected, when the API records one. */
  rejectionReason?: string | null;
  appliedAt: string | null;
  updatedAt: string | null;
};

/** GET /api/drives/:id/students: one tab of the drive details student lists. */
export type DriveStudentsResponse = {
  driveId: string;
  roleId: string;
  group: DriveStudentGroup;
  tabs: { key: DriveStudentGroup; label: string; count: number }[];
  data: DriveStudentRow[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
};

export type UpdateApplicationRequest = {
  applicationId: string;
  status?: ApplicationStatusValue;
  /** 1-based round of the role's selection process; null clears it. */
  currentRound?: number | null;
  /** Only with status REJECTED (or on an already rejected application); empty clears it. */
  rejectionReason?: string | null;
};

/** GET /api/recommendations/filters: options for the Best Fit Recommendation filters. */
export type RecommendationFilterOptions = {
  drives: { value: string; label: string }[];
  departments: { value: string; label: string }[];
  batches: { value: number; label: string }[];
  jobRoles: { value: string; label: string }[];
};

/** Query parameters for GET /api/recommendations. Leave a field out for "All". */
export type RecommendationParams = {
  driveId?: string;
  departmentId?: string;
  batch?: number;
  jobRole?: string;
  page?: number;
  pageSize?: number;
};

export type RecommendationMatchBandKey = "HIGH" | "MEDIUM" | "LOW";

export type RecommendationRow = {
  roleId: string;
  driveId: string;
  jobRole: string;
  company: { id: string; name: string };
  ctcPackage: string;
  driveDate: string | null;
  driveDateLabel: string;
  driveTime: string | null;
  venue: string | null;
  status: "REGISTRATION_OPEN" | "REGISTRATION_CLOSED" | "DRAFT" | "COMPLETED";
  statusLabel: string;
  eligible: number;
  averageFitScore: number | null;
  match: { key: RecommendationMatchBandKey; label: string; color: string; count: number; percentage: number }[];
  departments: { department: { id: string | null; name: string }; eligible: number; percentage: number }[];
};

/** GET /api/recommendations: the Best Fit Recommendation cards and table. */
export type RecommendationResponse = {
  cards: { key: string; title: string; value: number; caption: string }[];
  matchBands: { key: RecommendationMatchBandKey; label: string; min: number; max: number; color: string }[];
  fitWeights: { skills: number; cgpa: number; backlogs: number; readiness: number };
  data: RecommendationRow[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
};

/** Header of the Drive Students screen: the drive and job role. */
export type RecommendationRoleHeader = {
  roleId: string;
  driveId: string;
  jobRole: string;
  company: { id: string; name: string };
  ctcPackage: string;
  driveDate: string | null;
  driveDateLabel: string;
  driveTime: string | null;
  venue: string | null;
  status: RecommendationRow["status"] | "CANCELLED";
  statusLabel: string;
  skills: { id: string; name: string }[];
};

/** One ranked student of a role (GET /api/recommendations/roles/:roleId/students). */
export type RecommendedStudent = {
  rank: number;
  studentId: string;
  name: string | null;
  registrationNumber: string;
  email: string;
  department: { id: string | null; name: string };
  batch: number | null;
  cgpa: number | null;
  backlogs: number | null;
  skills: { id: string; name: string; matched: boolean }[];
  fitScore: number;
  band: RecommendationMatchBandKey;
  breakdown: { skills: number; cgpa: number; backlogs: number; readiness: number };
  matchedSkills: number;
  totalSkills: number;
};

export type RoleStudentsParams = {
  roleId: string;
  band?: RecommendationMatchBandKey;
  search?: string;
  /** A department id, or "NONE" for students without a department. */
  departmentId?: string;
  batch?: number;
  page?: number;
  pageSize?: number;
};

export type RoleStudentsResponse = {
  role: RecommendationRoleHeader;
  summary: { eligible: number; match: RecommendationRow["match"] };
  matchBands: RecommendationResponse["matchBands"];
  fitWeights: RecommendationResponse["fitWeights"];
  filters: { departments: { value: string; label: string }[]; batches: { value: number; label: string }[] };
  data: RecommendedStudent[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
};

/** GET /api/recommendations/roles/:roleId/students/:studentId: the View Details pop-up. */
export type RoleStudentDetailResponse = {
  role: RecommendationRoleHeader;
  eligibleStudents: number;
  student: RecommendedStudent & {
    phone: string | null;
    resume: { url: string; fileName: string | null; mimeType: string | null } | null;
    projects: { id: string; title: string; projectType: string; technologies: string[] }[];
    internships: { id: string; title: string; companyName: string; startDate: string; endDate: string | null }[];
    missingSkills: { id: string; name: string }[];
    application: { id: string; status: ApplicationStatusValue; appliedAt: string } | null;
  };
};

/** GET /api/reports/filters */
export type ReportFilterOptions = {
  departments: { value: string; label: string }[];
  batches: { value: number; label: string }[];
  /** The current year when it is a batch, otherwise the latest batch. */
  defaultBatch: number | null;
};

export type ReportParams = { departmentId?: string; batch?: number; page?: number; pageSize?: number };

export type ReportCardKey =
  | "companiesVisited"
  | "drivesConducted"
  | "applications"
  | "studentsPlaced"
  | "rejected"
  | "placementRate";

export type ReportDriveHistoryRow = {
  company: { id: string; name: string };
  totalDrives: number;
  /** Conducted drives per calendar year, keyed by year. */
  drivesByYear: Record<string, number>;
  applications: number;
  studentsPlaced: number;
  rejected: number;
  reasons: { label: string; count: number }[];
};

/** GET /api/reports: everything on the Reports screen. */
export type ReportResponse = {
  scope: { departmentId: string | null; batch: number | null; label: string; summaryLabel: string; comparedWithBatch: number | null };
  cards: {
    key: ReportCardKey;
    title: string;
    value: number;
    valueLabel: string;
    change: { value: number | null; direction: "up" | "down" | "flat" | "none"; label: string };
  }[];
  overview: {
    stages: { key: string; label: string; count: number; percentage: number; caption: string }[];
    outcome: {
      total: number;
      totalLabel: string;
      placementRateLabel: string;
      segments: { key: string; label: string; color: string; count: number; percentage: number }[];
    };
  };
  driveHistory: {
    years: number[];
    data: ReportDriveHistoryRow[];
    totals: Omit<ReportDriveHistoryRow, "company" | "reasons">;
    pagination: { page: number; pageSize: number; total: number; totalPages: number };
  };
};

/** One row of the Track & Update Status screen (GET /api/drives/tracker). */
export type DriveTrackerRow = {
  id: string;
  /** Readable drive code, e.g. DRV-TCS-2026-DDE3. */
  code: string;
  company: { id: string; name: string };
  roles: { id: string; jobRole: string }[];
  roleLabel: string;
  driveDate: string;
  driveDateLabel: string;
  driveTime: string;
  venue: string;
  status: DriveStatus;
  statusLabel: string;
  applicants: number;
  /** Applications still Applied, Shortlisted or Interview. */
  pendingApplications: number;
  lastUpdated: string;
};

export type DriveTrackerResponse = {
  summary: { totalDrives: number; totalApplicants: number; ongoingDrives: number; completedDrives: number };
  statuses: { value: DriveStatus; label: string; count: number }[];
  data: DriveTrackerRow[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
};

export type DriveTrackerParams = { search?: string; status?: DriveStatus; page?: number; pageSize?: number };

/** One applicant of a drive (GET /api/drives/:id/tracker). */
export type DriveApplicantRow = {
  applicationId: string;
  student: {
    id: string;
    name: string | null;
    email: string;
    registrationNumber: string;
    department: { id: string | null; name: string };
    batch: number | null;
  };
  role: { id: string; jobRole: string };
  status: ApplicationStatusValue;
  statusLabel: string;
  currentRound: number | null;
  currentRoundLabel: string | null;
  /** Why the student was rejected; only set while the status is REJECTED. */
  rejectionReason: string | null;
  appliedAt: string;
  appliedOnLabel: string;
  updatedAt: string;
};

export type DriveApplicantsParams = {
  driveId: string;
  search?: string;
  status?: ApplicationStatusValue;
  /** A department id, or "NONE" for students without a department. */
  departmentId?: string;
  roleId?: string;
  page?: number;
  pageSize?: number;
};

export type DriveApplicantsResponse = {
  drive: DriveTrackerRow;
  statusCounts: { value: ApplicationStatusValue; label: string; count: number }[];
  filters: { departments: { value: string; label: string }[]; roles: { value: string; label: string }[] };
  /** Quick picks for the rejection reason: reasons used most, then common ones. */
  rejectionReasonSuggestions: string[];
  data: DriveApplicantRow[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
};

export type InsightTone = "positive" | "negative" | "attention";

/** The five Lumina Insights sections on the admin Dashboard. */
export type InsightSectionKey = "readiness" | "skillGap" | "compatibility" | "growth" | "actions";

export type InsightStudent = {
  id: string;
  name: string | null;
  email: string;
  registrationNumber: string;
  department: { id: string | null; name: string };
  batch: number | null;
  cgpa: number | null;
  backlogs: number | null;
  /** Placement readiness score (%): average of academics, technical skills, projects and interview performance. */
  readiness: number;
  applications: number;
  placed: boolean;
  /** Why this student is in the insight, e.g. "Missing Excel · readiness 64%". */
  reason: string;
};

export type LuminaInsight = {
  key: string;
  section: InsightSectionKey;
  /** The rule, e.g. READINESS_SCORE, SKILL_GAP, BEST_FIT, LEARN_SKILL, APPLY_REMINDER. */
  type: string;
  /** positive: good news; negative: a problem; attention: worth acting on. */
  tone: InsightTone;
  /** Next Best Actions only: 1 is the most important. */
  priority?: number;
  /** READINESS_SCORE only: the college average of each pillar (null: nothing to measure yet). */
  pillars?: { key: string; label: string; value: number | null }[];
  /** A finding about one department, or about the whole college. */
  scope: { type: "department" | "college"; department: { id: string | null; name: string } | null };
  /** College-wide insights: affected students per department, most first. */
  byDepartment?: { name: string; count: number }[];
  title: string;
  description: string;
  recommendation: string;
  actionLabel: string;
  /** "ai" when the recommendation was written by the local model, else "rules". */
  source: "ai" | "rules";
  metrics: Record<string, string | number>;
  studentCount: number;
  students?: InsightStudent[];
};

/** GET /api/admin/insights: Lumina Insights on the admin Dashboard. */
export type LuminaInsightsResponse = {
  generatedAt: string;
  /** offline: the AI model is out of service until retryAt; the insights carry standard recommendations. */
  ai: {
    status: "ready" | "generating" | "offline" | "failed" | "none";
    model: string;
    error: string | null;
    retryAt: string | null;
    written: number;
    total: number;
  };
  summary: {
    students: number;
    notEligible: number;
    /** College placement readiness score (%), or null with no students. */
    readinessScore: number | null;
    openRoles: number;
    insights: number;
  };
  /** The first insight of each section. */
  highlights: LuminaInsight[];
  groups: { key: InsightSectionKey; label: string; description: string; insights: LuminaInsight[] }[];
};

export type ApplicationStatusValue = "APPLIED" | "SHORTLISTED" | "INTERVIEW" | "REJECTED" | "SELECTED" | "WITHDRAWN";

export type StudentDashboardParams = {
  studentId: string;
  driveLimit?: number;
  recommendedLimit?: number;
  skillLimit?: number;
};

/** A sentence shown as `message` followed by `highlight` in bold. */
export type InsightSentence = { message: string; highlight: string };

/** source: "ai" when the model wrote the text, "rules" for the standard wording. */
export type InsightPoint = { key: string; text: string; source: "ai" | "rules" };

export type MissingSkill = {
  id: string;
  name: string;
  /** Active jobs for the student's department and batch that ask for it. */
  jobs: number;
  roles: { jobRole: string; company: string }[];
  /** One of the student's projects uses it, so it only has to be added to the profile. */
  inProject: boolean;
};

export type StudentAiInsightsResponse = {
  generatedAt: string;
  /** offline: the AI model is out of service until retryAt; standard advice is shown until it is ready. */
  ai: { status: "ready" | "generating" | "offline" | "failed" | "none"; model: string; error: string | null; retryAt: string | null };
  eligibility: InsightSentence & { eligible: number; total: number; notApplied: number };
  skillImprovement: InsightSentence & { kind: "unlock" | "match" | "none"; skill: { id: string; name: string } | null; jobs: number; inProject: boolean };
  missingSkills: InsightSentence & { skills: MissingSkill[]; jobs: number; relevantJobs: number };
  nextBestAction: {
    type:
      | "APPLY_CLOSING_SOON"
      | "COMPLETE_PROFILE"
      | "UPLOAD_RESUME"
      | "ADD_PROJECT_SKILL"
      | "APPLY_ELIGIBLE"
      | "LEARN_SKILL"
      | "ADD_PROJECT"
      | "ADD_INTERNSHIP"
      | "PREPARE";
    action: string;
    outcome: string;
    detail: string;
    source: "ai" | "rules";
    target: { type: "job"; jobId: string } | { type: "jobs" } | { type: "profile" };
  };
  /** Up to 3 points each. */
  sections: Record<"strengths" | "negatives" | "risks" | "improvements" | "todo" | "expectations", InsightPoint[]>;
};

export type StudentDashboardResponse = {
  placementOverview: {
    profileCompletion: { percentage: number; completedFields: number; totalFields: number; missingFields: string[] };
    placementReadiness: {
      percentage: number;
      relevantJobs: number;
      eligibleJobs: number;
      components: { profileCompletion: number; eligibilityRate: number | null; averageSkillMatch: number | null };
    };
    applicationActivity: {
      total: number;
      applied: number;
      shortlisted: number;
      interviews: number;
      offers: number;
      rejected: number;
      withdrawn: number;
    };
  };
  upcomingDrives: {
    counts: { ongoing: number; upcoming: number };
    totalJobs: number;
    items: {
      jobId: string;
      driveId: string;
      company: { id: string; name: string };
      jobRole: string;
      ctcPackage: string | null;
      driveDate: string | null;
      driveTime: string | null;
      driveStatus: DriveStatus;
      applyBy: string | null;
      daysLeft: number | null;
      application: { id: string; status: ApplicationStatusValue; appliedAt: string } | null;
    }[];
  };
  recommendedJobs: {
    total: number;
    items: {
      jobId: string;
      driveId: string;
      company: { id: string; name: string };
      jobRole: string;
      ctcPackage: string | null;
      match: JobRecord["match"];
      departments: { id: string; name: string }[];
      graduationYears: number[];
      applyBy: string | null;
      daysLeft: number | null;
    }[];
  };
  skillsInDemand: {
    totalCompanies: number;
    totalSkills: number;
    items: { skillId: string; skill: string; companyCount: number; studentHasSkill: boolean }[];
  };
};

export type ReviewDifficulty = "EASY" | "MODERATE" | "HARD";

/** The student's own review of a company, as the Applications screen gets it. */
export type MyCompanyReview = {
  id: string;
  driveRoleId: string | null;
  rating: number;
  comment: string | null;
  toughestRound: SelectionProcess | null;
  difficulty: ReviewDifficulty | null;
  advice: string | null;
  anonymous: boolean;
  updatedAt: string;
};

export type ApplicationRecord = {
  id: string;
  status: ApplicationStatusValue;
  appliedAt: string;
  updatedAt: string;
  /** selectionProcesses: the rounds a review of this job can name as the toughest. */
  job: Omit<JobRecord, "application"> & { selectionProcesses: SelectionProcess[] };
  /** The student's review of this job's company (GET /api/applications only); null when not reviewed yet. */
  companyReview?: MyCompanyReview | null;
};

export type ApplicationListParams = {
  studentId: string;
  status?: ApplicationStatusValue;
  search?: string;
  page?: number;
  pageSize?: number;
};

/** The student whose applications are listed, for the header of the officer's view. */
export type ApplicationStudentSummary = {
  id: string;
  name: string | null;
  email: string;
  registrationNumber: string;
  department: { id: string; name: string } | null;
  degree: { id: string; degreeName: string } | null;
  batch: number | null;
  semester: number | null;
};

export type ApplicationListResponse = {
  student: ApplicationStudentSummary;
  data: ApplicationRecord[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
  statusCounts: Record<"ALL" | ApplicationStatusValue, number>;
};

export type JobListResponse = {
  data: JobRecord[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
  filterOptions: {
    companies: { id: string; name: string }[];
    jobRoles: string[];
    jobLocations: string[];
    jobTypes: DriveJobType[];
  };
  missingProfileFields: string[];
};

/** GET /api/jobs/:roleId/match: "Your Match" and "Tips Before Applying" on the Job Details screen. */
export type JobMatchCheck = { key: string; status: "met" | "missing" | "info"; text: string };
export type JobTip = { key: string; text: string; action: { label: string; to: string } | null };
export type JobMatchResponse = {
  roleId: string;
  match: {
    percentage: number;
    label: "Excellent" | "Great" | "Good" | "Fair";
    headline: string;
    message: string;
    matchedSkills: number;
    totalSkills: number;
    missingSkills: { id: string; skill: string }[];
    checks: JobMatchCheck[];
    improveAction: { label: string; to: string } | null;
  };
  tips: JobTip[];
};

/**
 * GET /api/jobs/:roleId/insights: "Lumina's AI Placement Insights" on the Job Details screen.
 * Strengths, weaknesses, things to improve and tips before applying, written by the local AI model (Qwen) from the
 * student's and the job's data. `source: "rules"` is the standard wording, returned until the
 * model has answered or while it is out of service (see `ai.status`).
 */
export type JobAiInsightsResponse = {
  roleId: string;
  generatedAt: string;
  ai: StudentAiInsightsResponse["ai"];
  source: "ai" | "rules";
  summary: string;
  strengths: string[];
  weaknesses: string[];
  improvements: string[];
  /** Tips Before Applying: the same tips and links as GET /api/jobs/:roleId/match, reworded by the model when `tipsSource` is "ai". */
  tips: JobTip[];
  tipsSource: "ai" | "rules";
  signals: {
    matchPercentage: number;
    matchLabel: "Excellent" | "Great" | "Good" | "Fair";
    matchedSkills: number;
    totalSkills: number;
    missingSkills: string[];
    projects: number;
    relevantProjects: number;
    internships: number;
  };
};

/** GET /api/companies/:companyId/reviews: "Reviews from Students" on the Job Details screen. */
export type CompanyReview = {
  id: string;
  rating: number;
  comment: string | null;
  /** The student's name, or "Anonymous student". */
  author: string;
  /** Null for an anonymous review. */
  department: string | null;
  anonymous: boolean;
  driveRoleId: string | null;
  jobRole: string | null;
  toughestRound: { key: SelectionProcess; label: string } | null;
  difficulty: ReviewDifficulty | null;
  advice: string | null;
  /** What happened to the reviewer's application for that job. */
  outcome: { status: ApplicationStatusValue; label: string } | null;
  mine: boolean;
  createdAt: string;
  updatedAt: string;
};

/** POST /api/companies/:companyId/reviews: create or update the student's review. */
export type SaveCompanyReviewBody = {
  companyId: string;
  rating: number;
  comment: string | null;
  driveRoleId: string | null;
  toughestRound: SelectionProcess | null;
  difficulty: ReviewDifficulty | null;
  advice: string | null;
  anonymous: boolean;
};

/** GET /api/companies/:companyId/reviews/insights: "What past drives tell us", from the reviews. */
export type CompanyReviewInsightsResponse = {
  companyId: string;
  generatedAt: string;
  /** none: no review has a comment or advice for the AI model to read (or there are no reviews). */
  ai: StudentAiInsightsResponse["ai"];
  source: "ai" | "rules";
  summary: {
    reviews: number;
    averageRating: number | null;
    difficulty: Record<ReviewDifficulty, number>;
    /** Share of reviewers who rated it hard, 0 to 100; null when none rated the difficulty. */
    hardShare: number | null;
    offers: number;
    reviewersWithResult: number;
  };
  toughestRound: { key: SelectionProcess; label: string; count: number; share: number } | null;
  /** The AI briefing for candidates (standard wording when `source` is "rules"); null when there are no reviews. */
  briefing: {
    overview: string;
    expect: string[];
    challenges: string[];
    whatWorked: string[];
    prepTips: string[];
  } | null;
};
export type CompanyReviewsResponse = {
  company: { id: string; name: string };
  summary: { count: number; averageRating: number | null; distribution: Record<string, number> };
  data: CompanyReview[];
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
  viewer: { canReview: boolean; myReview: CompanyReview | null } | null;
};

export type NotificationType = "NEW_JOB" | "APPLICATION_STATUS" | "ANNOUNCEMENT";

/** A student's in-app notification (GET /api/notifications, and the socket's notification:new). */
export type StudentNotification = {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  driveRoleId: string | null;
  applicationId: string | null;
  applicationStatus: ApplicationStatusValue | null;
  readAt: string | null;
  read: boolean;
  createdAt: string;
};

/** Bell counts (total, newJobs, updates), plus unseenJobs: new jobs not yet seen on the Jobs
 * screen, shown as the "New update" badge on the sidebar's Jobs item. */
export type NotificationUnread = { total: number; newJobs: number; updates: number; announcements: number; unseenJobs: number };

export type NotificationListResponse = {
  data: StudentNotification[];
  unread: NotificationUnread;
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
};

export type NotificationListParams = {
  page?: number;
  pageSize?: number;
  type?: NotificationType;
  unreadOnly?: boolean;
};

// ---------------------------------------------------------------------------
// Announcements (Create Announcement screen). Sent by email, as in-app notifications, or both.

export type AnnouncementAudience = "ALL_STUDENTS" | "ELIGIBLE_STUDENTS" | "SELECTED_STUDENTS";
export type AnnouncementChannel = "EMAIL" | "SMS" | "WHATSAPP" | "IN_APP";
/** SENT: every delivery worked; PARTIAL: some failed; FAILED: it reached nobody (editable again). */
export type AnnouncementStatus = "DRAFT" | "SENT" | "PARTIAL" | "FAILED";

export type Announcement = {
  id: string;
  title: string;
  message: string;
  audience: AnnouncementAudience | null;
  departmentIds: string[];
  batches: number[];
  channels: AnnouncementChannel[];
  status: AnnouncementStatus;
  recipientCount: number;
  emailsSent: number;
  emailsFailed: number;
  /** Students who got it as an in-app notification. */
  inAppSent: number;
  lastError: string | null;
  sentAt: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: string | null;
};

export type AnnouncementOptions = {
  audiences: { value: AnnouncementAudience; label: string; description: string }[];
  departments: { id: string; name: string }[];
  batches: number[];
  channels: { value: AnnouncementChannel; label: string; available: boolean }[];
  email: { configured: boolean; fromEmail: string | null; fromName: string };
};

export type AnnouncementFilters = {
  audience: AnnouncementAudience;
  departmentIds?: string[];
  batches?: number[];
};

export type AnnouncementInput = {
  title: string;
  message: string;
  audience: AnnouncementAudience | null;
  departmentIds: string[];
  batches: number[];
  channels: AnnouncementChannel[];
  /** true: send it now through the chosen channels. */
  send?: boolean;
};

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, "") ?? "";

const rawBaseQuery = fetchBaseQuery({
    baseUrl: API_BASE_URL,
    prepareHeaders: (headers, { getState }) => {
      const state = getState() as { auth?: AuthCredentials | { accessToken: null } };
      const accessToken = state.auth?.accessToken;

      if (accessToken) {
        headers.set("Authorization", `Bearer ${accessToken}`);
      }

      // A request that sends a file sets its own Content-Type.
      if (!headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
      }
      return headers;
    },
  });

const baseQueryWithAuthExpiry: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (args, api, extraOptions) => {
  const result = await rawBaseQuery(args, api, extraOptions);
  const requestUrl = typeof args === "string" ? args : args.url;
  const isAuthenticationRequest = ["/api/users/login", "/api/users/refresh", "/api/users/logout"].some((path) => requestUrl.includes(path));

  if (result.error?.status === 401 && !isAuthenticationRequest) {
    api.dispatch(clearCredentials());
    api.dispatch(resetRole());

    if (typeof window !== "undefined" && window.location.pathname !== "/login") {
      window.sessionStorage.setItem(SESSION_EXPIRED_STORAGE_KEY, SESSION_EXPIRED_MESSAGE);
      window.location.assign("/login");
    }
  }

  return result;
};

export const authApi = createApi({
  reducerPath: "authApi",
  tagTypes: ["Users", "Students", "Skills", "Departments", "Degrees", "Companies", "Drives", "Jobs", "Applications", "Notifications", "Announcements", "Recruiter"],
  baseQuery: baseQueryWithAuthExpiry,
  endpoints: (builder) => ({
    login: builder.mutation<LoginResponse, LoginCredentials>({
      query: (credentials) => ({
        url: "/api/users/login",
        method: "POST",
        body: credentials,
      }),
    }),
    /** Emails a reset link. The answer is the same whether or not the account exists. */
    forgotPassword: builder.mutation<{ message: string }, { email: string }>({
      query: (body) => ({ url: "/api/users/forgot-password", method: "POST", body }),
    }),
    resetPassword: builder.mutation<{ message: string }, { token: string; password: string }>({
      query: (body) => ({ url: "/api/users/reset-password", method: "POST", body }),
    }),
    logout: builder.mutation<LogoutResponse, void>({
      query: () => ({
        url: "/api/users/logout",
        method: "POST",
      }),
    }),
    getUsers: builder.query<UserListResponse, UserListParams | void>({
      query: (params) => ({ url: "/api/users", params: params ?? undefined }),
      providesTags: (result) => result
        ? [{ type: "Users", id: "LIST" }, ...result.data.map((user) => ({ type: "Users" as const, id: user.userUuid }))]
        : [{ type: "Users", id: "LIST" }],
    }),
    createUser: builder.mutation<ManagedUser, CreateUserRequest>({
      query: (body) => ({
        url: "/api/users",
        method: "POST",
        body,
      }),
      invalidatesTags: [{ type: "Users", id: "LIST" }, { type: "Students", id: "LIST" }],
    }),
    updateUser: builder.mutation<ManagedUser, { userUuid: string; body: UpdateUserRequest }>({
      query: ({ userUuid, body }) => ({
        url: `/api/users/${userUuid}`,
        method: "PUT",
        body,
      }),
      invalidatesTags: (_result, _error, { userUuid }) => [
        { type: "Users", id: "LIST" },
        { type: "Users", id: userUuid },
        { type: "Students", id: "LIST" },
      ],
    }),
    /** Bulk drive create: one result per drive, in the order sent. */
    bulkCreateDrives: builder.mutation<BulkCreateDrivesResponse, BulkDriveInput[]>({
      query: (drives) => ({ url: "/api/drives/bulk", method: "POST", body: { drives } }),
      invalidatesTags: ["Drives", "Jobs", "Companies", "Departments", "Skills"],
    }),
    /** Bulk create (admin only): one result per row, in the order sent. */
    bulkCreateUsers: builder.mutation<BulkCreateUsersResponse, BulkUserInput[]>({
      query: (users) => ({ url: "/api/users/bulk", method: "POST", body: { users } }),
      invalidatesTags: [{ type: "Users", id: "LIST" }, { type: "Students", id: "LIST" }],
    }),
    deactivateUser: builder.mutation<unknown, string>({
      query: (userUuid) => ({
        url: `/api/users/${userUuid}`,
        method: "DELETE",
      }),
      invalidatesTags: [{ type: "Users", id: "LIST" }, { type: "Students", id: "LIST" }],
    }),
    getStudents: builder.query<StudentRecord[], StudentListFilters | void>({
      query: (filters) => ({ url: "/api/students", params: filters ?? undefined }),
      transformResponse: (response: unknown) => unwrapList<StudentRecord>(response, "students"),
      providesTags: (result) => result
        ? [{ type: "Students", id: "LIST" }, ...result.map((student) => ({ type: "Students" as const, id: student.studentUuid ?? student.studentId ?? student.id } ))]
        : [{ type: "Students", id: "LIST" }],
    }),
    /** One page of the admin students table, including accounts whose profile is not completed. */
    getStudentsPage: builder.query<StudentListPage, StudentListPageParams>({
      query: (params) => ({ url: "/api/students", params }),
      providesTags: [{ type: "Students", id: "LIST" }],
    }),
    getStudentFilterOptions: builder.query<StudentFilterOptions, void>({
      query: () => "/api/students/filters",
      providesTags: [{ type: "Students", id: "FILTERS" }, { type: "Departments", id: "LIST" }],
    }),
    getAdminDashboard: builder.query<AdminDashboard, { fromYear?: number; toYear?: number } | void>({
      query: (params) => ({ url: "/api/admin/dashboard", params: params ?? undefined }),
      providesTags: [
        { type: "Students", id: "LIST" },
        { type: "Applications", id: "LIST" },
        { type: "Drives", id: "LIST" },
      ],
    }),
    getStudentInsights: builder.query<StudentInsights, { departmentId?: string; batch?: number } | void>({
      // departmentId and batch narrow the Need Attention counts; the department chart stays campus-wide.
      query: (params) => ({ url: "/api/students/insights", params: params ?? undefined }),
      providesTags: [{ type: "Students", id: "INSIGHTS" }, { type: "Departments", id: "LIST" }],
    }),
    getAttentionStudents: builder.query<AttentionStudentsResponse, AttentionStudentsParams>({
      query: (params) => ({ url: "/api/students/insights/attention", params }),
      providesTags: [{ type: "Students", id: "INSIGHTS" }],
    }),
    getStudentProfile: builder.query<StudentProfileResponse, string>({
      query: (userId) => ({
        url: "/api/students/profile",
        params: { userId },
      }),
      providesTags: (_result, _error, userId) => [{ type: "Students", id: `profile-${userId}` }],
    }),
    createStudent: builder.mutation<StudentProfileRecord, StudentRequest & { name: string; registrationNumber: string }>({
      query: (body) => ({
        url: "/api/students",
        method: "POST",
        body,
      }),
      invalidatesTags: [
        { type: "Students", id: "LIST" },
        { type: "Students", id: "FILTERS" },
        { type: "Students", id: "INSIGHTS" },
      ],
    }),
    updateStudent: builder.mutation<StudentProfileRecord, { studentId: string; body: StudentRequest }>({
      query: ({ studentId, body }) => ({
        url: `/api/students/${studentId}`,
        method: "PUT",
        body,
      }),
      invalidatesTags: [
        { type: "Students", id: "LIST" },
        { type: "Students", id: "FILTERS" },
        { type: "Students", id: "INSIGHTS" },
      ],
    }),
    getStudentSkills: builder.query<SkillRecord[], string>({
      query: (studentId) => `/api/students/${studentId}/skills`,
      transformResponse: (response: unknown) => unwrapList<SkillRecord>(response, "skills"),
    }),
    replaceStudentSkills: builder.mutation<SkillRecord[], { studentId: string; skillIds: string[] }>({
      query: ({ studentId, skillIds }) => ({
        url: `/api/students/${studentId}/skills`,
        method: "PUT",
        body: { skillIds },
      }),
    }),
    // Uploads the PDF itself; it is stored in the database and replaces the old resume.
    uploadResumeFile: builder.mutation<{ resume: ResumeRecord }, { studentId: string; file: File }>({
      query: ({ studentId, file }) => ({
        url: `/api/students/${studentId}/resume/file`,
        method: "PUT",
        params: { fileName: file.name },
        headers: { "Content-Type": "application/pdf" },
        body: file,
      }),
      invalidatesTags: [
        { type: "Students", id: "LIST" },
        { type: "Students", id: "INSIGHTS" },
      ],
    }),
    deleteResume: builder.mutation<{ message: string }, string>({
      query: (studentId) => ({
        url: `/api/students/${studentId}/resume`,
        method: "DELETE",
      }),
      invalidatesTags: [
        { type: "Students", id: "LIST" },
        { type: "Students", id: "INSIGHTS" },
      ],
    }),
    getInternships: builder.query<InternshipRecord[], string>({
      query: (studentId) => `/api/students/${studentId}/internships`,
      transformResponse: (response: unknown) => unwrapList<InternshipRecord>(response, "internships"),
    }),
    createInternship: builder.mutation<InternshipRecord, { studentId: string; body: InternshipRequest }>({
      query: ({ studentId, body }) => ({
        url: `/api/students/${studentId}/internships`,
        method: "POST",
        body,
      }),
    }),
    updateInternship: builder.mutation<InternshipRecord, { studentId: string; id: string; body: InternshipRequest }>({
      query: ({ studentId, id, body }) => ({
        url: `/api/students/${studentId}/internships/${id}`,
        method: "PUT",
        body,
      }),
    }),
    deleteInternship: builder.mutation<unknown, { studentId: string; id: string }>({
      query: ({ studentId, id }) => ({
        url: `/api/students/${studentId}/internships/${id}`,
        method: "DELETE",
      }),
    }),
    getProjects: builder.query<ProjectRecord[], string>({
      query: (studentId) => `/api/students/${studentId}/projects`,
      transformResponse: (response: unknown) => unwrapList<ProjectRecord>(response, "projects"),
    }),
    createProject: builder.mutation<ProjectRecord, { studentId: string; body: ProjectRequest }>({
      query: ({ studentId, body }) => ({
        url: `/api/students/${studentId}/projects`,
        method: "POST",
        body,
      }),
    }),
    updateProject: builder.mutation<ProjectRecord, { studentId: string; id: string; body: ProjectRequest }>({
      query: ({ studentId, id, body }) => ({
        url: `/api/students/${studentId}/projects/${id}`,
        method: "PUT",
        body,
      }),
    }),
    deleteProject: builder.mutation<unknown, { studentId: string; id: string }>({
      query: ({ studentId, id }) => ({
        url: `/api/students/${studentId}/projects/${id}`,
        method: "DELETE",
      }),
    }),
    getSkills: builder.query<SkillRecord[], void>({
      query: () => "/api/skills",
      transformResponse: (response: unknown) => unwrapList<SkillRecord>(response, "skills"),
      providesTags: (result) => result
        ? [{ type: "Skills", id: "LIST" }, ...result.map((skill) => ({ type: "Skills" as const, id: skill.skillUuid ?? skill.skillId ?? skill.id }))]
        : [{ type: "Skills", id: "LIST" }],
    }),
    createSkill: builder.mutation<SkillRecord, CreateSkillRequest>({
      query: (body) => ({
        url: "/api/skills",
        method: "POST",
        body,
      }),
      transformResponse: (response: unknown) => unwrapEntity<SkillRecord>(response, "skill"),
      invalidatesTags: [{ type: "Skills", id: "LIST" }],
    }),
    updateSkill: builder.mutation<SkillRecord, { id: string | number; body: CreateSkillRequest }>({
      query: ({ id, body }) => ({
        url: `/api/skills/${id}`,
        method: "PUT",
        body,
      }),
      invalidatesTags: [{ type: "Skills", id: "LIST" }],
    }),
    deactivateSkill: builder.mutation<unknown, string | number>({
      query: (id) => ({
        url: `/api/skills/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: [{ type: "Skills", id: "LIST" }],
    }),
    getDepartments: builder.query<DepartmentRecord[], void>({
      query: () => "/api/departments",
      transformResponse: (response: unknown) => unwrapList<DepartmentRecord>(response, "departments"),
      providesTags: (result) => result
        ? [{ type: "Departments", id: "LIST" }, ...result.map((department) => ({ type: "Departments" as const, id: department.departmentUuid ?? department.departmentId ?? department.id }))]
        : [{ type: "Departments", id: "LIST" }],
    }),
    createDepartment: builder.mutation<DepartmentRecord, CreateDepartmentRequest>({
      query: (body) => ({
        url: "/api/departments",
        method: "POST",
        body,
      }),
      invalidatesTags: [{ type: "Departments", id: "LIST" }],
    }),
    updateDepartment: builder.mutation<DepartmentRecord, { id: string | number; body: CreateDepartmentRequest }>({
      query: ({ id, body }) => ({
        url: `/api/departments/${id}`,
        method: "PUT",
        body,
      }),
      invalidatesTags: [{ type: "Departments", id: "LIST" }],
    }),
    deactivateDepartment: builder.mutation<unknown, string | number>({
      query: (id) => ({
        url: `/api/departments/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: [{ type: "Departments", id: "LIST" }],
    }),
    getDegrees: builder.query<DegreeRecord[], void>({
      query: () => "/api/degrees",
      transformResponse: (response: unknown) => unwrapList<DegreeRecord>(response, "degrees"),
      providesTags: [{ type: "Degrees", id: "LIST" }],
    }),
    createDegree: builder.mutation<DegreeRecord, CreateDegreeRequest>({
      query: (body) => ({
        url: "/api/degrees",
        method: "POST",
        body,
      }),
      transformResponse: (response: unknown) => unwrapEntity<DegreeRecord>(response, "degree"),
      invalidatesTags: [{ type: "Degrees", id: "LIST" }],
    }),
    getCompanies: builder.query<CompanyRecord[], void>({
      query: () => "/api/companies",
      transformResponse: (response: unknown) => unwrapList<CompanyRecord>(response, "companies"),
      providesTags: (result) => result
        ? [{ type: "Companies", id: "LIST" }, ...result.map((company) => ({ type: "Companies" as const, id: company.companyUuid ?? company.companyId ?? company.id }))]
        : [{ type: "Companies", id: "LIST" }],
    }),
    createCompany: builder.mutation<CompanyRecord, CreateCompanyRequest>({
      query: (body) => ({
        url: "/api/companies",
        method: "POST",
        body,
      }),
      transformResponse: (response: unknown) => unwrapEntity<CompanyRecord>(response, "company"),
      invalidatesTags: [{ type: "Companies", id: "LIST" }],
    }),
    updateCompany: builder.mutation<CompanyRecord, { companyId: string; body: UpdateCompanyRequest }>({
      query: ({ companyId, body }) => ({
        url: `/api/companies/${companyId}`,
        method: "PUT",
        body,
      }),
      transformResponse: (response: unknown) => unwrapEntity<CompanyRecord>(response, "company"),
      // Drives show their company's name and website.
      invalidatesTags: [{ type: "Companies", id: "LIST" }, "Drives"],
    }),
    getDriveSummary: builder.query<DriveSummary, void>({
      query: () => "/api/drives/summary",
      providesTags: [{ type: "Drives", id: "LIST" }, { type: "Applications", id: "LIST" }],
    }),
    getDrives: builder.query<DriveListResponse, DriveListParams | void>({
      query: (params) => ({
        url: "/api/drives",
        params: params ?? undefined,
      }),
      transformResponse: (response: unknown) => {
        const drives = unwrapList<DriveRecord>(response, "drives");
        const pagination = (response as { pagination?: Partial<DrivePagination> } | null)?.pagination;

        return {
          drives,
          pagination: {
            page: pagination?.page ?? 1,
            pageSize: pagination?.pageSize ?? drives.length,
            total: pagination?.total ?? drives.length,
            totalPages: pagination?.totalPages ?? 1,
          },
        };
      },
      providesTags: (result) => result
        ? [{ type: "Drives", id: "LIST" }, ...result.drives.map((drive) => ({ type: "Drives" as const, id: drive.driveUuid ?? drive.driveId ?? drive.id }))]
        : [{ type: "Drives", id: "LIST" }],
    }),
    getJobs: builder.query<JobListResponse, JobListParams>({
      query: (params) => ({ url: "/api/jobs", params }),
      // Drive changes affect which jobs a student sees.
      providesTags: [{ type: "Drives", id: "LIST" }, { type: "Jobs", id: "LIST" }],
    }),
    getJob: builder.query<JobDetailRecord, { roleId: string; studentId: string }>({
      query: ({ roleId, studentId }) => ({ url: `/api/jobs/${roleId}`, params: { studentId } }),
      providesTags: (_result, _error, { roleId }) => [{ type: "Drives", id: "LIST" }, { type: "Jobs", id: roleId }],
    }),
    getJobAiInsights: builder.query<JobAiInsightsResponse, { roleId: string; studentId: string; refresh?: boolean }>({
      query: ({ roleId, studentId, refresh }) => ({ url: `/api/jobs/${roleId}/insights`, params: { studentId, ...(refresh ? { refresh: "true" } : {}) } }),
      // Same facts as the match: profile edits and drive changes change the insights.
      providesTags: (_result, _error, { roleId }) => [
        { type: "Jobs", id: roleId },
        { type: "Jobs", id: "LIST" },
        { type: "Drives", id: "LIST" },
        { type: "Students", id: "LIST" },
        "Skills",
      ],
    }),
    getJobMatch: builder.query<JobMatchResponse, { roleId: string; studentId: string }>({
      query: ({ roleId, studentId }) => ({ url: `/api/jobs/${roleId}/match`, params: { studentId } }),
      // Profile edits (skills, resume, projects) and drive changes change the match and tips.
      providesTags: (_result, _error, { roleId }) => [
        { type: "Jobs", id: roleId },
        { type: "Jobs", id: "LIST" },
        { type: "Drives", id: "LIST" },
        { type: "Students", id: "LIST" },
        "Skills",
      ],
    }),
    getAnnouncementOptions: builder.query<AnnouncementOptions, void>({
      query: () => "/api/announcements/options",
    }),
    /** How many students an audience reaches. */
    getAnnouncementRecipients: builder.query<{ count: number }, AnnouncementFilters>({
      query: ({ audience, departmentIds = [], batches = [] }) => ({
        url: "/api/announcements/recipients",
        params: {
          audience,
          ...(departmentIds.length ? { departmentIds: departmentIds.join(",") } : {}),
          ...(batches.length ? { batches: batches.join(",") } : {}),
        },
      }),
    }),
    getAnnouncements: builder.query<{ data: Announcement[]; pagination: { page: number; pageSize: number; total: number; totalPages: number } }, { status?: AnnouncementStatus; pageSize?: number } | void>({
      query: (params) => ({ url: "/api/announcements", params: params ?? undefined }),
      providesTags: [{ type: "Announcements", id: "LIST" }],
    }),
    /** Saves a draft, or sends at once with send: true. */
    createAnnouncement: builder.mutation<{ announcement: Announcement }, AnnouncementInput>({
      query: (body) => ({ url: "/api/announcements", method: "POST", body }),
      invalidatesTags: [{ type: "Announcements", id: "LIST" }],
    }),
    updateAnnouncement: builder.mutation<{ announcement: Announcement }, { id: string; body: AnnouncementInput }>({
      query: ({ id, body }) => ({ url: `/api/announcements/${id}`, method: "PUT", body }),
      invalidatesTags: [{ type: "Announcements", id: "LIST" }],
    }),
    deleteAnnouncement: builder.mutation<{ message: string }, string>({
      query: (id) => ({ url: `/api/announcements/${id}`, method: "DELETE" }),
      invalidatesTags: [{ type: "Announcements", id: "LIST" }],
    }),
    getCompanyReviews: builder.query<CompanyReviewsResponse, { companyId: string; pageSize?: number }>({
      query: ({ companyId, pageSize }) => ({ url: `/api/companies/${companyId}/reviews`, params: pageSize ? { pageSize } : undefined }),
      providesTags: (_result, _error, { companyId }) => [{ type: "Companies", id: `reviews:${companyId}` }],
    }),
    getCompanyReviewInsights: builder.query<CompanyReviewInsightsResponse, { companyId: string; refresh?: boolean }>({
      query: ({ companyId, refresh }) => ({ url: `/api/companies/${companyId}/reviews/insights`, params: refresh ? { refresh: "true" } : undefined }),
      providesTags: (_result, _error, { companyId }) => [{ type: "Companies", id: `reviews:${companyId}` }],
    }),
    // Students only. A new or edited review changes the company's reviews, their insights, and
    // the Add / Edit review button on the Applications screen.
    saveCompanyReview: builder.mutation<CompanyReview, SaveCompanyReviewBody>({
      query: ({ companyId, ...body }) => ({ url: `/api/companies/${companyId}/reviews`, method: "POST", body }),
      invalidatesTags: (_result, _error, { companyId }) => [
        { type: "Companies", id: `reviews:${companyId}` },
        { type: "Applications", id: "LIST" },
      ],
    }),
    // Students only. Live updates arrive over Socket.IO (see notifications/useNotificationSocket.ts),
    // which invalidates the "Notifications" tag.
    getNotifications: builder.query<NotificationListResponse, NotificationListParams | void>({
      query: (params) => ({ url: "/api/notifications", params: params ?? undefined }),
      providesTags: [{ type: "Notifications", id: "LIST" }],
    }),
    markNotificationRead: builder.mutation<{ notification: StudentNotification; unread: NotificationUnread }, string>({
      query: (id) => ({ url: `/api/notifications/${id}/read`, method: "PATCH" }),
      invalidatesTags: [{ type: "Notifications", id: "LIST" }],
    }),
    /** Marks every application update, or every announcement, as read. New jobs clear on the Jobs screen. */
    markAllNotificationsRead: builder.mutation<{ updated: number; unread: NotificationUnread }, Exclude<NotificationType, "NEW_JOB">>({
      query: (type) => ({ url: "/api/notifications/read-all", method: "PATCH", params: { type } }),
      invalidatesTags: [{ type: "Notifications", id: "LIST" }],
    }),
    /** The Jobs screen was opened: clears the sidebar's "New update" badge and marks the new jobs in the bell as read.
     * Callers patch the bell cache themselves (see notifications/useUnseenJobs.ts). */
    markJobsSeen: builder.mutation<{ updated: number; unread: NotificationUnread }, void>({
      query: () => ({ url: "/api/notifications/jobs-seen", method: "PATCH" }),
    }),
    getStudentDashboard: builder.query<StudentDashboardResponse, StudentDashboardParams>({
      query: (params) => ({ url: "/api/students/dashboard", params }),
      // Applying for a job, or a drive change, updates the drives, recommendations and activity counts.
      providesTags: [{ type: "Applications", id: "LIST" }, { type: "Jobs", id: "LIST" }, { type: "Drives", id: "LIST" }],
    }),
    getStudentAiInsights: builder.query<StudentAiInsightsResponse, { studentId: string; refresh?: boolean }>({
      query: ({ studentId, refresh }) => ({ url: "/api/students/dashboard/insights", params: { studentId, ...(refresh ? { refresh: "true" } : {}) } }),
      // Applying, or changing the profile (skills, CGPA, resume), changes the insights.
      providesTags: [{ type: "Applications", id: "LIST" }, { type: "Jobs", id: "LIST" }, { type: "Drives", id: "LIST" }, { type: "Students", id: "LIST" }, "Skills"],
    }),
    getApplications: builder.query<ApplicationListResponse, ApplicationListParams>({
      query: (params) => ({ url: "/api/applications", params }),
      providesTags: [{ type: "Applications", id: "LIST" }],
    }),
    applyForJob: builder.mutation<ApplicationRecord, { studentId: string; roleId: string }>({
      query: (body) => ({
        url: "/api/applications",
        method: "POST",
        body,
      }),
      invalidatesTags: (_result, _error, { roleId }) => [
        { type: "Applications", id: "LIST" },
        { type: "Jobs", id: "LIST" },
        { type: "Jobs", id: roleId },
      ],
    }),
    getDriveOverview: builder.query<DriveOverview, { driveId: string; roleId?: string }>({
      query: ({ driveId, roleId }) => ({ url: `/api/drives/${driveId}/overview`, params: roleId ? { roleId } : undefined }),
      providesTags: (_result, _error, { driveId }) => [
        { type: "Drives", id: driveId },
        { type: "Applications", id: "LIST" },
      ],
    }),
    getDriveStudents: builder.query<
      DriveStudentsResponse,
      { driveId: string; roleId?: string; group: DriveStudentGroup; search?: string; page?: number; pageSize?: number }
    >({
      query: ({ driveId, ...params }) => ({ url: `/api/drives/${driveId}/students`, params }),
      providesTags: (_result, _error, { driveId }) => [
        { type: "Drives", id: driveId },
        { type: "Applications", id: "LIST" },
      ],
    }),
    // A student withdraws their own application (APPLIED, SHORTLISTED or INTERVIEW only).
    withdrawApplication: builder.mutation<{ id: string; status: ApplicationStatusValue; updatedAt: string }, { applicationId: string; roleId: string }>({
      query: ({ applicationId }) => ({ url: `/api/applications/${applicationId}/withdraw`, method: "PATCH" }),
      invalidatesTags: (_result, _error, { roleId }) => [
        { type: "Applications", id: "LIST" },
        { type: "Jobs", id: roleId },
        { type: "Jobs", id: "LIST" },
        { type: "Notifications", id: "LIST" },
      ],
    }),
    updateApplication: builder.mutation<unknown, UpdateApplicationRequest>({
      query: ({ applicationId, ...body }) => ({ url: `/api/applications/${applicationId}`, method: "PATCH", body }),
      invalidatesTags: [
        { type: "Applications", id: "LIST" },
        { type: "Drives", id: "LIST" },
      ],
    }),
    getRecommendationFilters: builder.query<RecommendationFilterOptions, void>({
      query: () => "/api/recommendations/filters",
      providesTags: [{ type: "Drives", id: "LIST" }, { type: "Students", id: "LIST" }, { type: "Departments", id: "LIST" }],
    }),
    getRecommendations: builder.query<RecommendationResponse, RecommendationParams | void>({
      query: (params) => ({ url: "/api/recommendations", params: params ?? undefined }),
      providesTags: [{ type: "Drives", id: "LIST" }, { type: "Students", id: "LIST" }, { type: "Departments", id: "LIST" }],
    }),
    getRoleRecommendationStudents: builder.query<RoleStudentsResponse, RoleStudentsParams>({
      query: ({ roleId, ...params }) => ({ url: `/api/recommendations/roles/${roleId}/students`, params }),
      providesTags: [{ type: "Drives", id: "LIST" }, { type: "Students", id: "LIST" }],
    }),
    getRoleRecommendationStudent: builder.query<RoleStudentDetailResponse, { roleId: string; studentId: string }>({
      query: ({ roleId, studentId }) => `/api/recommendations/roles/${roleId}/students/${studentId}`,
      providesTags: [{ type: "Drives", id: "LIST" }, { type: "Students", id: "LIST" }, { type: "Applications", id: "LIST" }],
    }),
    getReportFilters: builder.query<ReportFilterOptions, void>({
      query: () => "/api/reports/filters",
      providesTags: [{ type: "Students", id: "LIST" }, { type: "Drives", id: "LIST" }, { type: "Departments", id: "LIST" }],
    }),
    getReport: builder.query<ReportResponse, ReportParams>({
      query: (params) => ({ url: "/api/reports", params }),
      providesTags: [
        { type: "Students", id: "LIST" },
        { type: "Drives", id: "LIST" },
        { type: "Applications", id: "LIST" },
        { type: "Departments", id: "LIST" },
      ],
    }),
    getDriveTracker: builder.query<DriveTrackerResponse, DriveTrackerParams>({
      query: (params) => ({ url: "/api/drives/tracker", params }),
      providesTags: [{ type: "Drives", id: "LIST" }, { type: "Applications", id: "LIST" }],
    }),
    updateDriveStatuses: builder.mutation<
      { message: string; updated: number; drives: { id: string; status: DriveStatus; statusLabel: string; updatedAt: string }[] },
      { driveIds: string[]; status: DriveStatus }
    >({
      query: (body) => ({ url: "/api/drives/status", method: "PATCH", body }),
      invalidatesTags: [{ type: "Drives", id: "LIST" }, { type: "Jobs", id: "LIST" }],
    }),
    getDriveApplicants: builder.query<DriveApplicantsResponse, DriveApplicantsParams>({
      query: ({ driveId, ...params }) => ({ url: `/api/drives/${driveId}/tracker`, params }),
      providesTags: (_result, _error, { driveId }) => [
        { type: "Drives", id: driveId },
        { type: "Applications", id: "LIST" },
      ],
    }),
    updateApplicationStatuses: builder.mutation<
      { message: string; updated: number; applications: { id: string; status: ApplicationStatusValue; currentRound: number | null; rejectionReason: string | null; updatedAt: string }[] },
      { applicationIds: string[]; status?: ApplicationStatusValue; currentRound?: number | null; rejectionReason?: string | null }
    >({
      query: (body) => ({ url: "/api/applications/status", method: "PATCH", body }),
      // Statuses feed the tracker, drive details, dashboard, students and reports screens.
      invalidatesTags: [
        { type: "Applications", id: "LIST" },
        { type: "Drives", id: "LIST" },
        { type: "Students", id: "LIST" },
      ],
    }),
    getLuminaInsights: builder.query<LuminaInsightsResponse, { refresh?: boolean } | void>({
      query: (params) => ({ url: "/api/admin/insights", params: params?.refresh ? { refresh: "true" } : undefined }),
      providesTags: [{ type: "Students", id: "LIST" }, { type: "Applications", id: "LIST" }, { type: "Drives", id: "LIST" }],
    }),
    getDrive: builder.query<DriveDetailRecord, string>({
      query: (driveId) => `/api/drives/${driveId}`,
      transformResponse: (response: unknown) => unwrapEntity<DriveDetailRecord>(response, "drive"),
      providesTags: (_result, _error, driveId) => [{ type: "Drives", id: driveId }],
    }),
    createDrive: builder.mutation<DriveRecord, CreateDriveRequest>({
      query: (body) => ({
        url: "/api/drives",
        method: "POST",
        body,
      }),
      transformResponse: (response: unknown) => unwrapEntity<DriveRecord>(response, "drive"),
      invalidatesTags: [{ type: "Drives", id: "LIST" }],
    }),
    updateDrive: builder.mutation<DriveDetailRecord, { driveId: string; body: UpdateDriveRequest }>({
      query: ({ driveId, body }) => ({
        url: `/api/drives/${driveId}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: (_result, _error, { driveId }) => [{ type: "Drives", id: "LIST" }, { type: "Drives", id: driveId }],
    }),
    deleteDrive: builder.mutation<unknown, string>({
      query: (driveId) => ({
        url: `/api/drives/${driveId}`,
        method: "DELETE",
      }),
      invalidatesTags: [{ type: "Drives", id: "LIST" }],
    }),
    addDriveRole: builder.mutation<DriveDetailRole, { driveId: string; body: CreateDriveRoleRequest }>({
      query: ({ driveId, body }) => ({
        url: `/api/drives/${driveId}/roles`,
        method: "POST",
        body,
      }),
      invalidatesTags: (_result, _error, { driveId }) => [{ type: "Drives", id: "LIST" }, { type: "Drives", id: driveId }],
    }),
    updateDriveRole: builder.mutation<DriveDetailRole, { driveId: string; roleId: string; body: UpdateDriveRoleRequest }>({
      query: ({ driveId, roleId, body }) => ({
        url: `/api/drives/${driveId}/roles/${roleId}`,
        method: "PATCH",
        body,
      }),
      invalidatesTags: (_result, _error, { driveId }) => [{ type: "Drives", id: "LIST" }, { type: "Drives", id: driveId }],
    }),
    deleteDriveRole: builder.mutation<unknown, { driveId: string; roleId: string }>({
      query: ({ driveId, roleId }) => ({
        url: `/api/drives/${driveId}/roles/${roleId}`,
        method: "DELETE",
      }),
      invalidatesTags: (_result, _error, { driveId }) => [{ type: "Drives", id: "LIST" }, { type: "Drives", id: driveId }],
    }),
    /** Adds a role's JD as a PDF (up to 5 MB), or replaces it. Clears the typed job description. */
    uploadDriveRoleJd: builder.mutation<{ roleId: string; jdPdfUrl: string; jdFile: DriveRoleJdFile }, { driveId: string; roleId: string; file: File }>({
      query: ({ driveId, roleId, file }) => ({
        url: `/api/drives/${driveId}/roles/${roleId}/jd`,
        method: "PUT",
        params: { fileName: file.name },
        headers: { "Content-Type": "application/pdf" },
        body: file,
      }),
      invalidatesTags: (_result, _error, { driveId, roleId }) => [
        { type: "Drives", id: "LIST" },
        { type: "Drives", id: driveId },
        { type: "Jobs", id: roleId },
      ],
    }),
    /** Removes a role's uploaded JD PDF. */
    deleteDriveRoleJd: builder.mutation<{ message: string }, { driveId: string; roleId: string }>({
      query: ({ driveId, roleId }) => ({
        url: `/api/drives/${driveId}/roles/${roleId}/jd`,
        method: "DELETE",
      }),
      invalidatesTags: (_result, _error, { driveId, roleId }) => [
        { type: "Drives", id: "LIST" },
        { type: "Drives", id: driveId },
        { type: "Jobs", id: roleId },
      ],
    }),
    getRecruiterProfile: builder.query<RecruiterProfileResponse, void>({
      query: () => "/api/recruiter/me",
      providesTags: [{ type: "Recruiter", id: "PROFILE" }],
    }),
    getRecruiterDashboard: builder.query<RecruiterDashboardResponse, void>({
      query: () => "/api/recruiter/dashboard",
      providesTags: [{ type: "Recruiter", id: "APPLICATIONS" }],
    }),
    getRecruiterRoleApplicants: builder.query<RecruiterRoleApplicantsResponse, string>({
      query: (roleId) => `/api/recruiter/roles/${roleId}/applicants`,
      providesTags: [{ type: "Recruiter", id: "APPLICATIONS" }],
    }),
    getRecruiterStudent: builder.query<RecruiterStudentResponse, string>({
      query: (studentId) => `/api/recruiter/students/${studentId}`,
      providesTags: [{ type: "Recruiter", id: "APPLICATIONS" }],
    }),
    /** A status change also notifies the student. Every recruiter count and list refetches. */
    updateRecruiterApplication: builder.mutation<{ id: string; status: RecruiterApplicationStatus; rejectionReason: string | null; updatedAt: string }, RecruiterApplicationUpdate>({
      query: ({ id, ...body }) => ({ url: `/api/recruiter/applications/${id}`, method: "PATCH", body }),
      invalidatesTags: [{ type: "Recruiter", id: "APPLICATIONS" }],
    }),
    /** Detonator (admin only): deletes every record of one table. */
    detonate: builder.mutation<DetonateResponse, DetonatorTarget>({
      query: (target) => ({ url: `/api/detonator/${target}`, method: "DELETE" }),
      invalidatesTags: (_result, _error, target) => detonatorInvalidates[target],
    }),
    /**
     * The full reset (admin only): deletes every record in every table, then recreates the
     * default admin. Every login stops working, so the caller logs out afterwards; nothing
     * is invalidated here, to avoid refetching with a dead token.
     */
    detonateEverything: builder.mutation<DetonateResponse, void>({
      query: () => ({ url: "/api/detonator/all", method: "DELETE" }),
    }),
  }),
});

export type BackendUserRole = "STUDENT" | "PLACEMENT_OFFICER" | "ADMIN" | "RECRUITER";

export type BulkUserInput = { email: string; password: string; role: BackendUserRole };

export type BulkUserResultStatus = "created" | "restored" | "skipped" | "failed";

/** POST /api/users/bulk */
export type BulkCreateUsersResponse = {
  message: string;
  summary: { total: number; created: number; restored: number; skipped: number; failed: number };
  /** One per row sent, in the same order; `row` is 1-based. */
  results: { row: number; email: string; role: string; status: BulkUserResultStatus; message: string | null }[];
};

/** One drive of POST /api/drives/bulk: company, departments and skills by name. */
export type BulkDriveInput = {
  ref: string;
  company: { name: string; location?: string | null };
  driveDate: string;
  driveTime: string;
  venue: string;
  registrationEndDate: string;
  status: DriveStatus;
  roles: {
    jobRole: string;
    jobLocation: string;
    jobType: string;
    ctcPackage: string;
    numberOfOpenings: number;
    graduationYears: number[];
    minimumCgpa: number;
    maximumBacklogs: number;
    degrees: string[];
    departments: string[];
    skills: string[];
    selectionProcesses: string[];
    otherCriteria: string[];
    jobDescription?: string | null;
    jdPdfUrl?: string | null;
  }[];
};

export type BulkCreateDrivesResponse = {
  message: string;
  summary: { total: number; created: number; skipped: number; failed: number; rolesCreated: number };
  /** One per drive sent, in the same order. */
  results: {
    index: number;
    ref: string | null;
    company: string;
    roles: number;
    status: "created" | "skipped" | "failed";
    message: string | null;
    driveId?: string;
    /** What the upload had to create because it did not exist yet. */
    created?: { company: string | null; departments: string[]; skills: string[] };
  }[];
};

export type DetonatorTarget =
  | "drives"
  | "jobs"
  | "applications"
  | "companies"
  | "students"
  | "users"
  | "degrees"
  | "departments"
  | "skills";

/** What each detonator target deletes or clears, so those screens refetch. */
const detonatorInvalidates = {
  drives: ["Drives", "Jobs", "Applications", "Students"],
  jobs: ["Drives", "Jobs", "Applications", "Students"],
  applications: ["Applications", "Drives", "Jobs", "Students"],
  companies: ["Companies", "Drives", "Jobs", "Applications", "Students"],
  students: ["Students", "Users", "Applications", "Drives", "Jobs"],
  users: ["Users", "Students", "Applications", "Drives", "Jobs"],
  degrees: ["Degrees", "Students"],
  departments: ["Departments", "Students", "Drives", "Jobs"],
  skills: ["Skills", "Students", "Drives", "Jobs"],
} as const satisfies Record<
  DetonatorTarget,
  readonly ("Users" | "Students" | "Skills" | "Departments" | "Degrees" | "Companies" | "Drives" | "Jobs" | "Applications")[]
>;

export type DetonateResponse = {
  message: string;
  /** Count per kind of record, e.g. { drives: 12, roles: 30, applications: 245 }. */
  deleted: Record<string, number>;
};

export const {
  useGetRecruiterProfileQuery,
  useGetRecruiterDashboardQuery,
  useGetRecruiterRoleApplicantsQuery,
  useGetRecruiterStudentQuery,
  useUpdateRecruiterApplicationMutation,
  useGetJobAiInsightsQuery,
  useLazyGetJobAiInsightsQuery,
  useGetJobMatchQuery,
  useGetCompanyReviewsQuery,
  useGetCompanyReviewInsightsQuery,
  useLazyGetCompanyReviewInsightsQuery,
  useSaveCompanyReviewMutation,
  useGetNotificationsQuery,
  useGetAnnouncementOptionsQuery,
  useGetAnnouncementRecipientsQuery,
  useGetAnnouncementsQuery,
  useCreateAnnouncementMutation,
  useUpdateAnnouncementMutation,
  useDeleteAnnouncementMutation,
  useMarkNotificationReadMutation,
  useMarkAllNotificationsReadMutation,
  useMarkJobsSeenMutation,
  useLoginMutation,
  useForgotPasswordMutation,
  useResetPasswordMutation,
  useLogoutMutation,
  useGetUsersQuery,
  useLazyGetUsersQuery,
  useCreateUserMutation,
  useUpdateUserMutation,
  useDeactivateUserMutation,
  useGetStudentsQuery,
  useGetStudentsPageQuery,
  useGetAttentionStudentsQuery,
  useLazyGetStudentsPageQuery,
  useGetStudentFilterOptionsQuery,
  useGetStudentInsightsQuery,
  useGetAdminDashboardQuery,
  useGetLuminaInsightsQuery,
  useLazyGetLuminaInsightsQuery,
  useGetStudentProfileQuery,
  useCreateStudentMutation,
  useUpdateStudentMutation,
  useGetStudentSkillsQuery,
  useReplaceStudentSkillsMutation,
  useUploadResumeFileMutation,
  useDeleteResumeMutation,
  useGetInternshipsQuery,
  useCreateInternshipMutation,
  useUpdateInternshipMutation,
  useDeleteInternshipMutation,
  useGetProjectsQuery,
  useCreateProjectMutation,
  useUpdateProjectMutation,
  useDeleteProjectMutation,
  useGetSkillsQuery,
  useCreateSkillMutation,
  useUpdateSkillMutation,
  useDeactivateSkillMutation,
  useGetDepartmentsQuery,
  useCreateDepartmentMutation,
  useUpdateDepartmentMutation,
  useDeactivateDepartmentMutation,
  useGetDegreesQuery,
  useCreateDegreeMutation,
  useGetCompaniesQuery,
  useCreateCompanyMutation,
  useUpdateCompanyMutation,
  useGetDrivesQuery,
  useLazyGetDrivesQuery,
  useGetDriveSummaryQuery,
  useGetDriveQuery,
  useGetDriveTrackerQuery,
  useUpdateDriveStatusesMutation,
  useGetDriveApplicantsQuery,
  useUpdateApplicationStatusesMutation,
  useGetReportFiltersQuery,
  useGetReportQuery,
  useLazyGetReportQuery,
  useGetRecommendationFiltersQuery,
  useGetRecommendationsQuery,
  useLazyGetRecommendationsQuery,
  useGetRoleRecommendationStudentsQuery,
  useLazyGetRoleRecommendationStudentsQuery,
  useGetRoleRecommendationStudentQuery,
  useGetDriveOverviewQuery,
  useGetDriveStudentsQuery,
  useUpdateApplicationMutation,
  useWithdrawApplicationMutation,
  useGetJobsQuery,
  useGetJobQuery,
  useGetApplicationsQuery,
  useGetStudentDashboardQuery,
  useGetStudentAiInsightsQuery,
  useLazyGetStudentAiInsightsQuery,
  useApplyForJobMutation,
  useCreateDriveMutation,
  useUpdateDriveMutation,
  useDeleteDriveMutation,
  useAddDriveRoleMutation,
  useUpdateDriveRoleMutation,
  useDeleteDriveRoleMutation,
  useUploadDriveRoleJdMutation,
  useDeleteDriveRoleJdMutation,
  useDetonateMutation,
  useDetonateEverythingMutation,
  useBulkCreateUsersMutation,
  useBulkCreateDrivesMutation,
} = authApi;
