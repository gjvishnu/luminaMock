import {
  ArrowLeft,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  Clock3,
  Eye,
  FileText,
  Home,
  LoaderCircle,
  Pencil,
  Plus,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "material-react-toastify";
import {
  type CompanyRecord,
  type CreateDriveRoleRequest,
  type DepartmentRecord,
  type DriveDetailRecord,
  type DriveDetailRole,
  type DriveJobType,
  type DriveStatus,
  type SelectionProcess,
  type SkillRecord,
  useAddDriveRoleMutation,
  useCreateCompanyMutation,
  useCreateDegreeMutation,
  useCreateDepartmentMutation,
  useCreateDriveMutation,
  useCreateSkillMutation,
  useDeleteDriveRoleMutation,
  useUploadDriveRoleJdMutation,
  useGetCompaniesQuery,
  useGetDegreesQuery,
  useGetDepartmentsQuery,
  useGetSkillsQuery,
  useUpdateCompanyMutation,
  useUpdateDriveMutation,
  useUpdateDriveRoleMutation,
} from "../redux/api";
import { type CatalogModalKind, CatalogModal, FieldError, FieldLabel, InputField, SearchableDropdown, SkillsPicker } from "./formFields";
import { getCatalogRecordId, getCatalogRecordLabel, getChangedFields, mergeCatalog } from "./formHelpers";
import { PdfPreviewModal, type PdfSource } from "./student/shared/PdfPreviewModal";
import { formatFileSize } from "./student/shared/pdfFile";

type JdFile = {
  name: string;
  size: string;
  /** A PDF picked on this screen; it is uploaded when the drive is saved. */
  file?: File;
  /** The PDF is stored in Lumina and `url` is its download API (needs the login token). */
  stored?: boolean;
  /** Download API of a stored PDF, or a link to a file kept elsewhere. Empty for a picked file. */
  url: string;
};

// Largest JD PDF the server accepts.
const MAX_JD_BYTES = 5 * 1024 * 1024;

// Each role section contains Job Role Info + Eligibility + Role Details
type CtcUnit = "LPA" | "per month";

type RoleSection = {
  id: string;
  // Set for roles that already exist on the server
  roleId?: string;
  // Job Role Info
  jobRole: string;
  jobLocation: string;
  jobType: string;
  ctc: string;
  ctcUnit: CtcUnit;
  skills: string[];
  openings: string;
  // Eligibility Criteria
  departments: string[];
  batch: string;
  minimumCgpa: string;
  maximumBacklogs: string;
  degrees: string[];
  otherCriteria: string;
  // Role Details
  jobDescription: string;
  jdFile: JdFile | null;
  selectionProcesses: string[];
};

const isActive = (record: { status?: string }) => record.status !== "INACTIVE";

const jobTypeOptions = ["FULL_TIME", "PART_TIME", "INTERNSHIP", "CONTRACT", "APPRENTICESHIP"];
const batchOptions = ["2028", "2027", "2026", "2025", "2024", "2023"];
const driveStatusOptions = ["DRAFT", "UPCOMING", "ONGOING"];
const editDriveStatusOptions = [...driveStatusOptions, "COMPLETED", "CANCELLED"];
const selectionProcessOptions = [
  "ONLINE_ASSESSMENT",
  "APTITUDE_TEST",
  "TECHNICAL_TEST",
  "GROUP_DISCUSSION",
  "TECHNICAL_INTERVIEW",
  "HR_INTERVIEW",
  "MANAGERIAL_INTERVIEW",
  "CASE_STUDY",
  "CODING_ROUND",
  "OTHER",
];

const defaultRoleSection = (): RoleSection => ({
  id: "role-" + Date.now() + "-" + Math.random(),
  jobRole: "",
  jobLocation: "",
  jobType: "",
  ctc: "",
  ctcUnit: "LPA",
  skills: [],
  openings: "",
  departments: [],
  batch: "",
  minimumCgpa: "",
  maximumBacklogs: "",
  degrees: [],
  otherCriteria: "",
  jobDescription: "",
  jdFile: null,
  selectionProcesses: [],
});

const toDateInput = (value?: string | null) => value?.slice(0, 10) ?? "";
const toDateTime = (value: string) => `${value}T00:00:00.000Z`;
// Local YYYY-MM-DD, the format a date input uses.
const todayInput = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
};

// Date rules shared by the live checks and the review step. The server also rejects a
// registration end date after the drive date.
function getDriveDateErrors(driveDate: string, registrationEndDate: string, status: string) {
  const errors: Record<string, string> = {};
  if (driveDate && status === "UPCOMING" && driveDate < todayInput()) {
    errors.driveDate = "An upcoming drive cannot have a past date. Change the date or the status.";
  }
  if (driveDate && registrationEndDate && registrationEndDate > driveDate) {
    errors.registrationEndDate = "Registration end date cannot be after the drive date.";
  }
  return errors;
}

// Number inputs keep only what the field can hold, so letters never get in.
const digitsOnly = (value: string) => value.replace(/\D/g, "");
const decimalOnly = (value: string) => {
  const [whole, ...fraction] = value.replace(/[^\d.]/g, "").split(".");
  return fraction.length > 0 ? `${whole}.${fraction.join("").slice(0, 2)}` : whole;
};

// Text fields: place names take letters only; names and venues may also hold numbers ("Block 3").
const lettersOnly = (value: string) => value.replace(/[^\p{L}\s.,'&()/-]/gu, "");
const lettersAndNumbers = (value: string) => value.replace(/[^\p{L}\p{N}\s.,'&()/#+-]/gu, "");
const hasLetter = (value: string) => /\p{L}/u.test(value);

// About Company and the typed JD hold at most this many words; the server checks the same.
const WORD_LIMIT = 200;
const countWords = (text: string) => (text.trim() ? text.trim().split(/\s+/).length : 0);
// The box stops taking text at WORD_LIMIT words: once the last word is finished (a space
// after it), nothing more can be typed, only deleted or replaced. A paste that runs over
// keeps its first WORD_LIMIT words and ends the last one, so no letters can be added to it.
const limitWords = (text: string, previous: string) => {
  const words = [...text.matchAll(/\S+/g)];
  const full = countWords(previous) >= WORD_LIMIT;
  if (words.length > WORD_LIMIT) {
    if (full) return previous;
    const last = words[WORD_LIMIT - 1];
    return `${text.slice(0, (last.index ?? 0) + last[0].length)} `;
  }
  if (full && /\s$/.test(previous) && text.length > previous.length) return previous;
  return text;
};

const isWebsite = (value: string) => {
  try {
    const url = new URL(/^[a-z]+:\/\//i.test(value) ? value : `https://${value}`);
    return (url.protocol === "https:" || url.protocol === "http:") && /^[^.]+(\.[^.]+)+$/.test(url.hostname);
  } catch {
    return false;
  }
};

// Saved CTCs read like "6.5 LPA" or "25000 per month": the form edits the amount and the unit apart.
function splitCtc(value: string): { ctc: string; ctcUnit: CtcUnit } {
  const match = value.replace(/,/g, "").trim().match(/^(\d+(?:\.\d+)?)\s*(lpa|(?:per|\/)\s*month)?$/i);
  if (!match) return { ctc: value, ctcUnit: "LPA" };
  return { ctc: match[1], ctcUnit: /month/i.test(match[2] ?? "") ? "per month" : "LPA" };
}

const toText = (value?: string | number | null) => (value === null || value === undefined ? "" : String(value));

function toRoleSection(role: DriveDetailRole): RoleSection {
  return {
    id: String(role.id),
    roleId: String(role.id),
    jobRole: toText(role.jobRole),
    jobLocation: toText(role.jobLocation),
    jobType: toText(role.jobType),
    ...splitCtc(toText(role.ctcPackage)),
    skills: (role.skills ?? []).map(getCatalogRecordId),
    openings: toText(role.numberOfOpenings),
    departments: (role.departments ?? []).map(getCatalogRecordId),
    batch: (role.graduationYears ?? []).join(", "),
    minimumCgpa: toText(role.minimumCgpa),
    maximumBacklogs: toText(role.maximumBacklogs),
    degrees: role.degrees ?? [],
    otherCriteria: (role.otherCriteria ?? []).join(", "),
    jobDescription: toText(role.jobDescription),
    jdFile: role.jdFile
      ? { name: role.jdFile.fileName, size: formatFileSize(role.jdFile.fileSize), url: role.jdPdfUrl ?? "", stored: true }
      : role.jdPdfUrl
        ? { name: role.jdPdfUrl.split("/").pop() || "Job description", size: "Link", url: role.jdPdfUrl }
        : null,
    selectionProcesses: role.selectionProcesses ?? [],
  };
}

function toRolePayload(role: RoleSection): CreateDriveRoleRequest {
  return {
    jobRole: role.jobRole.trim(),
    jobLocation: role.jobLocation.trim(),
    jobType: role.jobType as DriveJobType,
    ctcPackage: `${role.ctc.trim()} ${role.ctcUnit}`,
    numberOfOpenings: Number(role.openings),
    departments: role.departments,
    graduationYears: role.batch.split(", ").map(Number),
    minimumCgpa: Number(role.minimumCgpa),
    maximumBacklogs: Number(role.maximumBacklogs),
    degrees: role.degrees,
    otherCriteria: role.otherCriteria.trim() ? [role.otherCriteria.trim()] : [],
    // A role has either a typed JD or a PDF, never both.
    jobDescription: role.jdFile ? undefined : role.jobDescription.trim() || undefined,
    // Uploaded and picked PDFs go through the JD upload API; only a link elsewhere is sent here.
    jdPdfUrl: !role.jdFile ? null : isJdLink(role.jdFile) ? role.jdFile.url : undefined,
    selectionProcesses: role.selectionProcesses as SelectionProcess[],
    skillIds: role.skills,
  };
}

// A JD kept elsewhere (a link), rather than a PDF stored in Lumina or picked on this screen.
function isJdLink(file: JdFile) {
  return !file.file && !file.stored;
}

// The JD as it is once its picked PDF has been uploaded.
function storedJdFile(file: JdFile, driveId: string, roleId: string): JdFile {
  return { name: file.name, size: file.size, url: `/api/drives/${driveId}/roles/${roleId}/jd`, stored: true };
}

function getCompanyId(company: CompanyRecord) {
  return String(company.companyUuid ?? company.companyId ?? company.id ?? "");
}

function formatCatalogValues(values: string[], options: (SkillRecord | DepartmentRecord)[]) {
  return values.map((value) => {
    const option = options.find((item) => getCatalogRecordId(item) === value);
    return option ? getCatalogRecordLabel(option) : value;
  }).join(", ");
}

function getApiErrorMessage(error: unknown, fallback: string) {
  if (typeof error === "object" && error !== null && "data" in error) {
    const data = (error as { data?: { message?: string } | string }).data;
    if (typeof data === "string") return data;
    if (data?.message) return data.message;
  }

  return fallback;
}

type FieldErrors = Record<string, string>;

export const AddDrive = ({ drive }: { drive?: DriveDetailRecord }) => {
  const isEditMode = Boolean(drive);
  const saveLabel = isEditMode ? "Save Changes" : "Save Drive";
  const navigate = useNavigate();
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const pageRef = useRef<HTMLDivElement>(null);
  const fieldToFocusRef = useRef<string | null>(null);

  // Card 1: Company & Drive Information
  const [companyId, setCompanyId] = useState(drive?.companyId ?? "");
  const [companyName, setCompanyName] = useState(drive?.company?.name ?? "");
  const [companyWebsite, setCompanyWebsite] = useState(drive?.company?.website ?? "");
  const [aboutCompany, setAboutCompany] = useState(drive?.company?.description ?? "");
  const [driveDate, setDriveDate] = useState(toDateInput(drive?.driveDate));
  const [driveTime, setDriveTime] = useState(drive?.driveTime ?? "");
  const [venue, setVenue] = useState(drive?.venue ?? "");
  const [registrationEndDate, setRegistrationEndDate] = useState(toDateInput(drive?.registrationEndDate));
  const [driveStatus, setDriveStatus] = useState(toText(drive?.status));
  const [isCompanyModalOpen, setIsCompanyModalOpen] = useState(false);
  const [newCompanyName, setNewCompanyName] = useState("");
  const [newCompanyWebsite, setNewCompanyWebsite] = useState("");
  const [newCompanyLocation, setNewCompanyLocation] = useState("");
  const [companyModalError, setCompanyModalError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  const companiesQuery = useGetCompaniesQuery();
  const departmentsQuery = useGetDepartmentsQuery();
  const skillsQuery = useGetSkillsQuery();
  const degreesQuery = useGetDegreesQuery();
  const [createCompany, { isLoading: isCreatingCompany }] = useCreateCompanyMutation();
  const [updateCompany] = useUpdateCompanyMutation();
  const [createDepartment, { isLoading: isCreatingDepartment }] = useCreateDepartmentMutation();
  const [createDrive] = useCreateDriveMutation();
  const [updateDrive] = useUpdateDriveMutation();
  const [addDriveRole] = useAddDriveRoleMutation();
  const [updateDriveRole] = useUpdateDriveRoleMutation();
  const [deleteDriveRole] = useDeleteDriveRoleMutation();
  const [uploadDriveRoleJd] = useUploadDriveRoleJdMutation();
  const [createSkill, { isLoading: isCreatingSkill }] = useCreateSkillMutation();
  const [createDegree, { isLoading: isCreatingDegree }] = useCreateDegreeMutation();
  // Only active companies, degrees, departments and skills can be picked on this screen.
  // A company already on the drive still shows, since its dropdown uses selectedLabel.
  const companies = (companiesQuery.data ?? []).filter(isActive);
  // Drives store degree names as text, so each name is also its id. Degrees the drive being
  // edited already uses are kept, even if inactive, so they stay selected.
  const degreeOptions: DepartmentRecord[] = [...new Set([
    ...(degreesQuery.data ?? []).filter(isActive).map((degree) => degree.degreeName),
    ...(drive?.roles ?? []).flatMap((role) => role.degrees ?? []),
  ])].map((name) => ({ id: name, name }));
  // Departments and skills the drive being edited already uses are kept, even if
  // inactive, so existing selections keep their labels and are not silently dropped.
  const departments = mergeCatalog((departmentsQuery.data ?? []).filter(isActive), drive?.roles?.flatMap((role) => role.departments ?? []) ?? []);
  const skills = mergeCatalog((skillsQuery.data ?? []).filter(isActive), drive?.roles?.flatMap((role) => role.skills ?? []) ?? []);
  const [catalogModal, setCatalogModal] = useState<CatalogModalKind | null>(null);
  const [catalogRoleId, setCatalogRoleId] = useState<string | null>(null);
  const [catalogName, setCatalogName] = useState("");
  const [catalogCategory, setCatalogCategory] = useState("");
  const [catalogDomain, setCatalogDomain] = useState("");
  const [catalogError, setCatalogError] = useState<string | null>(null);

  // Multiple role sections (each has Job Role Info + Eligibility + Role Details)
  const [roleSections, setRoleSections] = useState<RoleSection[]>(() => (
    drive?.roles?.length ? drive.roles.map(toRoleSection) : [{ ...defaultRoleSection(), id: "role-1" }]
  ));
  const [removedRoleIds, setRemovedRoleIds] = useState<string[]>([]);

  const driveFields = {
    companyId,
    driveDate: toDateTime(driveDate),
    driveTime,
    venue: venue.trim(),
    registrationEndDate: toDateTime(registrationEndDate),
    status: driveStatus as DriveStatus,
  };

  // What the server currently holds, so edits send only what changed and a
  // retry after a partial failure does not repeat finished steps.
  const savedDriveFieldsRef = useRef(driveFields);
  // Website and About Company belong to the company record, saved through the companies API.
  const savedCompanyRef = useRef({
    website: (drive?.company?.website ?? "").trim(),
    description: (drive?.company?.description ?? "").trim(),
  });
  const savedRolesRef = useRef(new Map(roleSections.map((role) => [role.id, toRolePayload(role)])));

  const focusField = (field: string) => {
    const scroller = pageRef.current?.parentElement;
    const wrapper = pageRef.current?.querySelector(`[data-field="${field}"]`);
    if (!scroller || !wrapper) return;

    // scrollIntoView would also scroll the fixed app shell around the page.
    const wrapperBox = wrapper.getBoundingClientRect();
    const offset = wrapperBox.top - scroller.getBoundingClientRect().top;
    scroller.scrollTop += offset - (scroller.clientHeight - wrapperBox.height) / 2;
    wrapper.querySelector<HTMLElement>("input, textarea, button")?.focus({ preventScroll: true });
  };

  // Switching between the form and the preview swaps the page content, so
  // restore the scroll position (or jump to the field being edited).
  useEffect(() => {
    const field = fieldToFocusRef.current;
    fieldToFocusRef.current = null;
    if (field) {
      focusField(field);
    } else {
      pageRef.current?.parentElement?.scrollTo({ top: 0 });
    }
  }, [isPreviewMode]);

  const handleEditField = (field: string) => {
    fieldToFocusRef.current = field;
    setIsPreviewMode(false);
  };

  const handleAddRole = () => {
    setRoleSections((prev) => [...prev, defaultRoleSection()]);
    toast.info("Added new role section");
  };

  const handleDeleteRole = (id: string) => {
    if (roleSections.length <= 1) return;
    const removed = roleSections.find((r) => r.id === id);
    const removedRoleId = removed?.roleId;
    if (removedRoleId) setRemovedRoleIds((prev) => [...prev, removedRoleId]);
    setRoleSections((prev) => prev.filter((r) => r.id !== id));
    toast.info("Deleted role section");
  };

  const updateRole = (id: string, patch: Partial<Omit<RoleSection, "id">>) => {
    setRoleSections((prev) =>
      prev.map((r) => (r.id === id ? { ...r, ...patch } : r))
    );
  };

  const clearFieldError = (field: string) => {
    setFieldErrors((previous) => {
      if (!previous[field]) return previous;
      const next = { ...previous };
      delete next[field];
      return next;
    });
  };

  // Date mistakes show as soon as a date or the status changes, not only on review.
  const updateDriveDates = (patch: { driveDate?: string; registrationEndDate?: string; status?: string }) => {
    const next = { driveDate, registrationEndDate, status: driveStatus, ...patch };
    if (patch.driveDate !== undefined) setDriveDate(patch.driveDate);
    if (patch.registrationEndDate !== undefined) setRegistrationEndDate(patch.registrationEndDate);
    if (patch.status !== undefined) setDriveStatus(patch.status);
    const dateErrors = getDriveDateErrors(next.driveDate, next.registrationEndDate, next.status);
    setFieldErrors((previous) => {
      const updated = { ...previous };
      // A "required" error stays until the field is filled.
      if (next.driveDate) delete updated.driveDate;
      if (next.registrationEndDate) delete updated.registrationEndDate;
      if (next.status) delete updated.driveStatus;
      return { ...updated, ...dateErrors };
    });
  };

  const handleCompanySelect = (company: CompanyRecord) => {
    setCompanyId(getCompanyId(company));
    setCompanyName(company.name);
    setCompanyWebsite(company.website ?? "");
    setAboutCompany(company.description ?? "");
    savedCompanyRef.current = {
      website: (company.website ?? "").trim(),
      description: (company.description ?? "").trim(),
    };
    clearFieldError("companyId");
  };

  const handleCreateCompany = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCompanyModalError(null);
    if (!hasLetter(newCompanyName)) return setCompanyModalError("Company name must contain letters.");
    if (!hasLetter(newCompanyLocation)) return setCompanyModalError("Location must contain letters.");
    if (newCompanyWebsite.trim() && !isWebsite(newCompanyWebsite.trim())) {
      return setCompanyModalError("Enter a valid website, e.g. https://example.com.");
    }

    try {
      const company = await createCompany({
        name: newCompanyName.trim(),
        website: newCompanyWebsite.trim(),
        location: newCompanyLocation.trim(),
      }).unwrap();

      handleCompanySelect(company);
      setNewCompanyName("");
      setNewCompanyWebsite("");
      setNewCompanyLocation("");
      setIsCompanyModalOpen(false);
      toast.success("Company added and selected.");
    } catch (error) {
      const data = typeof error === "object" && error !== null && "data" in error
        ? (error as { data?: { message?: string } | string }).data
        : undefined;
      setCompanyModalError(typeof data === "string" ? data : data?.message ?? "Unable to add company. Please try again.");
    }
  };

  const openCatalogModal = (kind: CatalogModalKind, roleId: string) => {
    setCatalogModal(kind);
    setCatalogRoleId(roleId);
    setCatalogName("");
    setCatalogCategory("");
    setCatalogDomain("");
    setCatalogError(null);
  };

  const closeCatalogModal = () => {
    setCatalogModal(null);
    setCatalogError(null);
  };

  const handleCreateCatalogItem = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCatalogError(null);

    try {
      if (catalogModal === "skill") {
        await createSkill({
          skill: catalogName.trim(),
          category: catalogCategory.trim(),
          domain: catalogDomain.trim(),
        }).unwrap();
        toast.success("Skill added and available in the dropdown.");
      } else if (catalogModal === "department") {
        await createDepartment({ name: catalogName.trim() }).unwrap();
        toast.success("Department added and available in the dropdown.");
      } else if (catalogModal === "degree") {
        const degree = await createDegree({ degreeName: catalogName.trim() }).unwrap();
        if (catalogRoleId) {
          // Added to the role's selected degrees.
          setRoleSections((prev) => prev.map((r) => (
            r.id === catalogRoleId ? { ...r, degrees: [...new Set([...r.degrees, degree.degreeName])] } : r
          )));
          clearFieldError(`role:${catalogRoleId}.degrees`);
        }
        toast.success("Degree added and selected.");
      }
      closeCatalogModal();
    } catch (error) {
      const data = typeof error === "object" && error !== null && "data" in error
        ? (error as { data?: { message?: string } | string }).data
        : undefined;
      setCatalogError(typeof data === "string" ? data : data?.message ?? "Unable to add this item. Please try again.");
    }
  };

  const handleReviewDrive = () => {
    const validationErrors: FieldErrors = {};
    const addError = (field: string, message: string) => {
      validationErrors[field] = message;
    };

    if (!companyId) addError("companyId", "Company is required.");
    if (!driveDate) addError("driveDate", "Drive date is required.");
    if (!driveTime) addError("driveTime", "Drive time is required.");
    if (companyWebsite.trim() && !isWebsite(companyWebsite.trim())) addError("companyWebsite", "Enter a valid website, e.g. https://example.com.");
    if (countWords(aboutCompany) > WORD_LIMIT) addError("aboutCompany", `About Company can have at most ${WORD_LIMIT} words.`);
    if (!venue.trim()) addError("venue", "Venue is required.");
    else if (!hasLetter(venue)) addError("venue", "Venue must contain letters, not only numbers.");
    if (!registrationEndDate) addError("registrationEndDate", "Registration end date is required.");
    if (!driveStatus) addError("driveStatus", "Drive status is required.");
    Object.entries(getDriveDateErrors(driveDate, registrationEndDate, driveStatus)).forEach(([field, message]) => addError(field, message));

    roleSections.forEach((role, index) => {
      const prefix = roleSections.length > 1 ? `Role ${index + 1}: ` : "";
      const field = (name: string) => `role:${role.id}.${name}`;
      if (!role.jobRole.trim()) addError(field("jobRole"), `${prefix}Job role is required.`);
      else if (!hasLetter(role.jobRole)) addError(field("jobRole"), `${prefix}Job role must contain letters, not only numbers.`);
      if (!role.jobLocation.trim()) addError(field("jobLocation"), `${prefix}Job location is required.`);
      else if (!hasLetter(role.jobLocation)) addError(field("jobLocation"), `${prefix}Job location must contain letters.`);
      if (!role.jobType) addError(field("jobType"), `${prefix}Job type is required.`);
      if (!role.ctc.trim()) addError(field("ctc"), `${prefix}CTC / package is required.`);
      else if (!/^\d+(\.\d{1,2})?$/.test(role.ctc) || Number(role.ctc) <= 0) addError(field("ctc"), `${prefix}Enter the CTC as a number, e.g. 6.5.`);
      if (!/^\d+$/.test(role.openings) || Number(role.openings) < 1 || Number(role.openings) > 100000) {
        addError(field("openings"), `${prefix}Enter the number of openings as a whole number from 1 to 100000.`);
      }
      if (role.departments.length === 0) addError(field("departments"), `${prefix}Select at least one department.`);
      if (!role.batch) addError(field("batch"), `${prefix}Graduation year is required.`);
      if (!/^\d{1,2}(\.\d{1,2})?$/.test(role.minimumCgpa) || Number(role.minimumCgpa) > 10) {
        addError(field("minimumCgpa"), `${prefix}Enter a minimum CGPA between 0 and 10 (up to 2 decimals).`);
      }
      if (!/^\d+$/.test(role.maximumBacklogs) || Number(role.maximumBacklogs) > 100) {
        addError(field("maximumBacklogs"), `${prefix}Enter maximum backlogs as a whole number from 0 to 100.`);
      }
      if (role.degrees.length === 0) addError(field("degrees"), `${prefix}Select at least one degree.`);
      if (role.selectionProcesses.length === 0) addError(field("selectionProcesses"), `${prefix}Select at least one selection process.`);
      if (role.skills.length === 0) addError(field("skills"), `${prefix}Select at least one skill.`);
      if (role.otherCriteria.trim() && !hasLetter(role.otherCriteria)) addError(field("otherCriteria"), `${prefix}Other criteria must contain letters.`);
      if (role.jdFile && role.jobDescription.trim() && !role.roleId) addError(field("jobDescription"), `${prefix}Use either the typed job description or the PDF, not both.`);
      if (!role.jdFile && countWords(role.jobDescription) > WORD_LIMIT) addError(field("jobDescription"), `${prefix}Job description can have at most ${WORD_LIMIT} words.`);
      // PATCH /api/drives/:id/roles/:roleId rejects a blank jobDescription.
      if (role.roleId && !role.jdFile && !role.jobDescription.trim() && savedRolesRef.current.get(role.id)?.jobDescription) {
        addError(field("jobDescription"), `${prefix}Job description cannot be removed once saved.`);
      }
    });

    if (Object.keys(validationErrors).length > 0) {
      setFieldErrors(validationErrors);
      toast.error("Please complete the highlighted fields.");
      focusField(Object.keys(validationErrors)[0]);
      return;
    }

    setFieldErrors({});
    setIsPreviewMode(true);
  };

  const updateExistingDrive = async (driveId: string) => {
    const driveChanges = getChangedFields(driveFields, savedDriveFieldsRef.current);
    if (Object.keys(driveChanges).length > 0) {
      await updateDrive({ driveId, body: driveChanges }).unwrap();
      savedDriveFieldsRef.current = driveFields;
    }

    for (const role of roleSections) {
      const payload = toRolePayload(role);
      const savedRole = savedRolesRef.current.get(role.id);
      let roleId = role.roleId;

      if (roleId && savedRole) {
        // Fields left out of the payload (undefined) are not sent, so they are not changes.
        const changes = Object.fromEntries(
          Object.entries(getChangedFields(payload, savedRole)).filter(([, value]) => value !== undefined),
        );
        if (Object.keys(changes).length > 0) {
          await updateDriveRole({ driveId, roleId, body: changes }).unwrap();
          savedRolesRef.current.set(role.id, payload);
        }
      } else {
        const created = await addDriveRole({ driveId, body: payload }).unwrap();
        roleId = String(created.id);
        updateRole(role.id, { roleId });
        savedRolesRef.current.set(role.id, payload);
      }

      // A picked PDF is uploaded once the role exists; it replaces any earlier JD.
      if (role.jdFile?.file) {
        await uploadDriveRoleJd({ driveId, roleId, file: role.jdFile.file }).unwrap();
        const jdFile = storedJdFile(role.jdFile, driveId, roleId);
        updateRole(role.id, { jdFile });
        savedRolesRef.current.set(role.id, toRolePayload({ ...role, jdFile }));
      }
    }

    for (const roleId of removedRoleIds) {
      await deleteDriveRole({ driveId, roleId }).unwrap();
      setRemovedRoleIds((prev) => prev.filter((id) => id !== roleId));
    }
  };

  // Sends the website and About Company to the selected company when either was changed.
  const saveCompanyDetails = async () => {
    const details = { website: companyWebsite.trim(), description: aboutCompany.trim() };
    const saved = savedCompanyRef.current;
    if (!companyId || (details.website === saved.website && details.description === saved.description)) return;

    await updateCompany({
      companyId,
      body: { website: details.website || null, description: details.description || null },
    }).unwrap();
    savedCompanyRef.current = details;
  };

  // After a new drive is saved: uploads each role's picked JD PDF. The server returns the
  // roles in the order they were sent. Returns the job roles whose PDF did not upload.
  const uploadNewDriveJds = async (driveId: string, createdRoles: { id?: string | number }[]) => {
    const failed: string[] = [];
    for (const [index, role] of roleSections.entries()) {
      const roleId = createdRoles[index]?.id;
      if (!role.jdFile?.file) continue;
      try {
        if (!driveId || roleId === undefined) throw new Error("Role not found");
        await uploadDriveRoleJd({ driveId, roleId: String(roleId), file: role.jdFile.file }).unwrap();
      } catch {
        failed.push(role.jobRole.trim() || `Role ${index + 1}`);
      }
    }
    return failed;
  };

  const handleSaveDrive = async () => {
    setIsSaving(true);

    try {
      await saveCompanyDetails();
      if (drive) {
        await updateExistingDrive(String(drive.id));
        toast.success("Campus Drive updated successfully!");
      } else {
        const created = await createDrive({ ...driveFields, roles: roleSections.map(toRolePayload) }).unwrap();
        const failedUploads = await uploadNewDriveJds(String(created.id ?? created.driveId ?? ""), created.roles ?? []);
        if (failedUploads.length > 0) {
          toast.warn(`Campus Drive saved, but the JD PDF for ${failedUploads.join(", ")} could not be uploaded. Edit the drive to add it again.`);
        } else {
          toast.success("Campus Drive saved successfully!");
        }
      }
      navigate("/campusdrive");
    } catch (error) {
      setIsConfirmOpen(false);
      toast.error(getApiErrorMessage(error, "Unable to save the campus drive. Please try again."));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div ref={pageRef} className="space-y-4 pb-6 text-slate-800">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-xs">
        <button
          type="button"
          onClick={() => navigate("/campusdrive")}
          className="flex items-center text-cyan-500 hover:opacity-80 transition"
          aria-label="Home"
        >
          <Home size={15} />
        </button>
        <ChevronRight size={13} className="text-slate-300" />
        <button
          type="button"
          onClick={() => navigate("/campusdrive")}
          className="text-slate-400 hover:text-slate-600 transition"
        >
          Applications
        </button>
        <ChevronRight size={13} className="text-slate-300" />
        <span className="font-bold text-slate-800">
          {isPreviewMode ? "Preview Campus Drive" : isEditMode ? "Edit Campus Drive" : "Company details"}
        </span>
      </div>

      {/* Page Title & Action Buttons: stays at the top while the page scrolls.
          The negative margins cancel the app shell's padding so the bar spans its full width. */}
      <div className="sticky -top-5 z-30 -mx-4 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/80 bg-[#f8fafd]/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-7 lg:px-7">
        <div className="flex items-center gap-3">
          {isPreviewMode && (
            <button
              type="button"
              onClick={() => setIsPreviewMode(false)}
              className="rounded-lg p-1.5 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
              aria-label="Back to editing"
              title="Back to editing"
            >
              <ArrowLeft size={20} />
            </button>
          )}
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-[26px]">
              {isPreviewMode ? "Preview Campus Drive" : isEditMode ? "Edit Campus Drive" : "Add Campus Drive"}
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              {isPreviewMode
                ? "Review the drive details before saving."
                : isEditMode
                  ? "Update the drive details and its roles."
                  : "Set shared drive details once, then add role-specific requirements."}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {isPreviewMode ? (
            <button
              type="button"
              onClick={() => setIsPreviewMode(false)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500 bg-white px-5 py-2.5 text-xs font-semibold text-cyan-500 shadow-sm transition hover:bg-cyan-50"
            >
              <Pencil size={15} />
              Edit
            </button>
          ) : (
            <button
              type="button"
              onClick={() => navigate("/campusdrive")}
              className="rounded-lg border border-slate-200 bg-white px-5 py-2.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
            >
              Cancel
            </button>
          )}
          <button
            type="button"
            onClick={isPreviewMode ? () => setIsConfirmOpen(true) : handleReviewDrive}
            className="rounded-lg bg-cyan-500 px-6 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-cyan-600"
          >
            {saveLabel}
          </button>
        </div>
      </div>

      {/* --- PREVIEW MODE --- */}
      {isPreviewMode ? (
        <div className="space-y-4">
          {/* Section 1: Company & Drive Information Preview */}
          <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-base font-bold text-cyan-500 sm:text-[17px]">
              Company &amp; Drive Information
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="lg:col-span-4">
                <PreviewField label="Company Name" value={companyName} onEdit={() => handleEditField("companyId")} />
              </div>
              <div className="lg:col-span-4">
                <PreviewField label="Company Website" value={companyWebsite} onEdit={() => handleEditField("companyWebsite")} />
              </div>
              <div className="lg:col-span-4 lg:row-span-2">
                <PreviewField label="About Company" value={aboutCompany} isTextArea onEdit={() => handleEditField("aboutCompany")} />
              </div>

              <div className="lg:col-span-4">
                <PreviewField label="Drive Date" value={driveDate} onEdit={() => handleEditField("driveDate")} />
              </div>
              <div className="lg:col-span-4">
                <PreviewField label="Drive Time" value={driveTime} onEdit={() => handleEditField("driveTime")} />
              </div>

              <div className="lg:col-span-4">
                <PreviewField label="Venue" value={venue} onEdit={() => handleEditField("venue")} />
              </div>
              <div className="lg:col-span-4">
                <PreviewField label="Drive Status" value={driveStatus} onEdit={() => handleEditField("driveStatus")} />
              </div>
              <div className="lg:col-span-4">
                <PreviewField label="Registration End Date" value={registrationEndDate} onEdit={() => handleEditField("registrationEndDate")} />
              </div>
            </div>
          </section>

          {/* Role Sections Preview */}
          {roleSections.map((role, idx) => (
            <section key={role.id} className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-sm sm:p-6 space-y-5">
              {roleSections.length > 1 && (
                <h2 className="text-base font-bold text-cyan-500 sm:text-[17px]">
                  Role {idx + 1} Details
                </h2>
              )}

              {/* Sub-section 1: Job Role Information */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
                <div>
                  <PreviewField label="Job Role" value={role.jobRole} onEdit={() => handleEditField(`role:${role.id}.jobRole`)} />
                </div>
                <div>
                  <PreviewField label="Job Type" value={role.jobType} onEdit={() => handleEditField(`role:${role.id}.jobType`)} />
                </div>
                <div>
                  <PreviewField label="CTC / Package" value={role.ctc ? `${role.ctc} ${role.ctcUnit}` : ""} onEdit={() => handleEditField(`role:${role.id}.ctc`)} />
                </div>
                <div>
                  <PreviewField label="Number of Openings" value={role.openings} onEdit={() => handleEditField(`role:${role.id}.openings`)} />
                </div>

                <div>
                  <PreviewField label="Job Location" value={role.jobLocation} onEdit={() => handleEditField(`role:${role.id}.jobLocation`)} />
                </div>
                <div className="md:col-span-2 lg:col-span-3">
                  <PreviewField label="Skills Required" value={formatCatalogValues(role.skills, skills)} onEdit={() => handleEditField(`role:${role.id}.skills`)} />
                </div>
              </div>

              {/* Sub-section 2: Eligibility Criteria */}
              <div className="border-t border-slate-100 pt-4">
                <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-cyan-500">
                  Eligibility Criteria
                </h3>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <PreviewField label="Departments" value={formatCatalogValues(role.departments, departments)} onEdit={() => handleEditField(`role:${role.id}.departments`)} />
                  </div>
                  <div>
                    <PreviewField label="Batch / Graduation Year" value={role.batch} onEdit={() => handleEditField(`role:${role.id}.batch`)} />
                  </div>
                  <div>
                    <PreviewField label="Minimum CGPA" value={role.minimumCgpa} onEdit={() => handleEditField(`role:${role.id}.minimumCgpa`)} />
                  </div>
                  <div>
                    <PreviewField label="Maximum Backlogs" value={role.maximumBacklogs} onEdit={() => handleEditField(`role:${role.id}.maximumBacklogs`)} />
                  </div>

                  <div>
                    <PreviewField label="Degree" value={role.degrees.join(", ")} onEdit={() => handleEditField(`role:${role.id}.degrees`)} />
                  </div>
                  <div className="md:col-span-2 lg:col-span-3">
                    <PreviewField label="Other Criteria" value={role.otherCriteria} onEdit={() => handleEditField(`role:${role.id}.otherCriteria`)} />
                  </div>
                </div>
              </div>

              {/* Sub-section 3: Role Details & Additional Information */}
              <div className="border-t border-slate-100 pt-4">
                <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-cyan-500">
                  Role Details &amp; Additional Information
                </h3>
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                  <div className="lg:col-span-8">
                    <PreviewField
                      label="Job Description / JD"
                      value={role.jdFile ? `PDF File: ${role.jdFile.name} (${role.jdFile.size})` : role.jobDescription}
                      isTextArea
                      onEdit={() => handleEditField(`role:${role.id}.jobDescription`)}
                    />
                  </div>
                  <div className="lg:col-span-4">
                    <PreviewField
                      label="Selection Process"
                      value={role.selectionProcesses.map((process, processIndex) => `Round ${processIndex + 1}: ${process}`).join(", ")}
                      onEdit={() => handleEditField(`role:${role.id}.selectionProcesses`)}
                    />
                  </div>
                </div>
              </div>
            </section>
          ))}

        </div>
      ) : (
        /* --- EDIT MODE --- */
        <div className="space-y-4">
          {/* Card 1: Company & Drive Information */}
          <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-base font-bold text-cyan-500 sm:text-[17px]">
              Company &amp; Drive Information
            </h2>

            {/* Row 1: Company Name | Company Website | About Company (rowspan 2) */}
            <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
              <div className="lg:col-span-4" data-field="companyId">
                <SearchableDropdown
                  label="Company Name"
                  noun="companies"
                  placeholder="Select a company"
                  addLabel="Add company"
                  options={companies.map((company) => ({ value: getCompanyId(company), label: company.name, hint: company.location }))}
                  value={companyId}
                  selectedLabel={companyName}
                  isLoading={companiesQuery.isLoading}
                  onSelect={(id) => {
                    const company = companies.find((item) => getCompanyId(item) === id);
                    if (company) handleCompanySelect(company);
                  }}
                  error={fieldErrors.companyId}
                  onAdd={() => {
                    setCompanyModalError(null);
                    setIsCompanyModalOpen(true);
                  }}
                />
              </div>
              <div className="lg:col-span-4" data-field="companyWebsite">
                <InputField label="Company Website" placeholder="https://" value={companyWebsite} onChange={(value) => { setCompanyWebsite(value.replace(/\s/g, "")); clearFieldError("companyWebsite"); }} error={fieldErrors.companyWebsite} />
              </div>
              <div className="lg:col-span-4 lg:row-span-2" data-field="aboutCompany">
                <label className="block">
                  <FieldLabel label="About Company" />
                  <textarea
                    value={aboutCompany}
                    onChange={(e) => { setAboutCompany(limitWords(e.target.value, aboutCompany)); clearFieldError("aboutCompany"); }}
                    placeholder="Brief about the company"
                    className="h-[92px] w-full resize-none rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
                  />
                </label>
                <WordCount text={aboutCompany} />
                <FieldError message={fieldErrors.aboutCompany} />
              </div>

              {/* Row 2: Drive Date | Drive Time */}
              <div className="lg:col-span-4" data-field="driveDate">
                <DateField label="Drive Date" required placeholder="Select date" min={driveStatus === "UPCOMING" ? todayInput() : undefined} value={driveDate} onChange={(value) => updateDriveDates({ driveDate: value })} error={fieldErrors.driveDate} />
              </div>
              <div className="lg:col-span-4" data-field="driveTime">
                <TimeField label="Drive Time" required placeholder="Select time" value={driveTime} onChange={(value) => { setDriveTime(value); clearFieldError("driveTime"); }} error={fieldErrors.driveTime} />
              </div>

              {/* Row 3: Venue | Registration End Date | Drive Status */}
              <div className="lg:col-span-4" data-field="venue">
                <InputField label="Venue" required placeholder="Enter venue" value={venue} maxLength={255} onChange={(value) => { setVenue(lettersAndNumbers(value)); clearFieldError("venue"); }} error={fieldErrors.venue} />
              </div>
              <div className="lg:col-span-4" data-field="registrationEndDate">
                <DateField label="Registration End Date" required placeholder="Select date" max={driveDate || undefined} value={registrationEndDate} onChange={(value) => updateDriveDates({ registrationEndDate: value })} error={fieldErrors.registrationEndDate} />
              </div>
              <div className="lg:col-span-2" data-field="driveStatus">
                <SelectField
                  label="Drive Status"
                  required
                  placeholder="Select an option"
                  options={isEditMode ? editDriveStatusOptions : driveStatusOptions}
                  value={driveStatus}
                  onChange={(value) => updateDriveDates({ status: value })}
                  error={fieldErrors.driveStatus}
                />
              </div>
            </div>
          </section>

          {/* Repeated Role Sections */}
          {roleSections.map((role, index) => (
            <RoleSectionCard
              key={role.id}
              role={role}
              index={index}
              totalCount={roleSections.length}
              onUpdate={(patch) => updateRole(role.id, patch)}
              onDelete={() => handleDeleteRole(role.id)}
              onAddAnother={handleAddRole}
              skills={skills}
              departments={departments}
              skillsLoading={skillsQuery.isLoading}
              departmentsLoading={departmentsQuery.isLoading}
              degreeOptions={degreeOptions}
              degreesLoading={degreesQuery.isLoading}
              onAddSkill={() => openCatalogModal("skill", role.id)}
              onAddDepartment={() => openCatalogModal("department", role.id)}
              onAddDegree={() => openCatalogModal("degree", role.id)}
              errors={fieldErrors}
              onClearError={clearFieldError}
            />
          ))}

        </div>
      )}

      {isConfirmOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/40 p-4" role="presentation">
          <div className="w-full max-w-sm rounded-xl bg-white p-5 shadow-2xl" role="dialog" aria-modal="true" aria-labelledby="save-drive-title">
            <h2 id="save-drive-title" className="text-base font-bold text-slate-900">{isEditMode ? "Save changes?" : "Save campus drive?"}</h2>
            <p className="mt-2 text-sm text-slate-500">
              Are you sure you want to save the {companyName} drive with {roleSections.length} role{roleSections.length === 1 ? "" : "s"}?
              {removedRoleIds.length > 0 && ` ${removedRoleIds.length} removed role${removedRoleIds.length === 1 ? "" : "s"} will be permanently deleted.`}
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setIsConfirmOpen(false)} disabled={isSaving} className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">Cancel</button>
              <button type="button" onClick={handleSaveDrive} disabled={isSaving} className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-600 disabled:cursor-not-allowed disabled:opacity-60">
                {isSaving && <LoaderCircle size={14} className="animate-spin" />}
                {isSaving ? "Saving..." : "Yes, Save"}
              </button>
            </div>
          </div>
        </div>
      )}

      {isCompanyModalOpen && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">Add Company</h2>
                <p className="mt-1 text-xs text-slate-500">Create a company and select it for this drive.</p>
              </div>
              <button type="button" onClick={() => setIsCompanyModalOpen(false)} aria-label="Close add company dialog" className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateCompany} className="mt-6 space-y-4">
              {companyModalError && <p role="alert" className="rounded-lg border border-rose-100 bg-rose-50 p-3 text-xs font-medium text-rose-600">{companyModalError}</p>}
              <InputField label="Company Name" required uppercase maxLength={150} placeholder="Enter company name" value={newCompanyName} onChange={(value) => setNewCompanyName(lettersAndNumbers(value))} />
              <InputField label="Company Website" placeholder="https://" value={newCompanyWebsite} onChange={(value) => setNewCompanyWebsite(value.replace(/\s/g, ""))} />
              <InputField label="Location" required uppercase maxLength={150} placeholder="Enter company location" value={newCompanyLocation} onChange={(value) => setNewCompanyLocation(lettersOnly(value))} />
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setIsCompanyModalOpen(false)} className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50">Cancel</button>
                <button type="submit" disabled={isCreatingCompany} className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-600 disabled:cursor-not-allowed disabled:opacity-60">
                  {isCreatingCompany && <LoaderCircle size={14} className="animate-spin" />}
                  {isCreatingCompany ? "Adding..." : "Add Company"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {catalogModal && (
        <CatalogModal
          kind={catalogModal}
          name={catalogName}
          category={catalogCategory}
          domain={catalogDomain}
          error={catalogError}
          isLoading={{ skill: isCreatingSkill, department: isCreatingDepartment, degree: isCreatingDegree }[catalogModal]}
          onNameChange={setCatalogName}
          onCategoryChange={setCatalogCategory}
          onDomainChange={setCatalogDomain}
          onClose={closeCatalogModal}
          onSubmit={handleCreateCatalogItem}
        />
      )}
    </div>
  );
};

/* --- Helper for Read-Only Preview Display --- */
function PreviewField({
  label,
  value,
  isTextArea = false,
  onEdit,
}: {
  label: string;
  value?: string;
  isTextArea?: boolean;
  onEdit: () => void;
}) {
  const displayVal = value && value.trim() ? value : "-";
  return (
    <div className="w-full">
      <div className="mb-1.5 flex items-center justify-between gap-2">
        <span className="text-xs font-bold text-slate-800">{label}</span>
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Edit ${label}`}
          title={`Edit ${label}`}
          className="rounded p-0.5 text-slate-400 transition hover:bg-cyan-50 hover:text-cyan-500"
        >
          <Pencil size={13} />
        </button>
      </div>
      <div
        className={`w-full rounded-lg border border-slate-200/80 bg-slate-50/80 px-3.5 py-2.5 text-xs text-slate-700 ${
          isTextArea ? "min-h-[108px] whitespace-pre-wrap" : "min-h-[40px] flex items-center"
        }`}
      >
        {displayVal}
      </div>
    </div>
  );
}

/* --- RoleSectionCard --- */
function RoleSectionCard({
  role,
  index,
  totalCount,
  onUpdate,
  onDelete,
  onAddAnother,
  skills,
  departments,
  skillsLoading,
  departmentsLoading,
  degreeOptions,
  degreesLoading,
  onAddSkill,
  onAddDepartment,
  onAddDegree,
  errors,
  onClearError,
}: {
  role: RoleSection;
  index: number;
  totalCount: number;
  onUpdate: (patch: Partial<Omit<RoleSection, "id">>) => void;
  onDelete: () => void;
  onAddAnother: () => void;
  skills: SkillRecord[];
  departments: DepartmentRecord[];
  skillsLoading: boolean;
  departmentsLoading: boolean;
  degreeOptions: DepartmentRecord[];
  degreesLoading: boolean;
  onAddSkill: () => void;
  onAddDepartment: () => void;
  onAddDegree: () => void;
  errors: FieldErrors;
  onClearError: (field: string) => void;
}) {
  const handleJdFileChange = (file: File | undefined) => {
    if (!file) return;
    const isPdf = file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      toast.error("Upload the job description as a PDF file.");
      return;
    }
    if (file.size === 0) {
      toast.error("The selected PDF is empty.");
      return;
    }
    if (file.size > MAX_JD_BYTES) {
      toast.error("The JD PDF must be 5 MB or smaller.");
      return;
    }
    if (role.jobDescription.trim()) {
      toast.error("Clear the typed job description first: use either the text or a PDF.");
      return;
    }
    onUpdate({ jdFile: { name: file.name, size: formatFileSize(file.size), file, url: "" } });
    onClearError(errorKey("jobDescription"));
  };

  const removeJdFile = () => {
    onUpdate({ jdFile: null });
  };

  const errorKey = (field: string) => `role:${role.id}.${field}`;
  const updateField = (patch: Partial<Omit<RoleSection, "id">>, field: string) => {
    onUpdate(patch);
    onClearError(errorKey(field));
  };

  return (
    <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-base font-bold text-cyan-500 sm:text-[17px]">
            Role {totalCount > 1 ? `${index + 1}` : ""} Details
          </h2>
          <p className="mt-0.5 text-[10px] text-slate-400">
            Job role information, eligibility criteria &amp; role details
          </p>
        </div>
        <div className="flex items-center gap-2">
          {totalCount > 1 && (
            <button
              type="button"
              onClick={onDelete}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 shadow-sm transition hover:bg-rose-50 hover:border-rose-300"
            >
              <Trash2 size={13} />
              Delete role
            </button>
          )}
          <button
            type="button"
            onClick={onAddAnother}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500 bg-white px-3 py-1.5 text-xs font-semibold text-cyan-500 shadow-sm transition hover:bg-cyan-50"
          >
            <Plus size={14} />
            Add another role
          </button>
        </div>
      </div>

      {/* Sub-section A: Job Role Information */}
      <div className="mt-5">
        <h3 className="mb-3 text-sm font-bold text-cyan-500">Job Role Information</h3>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div data-field={errorKey("jobRole")}>
            <InputField
              label="Job Role" required placeholder="Enter job role"
              maxLength={150} value={role.jobRole} onChange={(v) => updateField({ jobRole: lettersAndNumbers(v) }, "jobRole")} error={errors[errorKey("jobRole")]}
            />
          </div>
          <div data-field={errorKey("jobLocation")}>
            <InputField
              label="Job Location" required placeholder="Enter job location"
              maxLength={150} value={role.jobLocation} onChange={(v) => updateField({ jobLocation: lettersOnly(v) }, "jobLocation")} error={errors[errorKey("jobLocation")]}
            />
          </div>
          <div data-field={errorKey("jobType")}>
            <SelectField
              label="Job Type" required placeholder="Select job type"
              options={jobTypeOptions} value={role.jobType} onChange={(v) => updateField({ jobType: v }, "jobType")} error={errors[errorKey("jobType")]}
            />
          </div>
          <div data-field={errorKey("ctc")}>
            <label className="block">
              <FieldLabel label="CTC / Package" required />
              <span className="flex h-10 w-full overflow-hidden rounded-lg border border-slate-200 bg-white transition focus-within:border-cyan-500 focus-within:ring-2 focus-within:ring-cyan-100">
                <input
                  inputMode="decimal" maxLength={9} placeholder="e.g. 6.5"
                  value={role.ctc} onChange={(e) => updateField({ ctc: decimalOnly(e.target.value) }, "ctc")}
                  className="min-w-0 flex-1 bg-transparent px-3 text-xs text-slate-700 outline-none placeholder:text-slate-400"
                />
                <select
                  aria-label="CTC unit" value={role.ctcUnit}
                  onChange={(e) => onUpdate({ ctcUnit: e.target.value as CtcUnit })}
                  className="cursor-pointer border-l border-slate-200 bg-slate-50 px-2 text-xs font-medium text-slate-600 outline-none"
                >
                  <option value="LPA">LPA</option>
                  <option value="per month">per month</option>
                </select>
              </span>
            </label>
            <FieldError message={errors[errorKey("ctc")]} />
          </div>
          <div data-field={errorKey("skills")}>
            <SkillsPicker
              label="Skills Required"
              required
              value={role.skills}
              onChange={(v) => updateField({ skills: v }, "skills")}
              options={skills}
              isLoading={skillsLoading}
              onAddOption={onAddSkill}
              addLabel="Add skill"
              error={errors[errorKey("skills")]}
            />
          </div>
          <div data-field={errorKey("openings")}>
            <InputField
              label="Number of Openings" required placeholder="Enter number of openings"
              inputMode="numeric" maxLength={6} value={role.openings} onChange={(v) => updateField({ openings: digitsOnly(v) }, "openings")} error={errors[errorKey("openings")]}
            />
          </div>
        </div>
      </div>

      {/* Sub-section B: Eligibility Criteria */}
      <div className="mt-5 border-t border-slate-100 pt-5">
        <h3 className="mb-3 text-sm font-bold text-cyan-500">Eligibility Criteria</h3>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div data-field={errorKey("departments")}>
            <SkillsPicker
              label="Departments"
              value={role.departments}
              onChange={(v) => updateField({ departments: v }, "departments")}
              options={departments}
              isLoading={departmentsLoading}
              onAddOption={onAddDepartment}
              addLabel="Add department"
              required
              error={errors[errorKey("departments")]}
            />
          </div>

          <div data-field={errorKey("batch")}>
            <SelectField
              label="Batch / Graduation Year" required multiple placeholder="Select batch / graduation year"
              options={[...new Set([...batchOptions, ...(role.batch ? role.batch.split(", ") : [])])]} value={role.batch} onChange={(v) => updateField({ batch: v }, "batch")} error={errors[errorKey("batch")]}
            />
          </div>
          <div data-field={errorKey("minimumCgpa")}>
            <InputField
              label="Minimum CGPA" required placeholder="Enter minimum cgpa"
              inputMode="decimal" maxLength={5} value={role.minimumCgpa} onChange={(v) => updateField({ minimumCgpa: decimalOnly(v) }, "minimumCgpa")} error={errors[errorKey("minimumCgpa")]}
            />
          </div>
          <div data-field={errorKey("maximumBacklogs")}>
            <InputField
              label="Maximum Backlogs" required placeholder="e.g. 0"
              inputMode="numeric" maxLength={3} value={role.maximumBacklogs} onChange={(v) => updateField({ maximumBacklogs: digitsOnly(v) }, "maximumBacklogs")} error={errors[errorKey("maximumBacklogs")]}
            />
          </div>
          <div data-field={errorKey("degrees")}>
            <SkillsPicker
              label="Degree"
              value={role.degrees}
              onChange={(v) => updateField({ degrees: v }, "degrees")}
              options={degreeOptions}
              isLoading={degreesLoading}
              onAddOption={onAddDegree}
              addLabel="Add degree"
              required
              error={errors[errorKey("degrees")]}
            />
          </div>
          <div data-field={errorKey("otherCriteria")}>
            <InputField
              label="Other Criteria" placeholder="Add other criteria" maxLength={255}
              value={role.otherCriteria} onChange={(v) => updateField({ otherCriteria: v }, "otherCriteria")} error={errors[errorKey("otherCriteria")]}
            />
          </div>
        </div>
      </div>

      {/* Sub-section C: Role Details & Additional Information */}
      <div className="mt-5 border-t border-slate-100 pt-5">
        <h3 className="mb-3 text-sm font-bold text-cyan-500">Role Details &amp; Additional Information</h3>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8" data-field={errorKey("jobDescription")}>
            <FieldLabel label="Job Description / JD" />
            <JobDescriptionEditor
              value={role.jobDescription}
              onChange={(v) => updateField({ jobDescription: limitWords(v, role.jobDescription) }, "jobDescription")}
              file={role.jdFile}
              onFileChange={handleJdFileChange}
              onRemoveFile={removeJdFile}
            />
            <FieldError message={errors[errorKey("jobDescription")]} />
          </div>
          <div className="lg:col-span-4" data-field={errorKey("selectionProcesses")}>
            <SelectionProcessPicker
              label="Selection Process"
              required
              value={role.selectionProcesses}
              onChange={(v) => updateField({ selectionProcesses: v }, "selectionProcesses")}
              error={errors[errorKey("selectionProcesses")]}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

/* --- Shared Field Components --- */

function SelectField({
  label, options, required = false, multiple = false, value, onChange, placeholder = "Select an option", error,
}: {
  label: string; options: string[]; required?: boolean; multiple?: boolean;
  value?: string; onChange?: (value: string) => void; placeholder?: string;
  error?: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const selectedValues = value ? (multiple ? value.split(", ") : [value]) : [];

  const handleSelect = (option: string) => {
    if (multiple) {
      const next = selectedValues.includes(option)
        ? selectedValues.filter((item) => item !== option)
        : [...selectedValues, option];
      onChange?.(next.sort().join(", "));
      return;
    }

    onChange?.(option);
    setIsOpen(false);
  };

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div ref={dropdownRef} className="block">
      <FieldLabel label={label} required={required} />
      <div className="relative">
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          className={`flex h-10 w-full items-center justify-between rounded-lg border bg-white px-3 text-xs outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100 ${
            isOpen
              ? "border-cyan-500 ring-2 ring-cyan-100"
              : "border-slate-200 hover:border-slate-300"
          }`}
        >
          <span className={`truncate ${!value ? "text-slate-400" : "font-medium text-slate-700"}`}>
            {value || placeholder}
          </span>
          <ChevronDown
            size={14}
            className={`pointer-events-none ml-1 shrink-0 text-slate-500 transition-transform duration-200 ${
              isOpen ? "rotate-180 text-cyan-500" : ""
            }`}
          />
        </button>

        {isOpen && (
          <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-56 overflow-y-auto rounded-lg border border-slate-200 bg-white p-1.5 shadow-lg">
            {options.map((opt) => {
              const isSelected = selectedValues.includes(opt);
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => handleSelect(opt)}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition ${
                    isSelected
                      ? "bg-cyan-50 font-bold text-cyan-600"
                      : "font-medium text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  <span className="truncate">{opt}</span>
                  {isSelected && <Check size={13} className="ml-2 shrink-0 text-cyan-500" />}
                </button>
              );
            })}
          </div>
        )}
      </div>
      <FieldError message={error} />
    </div>
  );
}

function DateField({
  label, placeholder, required = false, value, onChange, error, min, max,
}: {
  label: string; placeholder: string; required?: boolean; min?: string; max?: string;
  value?: string; onChange?: (value: string) => void;
  error?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  const openDatePicker = () => {
    const input = inputRef.current;
    if (!input) return;
    input.type = "date";
    input.showPicker?.();
  };

  return (
    <label className="block">
      <FieldLabel label={label} required={required} />
      <div className="relative">
        <CalendarDays size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          ref={inputRef}
          type="text"
          onFocus={(e) => { e.target.type = "date"; }}
          onClick={openDatePicker}
          onBlur={(e) => { if (!e.target.value) e.target.type = "text"; }}
          value={value}
          min={min}
          max={max}
          onChange={onChange ? (e) => onChange(e.target.value) : undefined}
          placeholder={placeholder}
          className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-xs text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
        />
      </div>
      <FieldError message={error} />
    </label>
  );
}

function TimeField({
  label, placeholder, required = false, value, onChange, error,
}: {
  label: string; placeholder: string; required?: boolean;
  value?: string; onChange?: (value: string) => void;
  error?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  const openTimePicker = () => {
    const input = inputRef.current;
    if (!input) return;
    input.type = "time";
    input.showPicker?.();
  };

  return (
    <label className="block">
      <FieldLabel label={label} required={required} />
      <div className="relative">
        <Clock3 size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          ref={inputRef}
          type="text"
          onFocus={(e) => { e.target.type = "time"; }}
          onClick={openTimePicker}
          onBlur={(e) => { if (!e.target.value) e.target.type = "text"; }}
          value={value}
          onChange={onChange ? (e) => onChange(e.target.value) : undefined}
          placeholder={placeholder}
          className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-xs text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
        />
      </div>
      <FieldError message={error} />
    </label>
  );
}

function SelectionProcessPicker({ label, value, onChange, required = false, error }: {
  label: string; value: string[]; onChange: (val: string[]) => void; required?: boolean; error?: string;
}) {
  const [isOpen, setIsOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setIsOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const toggle = (p: string) =>
    onChange(value.includes(p) ? value.filter((x) => x !== p) : [...value, p]);

  return (
    <div ref={ref}>
      <FieldLabel label={label} required={required} />
      <div className="relative">
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          className="flex h-10 w-full items-center justify-between rounded-lg border border-slate-200 bg-white px-3 text-xs outline-none transition focus:border-cyan-500"
        >
          {value.length === 0
            ? <span className="text-slate-400">Select selection processes</span>
            : <span className="truncate font-medium text-slate-700">
              {value.map((process, index) => `Round ${index + 1}: ${process}`).join(" · ")}
            </span>}
          <ChevronDown size={14} className="pointer-events-none ml-1 shrink-0 text-slate-500" />
        </button>
        {isOpen && (
          <div className="absolute left-0 right-0 top-full z-50 mt-1 max-h-52 overflow-y-auto rounded-lg border border-slate-200 bg-white p-1.5 shadow-lg">
            {selectionProcessOptions.map((p) => {
              const sel = value.includes(p);
              return (
                <button key={p} type="button" onClick={() => toggle(p)}
                  className="flex w-full items-center gap-2 rounded px-2.5 py-1.5 text-left text-xs font-medium text-slate-700 transition hover:bg-cyan-50"
                >
                  <span className={`flex h-4 w-4 items-center justify-center rounded border ${sel ? "border-cyan-500 bg-cyan-500 text-white" : "border-slate-300"}`}>
                    {sel && <Check size={11} />}
                  </span>
                  <span className="flex min-w-0 items-center gap-1.5">
                    <span className="text-[10px] text-slate-400">{sel ? `Round ${value.indexOf(p) + 1}` : ""}</span>
                    {p}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>
      {value.length > 0 && (
        <div className="mt-2 space-y-1.5 rounded-lg border border-cyan-100 bg-cyan-50/50 p-2">
          {value.map((process, index) => (
            <div key={`${process}-${index}`} className="flex items-center gap-2 text-[11px] font-semibold text-slate-700">
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-cyan-500 px-1.5 text-[10px] text-white">{index + 1}</span>
              <span>Round {index + 1}: {process}</span>
            </div>
          ))}
        </div>
      )}
      <FieldError message={error} />
    </div>
  );
}

function JobDescriptionEditor({
  value, onChange, file, onFileChange, onRemoveFile,
}: {
  value: string;
  onChange: (v: string) => void;
  file: JdFile | null;
  onFileChange: (f: File | undefined) => void;
  onRemoveFile: () => void;
}) {
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const hasText = value.trim().length > 0;
  const source: PdfSource | null = !file
    ? null
    : file.file
      ? { type: "local", file: file.file }
      : file.stored
        ? { type: "stored", url: file.url }
        : { type: "link", url: file.url };
  const status = !file ? "" : file.file ? "Uploads when you save" : file.stored ? "Uploaded" : "Link";

  return (
    <div>
      {file ? (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-50">
          <div className="flex items-center gap-2 border-b border-slate-200 bg-white px-3 py-2.5">
            <FileText size={16} className="shrink-0 text-rose-500" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-slate-800" title={file.name}>{file.name}</p>
              <p className="text-[10px] text-slate-500">PDF · {file.size}{status && status !== file.size ? ` · ${status}` : ""}</p>
            </div>
            <button type="button"
              onClick={() => setIsPreviewOpen(true)}
              aria-label={`View ${file.name}`}
              title="View PDF"
              className="cursor-pointer rounded p-1 text-slate-400 transition hover:bg-cyan-50 hover:text-cyan-500"
            ><Eye size={15} /></button>
            <button type="button" onClick={onRemoveFile}
              aria-label={`Remove ${file.name}`}
              title="Remove PDF"
              className="cursor-pointer rounded p-1 text-slate-400 transition hover:bg-rose-50 hover:text-rose-500"
            ><X size={15} /></button>
          </div>
          <p className="px-3 py-2 text-xs text-slate-500">Using the PDF, so the text box is hidden. Remove the PDF to type the JD instead.</p>
        </div>
      ) : (
        <>
          <textarea
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Enter job description, responsibilities, skills required, etc."
            className="h-[92px] w-full resize-none rounded-lg border border-slate-200 bg-white p-3 text-xs text-slate-700 outline-none transition placeholder:text-slate-400 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-100"
          />
          <WordCount text={value} />
          <div className="mt-2.5 flex flex-wrap items-center gap-3">
            <label
              aria-disabled={hasText}
              className={`relative inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-1.5 text-xs font-semibold shadow-sm transition ${
                hasText ? "cursor-not-allowed border-slate-200 bg-slate-50 text-slate-400" : "cursor-pointer border-cyan-500 bg-white text-cyan-500 hover:bg-cyan-50"
              }`}
            >
              <Upload size={14} />
              Upload JD PDF
              <input type="file" accept="application/pdf,.pdf" className="sr-only" disabled={hasText}
                onChange={(e) => { onFileChange(e.target.files?.[0]); e.currentTarget.value = ""; }}
              />
            </label>
            <span className="text-xs text-slate-500">
              {hasText ? "Clear the text above to upload a PDF instead." : "Choose either typed text or one PDF (up to 5 MB)."}
            </span>
          </div>
        </>
      )}

      {isPreviewOpen && file && source && (
        <PdfPreviewModal source={source} fileName={file.name} noun="job description" onClose={() => setIsPreviewOpen(false)} />
      )}
    </div>
  );
}

/* Words used out of WORD_LIMIT, under a text area. */
function WordCount({ text }: { text: string }) {
  const words = countWords(text);
  const full = words >= WORD_LIMIT;
  return (
    <p className={`mt-1 text-right text-[10px] font-medium ${full ? "text-amber-600" : "text-slate-400"}`} aria-live="polite">
      {full ? `Word limit reached: ${words} / ${WORD_LIMIT} words` : `${words} / ${WORD_LIMIT} words`}
    </p>
  );
}
