// Reading and checking a bulk drive upload. One sheet row is one job role; rows with the
// same driveRef are one drive, whose details come from its first row (later rows may leave
// them blank). The checks match the backend's (POST /api/drives/bulk), which checks again.
import type { SheetData } from "read-excel-file/browser";
import type { BulkDriveInput, DriveStatus } from "../../redux/api";
import { downloadExcel } from "../exportExcel";
import { SheetError, squash } from "./sheetUtils";

export const MAX_BULK_DRIVES = 50;
export const MAX_BULK_ROLES = 300;

type ColumnDef = {
  key: string;
  label: string;
  level: "drive" | "role";
  required: boolean;
  /** Example value, shown as a placeholder. */
  hint: string;
  /** Other column titles accepted for it (compared loosely). */
  aliases?: string[];
  /** Width of the edit box in the preview. */
  width: string;
  kind?: "date" | "time";
};

export const DRIVE_COLUMNS = [
  { key: "driveRef", label: "driveRef", level: "drive", required: true, hint: "D1", aliases: ["drive", "driveid", "driveno", "ref"], width: "w-16" },
  { key: "company", label: "company", level: "drive", required: true, hint: "Nimbus Software", aliases: ["companyname"], width: "w-40" },
  { key: "companyLocation", label: "companyLocation", level: "drive", required: false, hint: "Bengaluru", aliases: ["companycity"], width: "w-28" },
  { key: "driveDate", label: "driveDate", level: "drive", required: true, hint: "2027-02-10", aliases: ["date"], width: "w-28", kind: "date" },
  { key: "driveTime", label: "driveTime", level: "drive", required: true, hint: "10:00", aliases: ["time"], width: "w-20", kind: "time" },
  { key: "venue", label: "venue", level: "drive", required: true, hint: "Main Auditorium", width: "w-36" },
  { key: "registrationEndDate", label: "registrationEndDate", level: "drive", required: true, hint: "2027-02-01", aliases: ["registrationdeadline", "lastdate", "deadline"], width: "w-28", kind: "date" },
  { key: "status", label: "status", level: "drive", required: false, hint: "Upcoming", aliases: ["drivestatus"], width: "w-24" },
  { key: "jobRole", label: "jobRole", level: "role", required: true, hint: "Software Engineer", aliases: ["role", "jobtitle", "title"], width: "w-40" },
  { key: "jobLocation", label: "jobLocation", level: "role", required: true, hint: "Bengaluru", aliases: ["location"], width: "w-28" },
  { key: "jobType", label: "jobType", level: "role", required: true, hint: "Full Time", aliases: ["type", "employmenttype"], width: "w-28" },
  { key: "ctcPackage", label: "ctcPackage", level: "role", required: true, hint: "8 LPA", aliases: ["ctc", "package", "salary"], width: "w-24" },
  { key: "openings", label: "openings", level: "role", required: true, hint: "10", aliases: ["numberofopenings", "vacancies", "positions"], width: "w-20" },
  { key: "graduationYears", label: "graduationYears", level: "role", required: true, hint: "2027", aliases: ["graduationyear", "batch", "batches", "passingyear"], width: "w-28" },
  { key: "minimumCgpa", label: "minimumCgpa", level: "role", required: true, hint: "6.5", aliases: ["mincgpa", "cgpa"], width: "w-20" },
  { key: "maximumBacklogs", label: "maximumBacklogs", level: "role", required: true, hint: "0", aliases: ["maxbacklogs", "backlogs"], width: "w-20" },
  { key: "degrees", label: "degrees", level: "role", required: true, hint: "B.E, B.Tech", aliases: ["degree"], width: "w-32" },
  { key: "departments", label: "departments", level: "role", required: true, hint: "Computer Science and Engineering", aliases: ["department", "branches", "branch"], width: "w-56" },
  { key: "skills", label: "skills", level: "role", required: true, hint: "Java, SQL", aliases: ["skill", "requiredskills"], width: "w-48" },
  { key: "selectionProcesses", label: "selectionProcesses", level: "role", required: true, hint: "Aptitude Test, Technical Interview, HR Interview", aliases: ["selectionprocess", "rounds", "selectionrounds"], width: "w-64" },
  { key: "otherCriteria", label: "otherCriteria", level: "role", required: false, hint: "No gap year; Valid passport", aliases: ["criteria", "othereligibility"], width: "w-48" },
  { key: "jobDescription", label: "jobDescription", level: "role", required: false, hint: "What the role involves", aliases: ["description", "jd"], width: "w-64" },
  { key: "jdPdfUrl", label: "jdPdfUrl", level: "role", required: false, hint: "https://…/jd.pdf", aliases: ["jdpdf", "jdurl", "jdlink", "jdfile"], width: "w-48" },
] as const satisfies readonly ColumnDef[];

export type ColumnKey = (typeof DRIVE_COLUMNS)[number]["key"];
export type DriveRow = { id: string; sheetRow: number | null; values: Record<ColumnKey, string> };

const DRIVE_KEYS = DRIVE_COLUMNS.filter((c) => c.level === "drive" && c.key !== "driveRef").map((c) => c.key);

export const STATUS_OPTIONS: { value: DriveStatus; label: string }[] = [
  { value: "DRAFT", label: "Draft" },
  { value: "UPCOMING", label: "Upcoming" },
  { value: "ONGOING", label: "Ongoing" },
  { value: "COMPLETED", label: "Completed" },
  { value: "CANCELLED", label: "Cancelled" },
];
export const JOB_TYPE_OPTIONS = [
  { value: "FULL_TIME", label: "Full Time" },
  { value: "PART_TIME", label: "Part Time" },
  { value: "INTERNSHIP", label: "Internship" },
  { value: "CONTRACT", label: "Contract" },
  { value: "APPRENTICESHIP", label: "Apprenticeship" },
];
export const SELECTION_OPTIONS = [
  { value: "ONLINE_ASSESSMENT", label: "Online Assessment" },
  { value: "APTITUDE_TEST", label: "Aptitude Test" },
  { value: "TECHNICAL_TEST", label: "Technical Test" },
  { value: "GROUP_DISCUSSION", label: "Group Discussion" },
  { value: "TECHNICAL_INTERVIEW", label: "Technical Interview" },
  { value: "HR_INTERVIEW", label: "HR Interview" },
  { value: "MANAGERIAL_INTERVIEW", label: "Managerial Interview" },
  { value: "CASE_STUDY", label: "Case Study" },
  { value: "CODING_ROUND", label: "Coding Round" },
  { value: "OTHER", label: "Other" },
];
const SELECTION_ALIASES: Record<string, string> = { gd: "GROUP_DISCUSSION", hr: "HR_INTERVIEW", oa: "ONLINE_ASSESSMENT", coding: "CODING_ROUND", aptitude: "APTITUDE_TEST", technical: "TECHNICAL_INTERVIEW" };

/** A label ("Full Time", "full_time", "FULL TIME") to its value, or null when unknown. */
const toOption = (text: string, options: { value: string; label: string }[], aliases: Record<string, string> = {}) => {
  const key = squash(text);
  return options.find((o) => squash(o.value) === key || squash(o.label) === key)?.value ?? aliases[key] ?? null;
};

/** "a, b; c" -> ["a", "b", "c"] (commas, semicolons or new lines). */
const splitList = (text: string, separators = /[,;\n]/) => text.split(separators).map((part) => part.trim()).filter(Boolean);

let nextId = 0;
const newRowId = () => `drive-row-${(nextId += 1)}`;
const blankValues = () => Object.fromEntries(DRIVE_COLUMNS.map((c) => [c.key, ""])) as Record<ColumnKey, string>;
export const emptyDriveRow = (driveRef = ""): DriveRow => ({ id: newRowId(), sheetRow: null, values: { ...blankValues(), driveRef } });
export const rowLabel = (row: DriveRow) => (row.sheetRow === null ? "new" : String(row.sheetRow));

const pad = (n: number) => String(n).padStart(2, "0");
const toDateText = (date: Date) => `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;

/** Text such as "15/01/2027", "15-Jan-2027" or "2027-01-15" to YYYY-MM-DD; the text as is when not a date. */
const normalizeDate = (text: string) => {
  const iso = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (iso) return `${iso[1]}-${pad(Number(iso[2]))}-${pad(Number(iso[3]))}`;
  const dmy = text.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
  if (dmy) return `${dmy[3]}-${pad(Number(dmy[2]))}-${pad(Number(dmy[1]))}`;
  const parsed = Date.parse(`${text} UTC`);
  return Number.isNaN(parsed) || !/[a-z]/i.test(text) ? text : toDateText(new Date(parsed));
};

/** "10", "10:30", "10:30 AM", "2 pm" to HH:mm; the text as is when not a time. */
const normalizeTime = (text: string) => {
  const match = text.trim().match(/^(\d{1,2})(?:[:.](\d{2}))?(?::\d{2})?\s*(am|pm)?$/i);
  if (!match) return text;
  let hours = Number(match[1]);
  const minutes = Number(match[2] ?? 0);
  const meridiem = match[3]?.toLowerCase();
  if (meridiem === "pm" && hours < 12) hours += 12;
  if (meridiem === "am" && hours === 12) hours = 0;
  return hours > 23 || minutes > 59 ? text : `${pad(hours)}:${pad(minutes)}`;
};

const cellText = (value: unknown, kind?: "date" | "time") => {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return kind === "time" ? `${pad(value.getUTCHours())}:${pad(value.getUTCMinutes())}` : toDateText(value);
  // Excel keeps a time of day as a fraction of a day.
  if (typeof value === "number" && kind === "time" && value >= 0 && value < 1) {
    const minutes = Math.round(value * 24 * 60);
    return `${pad(Math.floor(minutes / 60) % 24)}:${pad(minutes % 60)}`;
  }
  const text = String(value).trim();
  if (kind === "date") return normalizeDate(text);
  if (kind === "time") return normalizeTime(text);
  return text;
};

/** Reads the first sheet; its first non-empty row holds the column titles. */
export async function readDriveSheet(file: File): Promise<DriveRow[]> {
  const { readSheet } = await import("read-excel-file/browser");
  let data: SheetData;
  try {
    data = await readSheet(file);
  } catch {
    throw new SheetError("This file could not be read. Upload an Excel file (.xlsx).");
  }

  const headerIndex = data.findIndex((row) => row.some((cell) => cellText(cell) !== ""));
  if (headerIndex === -1) throw new SheetError("The sheet is empty.");

  const titles = data[headerIndex].map((cell) => squash(cellText(cell)));
  const columnIndex = new Map<ColumnKey, number>();
  for (const column of DRIVE_COLUMNS) {
    const accepted = [squash(column.key), ...("aliases" in column ? column.aliases.map(squash) : [])];
    const index = titles.findIndex((title) => accepted.includes(title));
    if (index !== -1) columnIndex.set(column.key, index);
  }
  const missing = DRIVE_COLUMNS.filter((c) => c.required && !columnIndex.has(c.key)).map((c) => c.label);
  if (missing.length > 0) {
    throw new SheetError(`The first row must hold the column titles. Missing: ${missing.join(", ")}. Download the template to see the layout.`);
  }

  const rows: DriveRow[] = [];
  data.slice(headerIndex + 1).forEach((cells, offset) => {
    const values = blankValues();
    for (const column of DRIVE_COLUMNS) {
      const index = columnIndex.get(column.key);
      if (index !== undefined) values[column.key] = cellText(cells[index], "kind" in column ? column.kind : undefined);
    }
    if (Object.values(values).every((value) => value === "")) return; // blank line
    rows.push({ id: newRowId(), sheetRow: headerIndex + offset + 2, values });
  });

  if (rows.length === 0) throw new SheetError("The sheet has column titles but no job roles under them.");
  if (rows.length > MAX_BULK_ROLES) throw new SheetError(`The sheet has ${rows.length} job roles. At most ${MAX_BULK_ROLES} can be created in one upload: split it into smaller files.`);
  const driveCount = new Set(rows.map((row) => refKey(row))).size;
  if (driveCount > MAX_BULK_DRIVES) throw new SheetError(`The sheet has ${driveCount} drives. At most ${MAX_BULK_DRIVES} can be created in one upload: split it into smaller files.`);
  return rows;
}

const refKey = (row: DriveRow) => row.values.driveRef.trim().toLowerCase();

/** The rows of each drive, in sheet order. */
export function groupDrives(rows: DriveRow[]) {
  const groups = new Map<string, DriveRow[]>();
  for (const row of rows) {
    const key = refKey(row);
    if (!key) continue;
    groups.set(key, [...(groups.get(key) ?? []), row]);
  }
  return [...groups.values()];
}

/** What exists already, to tell which companies, departments and skills will be created. */
export type ExistingNames = {
  companies: Set<string>;
  departments: Map<string, boolean>; // lowercase name -> active
  skills: Map<string, boolean>;
};

export type Check = {
  /** The problems of each row, by row id. */
  problems: Map<string, string[]>;
  /** Names the upload will create, among drives that are ready. */
  toCreate: { companies: string[]; departments: string[]; skills: string[] };
};

const isValidDate = (text: string) => /^\d{4}-\d{2}-\d{2}$/.test(text) && !Number.isNaN(Date.parse(`${text}T00:00:00Z`)) && toDateText(new Date(`${text}T00:00:00Z`)) === text;

export function checkRows(rows: DriveRow[], existing: ExistingNames | null): Check {
  const problems = new Map<string, string[]>(rows.map((row) => [row.id, []]));
  const add = (row: DriveRow, message: string) => problems.get(row.id)!.push(message);
  const toCreate = { companies: new Map<string, string>(), departments: new Map<string, string>(), skills: new Map<string, string>() };

  for (const row of rows) if (!row.values.driveRef.trim()) add(row, "driveRef is required (rows with the same driveRef are one drive)");

  for (const group of groupDrives(rows)) {
    const [first] = group;
    const drive = first.values;

    // Drive details: from the first row; later rows may leave them blank, or repeat them.
    for (const row of group.slice(1)) {
      const differing = DRIVE_KEYS.filter((key) => row.values[key].trim() && row.values[key].trim().toLowerCase() !== drive[key].trim().toLowerCase());
      if (differing.length) add(row, `Drive ${drive.driveRef} details differ from row ${rowLabel(first)}: ${differing.join(", ")} (leave them blank on later rows)`);
    }
    if (!drive.company.trim()) add(first, "company is required");
    else if (existing && !existing.companies.has(drive.company.trim().toLowerCase())) {
      if (!drive.companyLocation.trim()) add(first, `"${drive.company.trim()}" is a new company: add companyLocation so it can be created`);
      else toCreate.companies.set(drive.company.trim().toLowerCase(), drive.company.trim());
    }
    if (!isValidDate(drive.driveDate)) add(first, drive.driveDate ? `driveDate "${drive.driveDate}" is not a date like 2027-02-10` : "driveDate is required");
    if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(drive.driveTime)) add(first, drive.driveTime ? `driveTime "${drive.driveTime}" is not a time like 10:00` : "driveTime is required");
    if (!drive.venue.trim()) add(first, "venue is required");
    if (!isValidDate(drive.registrationEndDate)) add(first, drive.registrationEndDate ? `registrationEndDate "${drive.registrationEndDate}" is not a date like 2027-02-01` : "registrationEndDate is required");
    else if (isValidDate(drive.driveDate) && drive.registrationEndDate > drive.driveDate) add(first, "registrationEndDate cannot be after driveDate");
    if (drive.status.trim() && !toOption(drive.status, STATUS_OPTIONS)) add(first, `Unknown status "${drive.status}": use ${STATUS_OPTIONS.map((o) => o.label).join(", ")}`);

    // Each job role.
    const roleNames = new Map<string, DriveRow>();
    for (const row of group) {
      const v = row.values;
      const required = DRIVE_COLUMNS.filter((c) => c.level === "role" && c.required && !v[c.key].trim()).map((c) => c.label);
      if (required.length) add(row, `Required: ${required.join(", ")}`);
      const roleKey = v.jobRole.trim().toLowerCase();
      if (roleKey && roleNames.has(roleKey)) add(row, `Same jobRole as row ${rowLabel(roleNames.get(roleKey)!)} in drive ${drive.driveRef}`);
      else if (roleKey) roleNames.set(roleKey, row);

      if (v.jobType.trim() && !toOption(v.jobType, JOB_TYPE_OPTIONS)) add(row, `Unknown jobType "${v.jobType}": use ${JOB_TYPE_OPTIONS.map((o) => o.label).join(", ")}`);
      if (v.ctcPackage.trim() && !/\d/.test(v.ctcPackage)) add(row, 'ctcPackage must include an amount, e.g. "8 LPA"');
      if (v.openings.trim() && (!/^\d+$/.test(v.openings.trim()) || Number(v.openings) === 0 || Number(v.openings) > 100000)) add(row, "openings must be a whole number from 1 to 100000");
      if (v.graduationYears.trim()) {
        const years = splitList(v.graduationYears);
        if (years.some((y) => !/^\d{4}$/.test(y))) add(row, "graduationYears must be years like 2027 (several: 2026, 2027)");
        else if (new Set(years).size !== years.length) add(row, "graduationYears has the same year twice");
      }
      if (v.minimumCgpa.trim()) {
        const cgpa = Number(v.minimumCgpa);
        if (!Number.isFinite(cgpa) || cgpa < 0 || cgpa > 10 || !/^\d+(\.\d{1,2})?$/.test(v.minimumCgpa.trim())) add(row, "minimumCgpa must be a number from 0 to 10, at most 2 decimals");
      }
      if (v.maximumBacklogs.trim() && (!/^\d+$/.test(v.maximumBacklogs.trim()) || Number(v.maximumBacklogs) > 100)) add(row, "maximumBacklogs must be a whole number from 0 to 100");
      if (v.selectionProcesses.trim()) {
        const unknown = splitList(v.selectionProcesses).filter((p) => !toOption(p, SELECTION_OPTIONS, SELECTION_ALIASES));
        if (unknown.length) add(row, `Unknown selection round: ${unknown.join(", ")}. Use ${SELECTION_OPTIONS.map((o) => o.label).join(", ")}`);
      }
      if (v.jdPdfUrl.trim() && !/^https?:\/\/\S+$/i.test(v.jdPdfUrl.trim())) add(row, "jdPdfUrl must be a link starting with https://");

      for (const [field, names, label] of [["departments", existing?.departments, "Department"], ["skills", existing?.skills, "Skill"]] as const) {
        const list = splitList(v[field], /[,;\n]/);
        const lower = list.map((n) => n.toLowerCase());
        if (new Set(lower).size !== lower.length) add(row, `${field} has the same name twice`);
        if (!names) continue;
        for (const name of list) {
          const active = names.get(name.toLowerCase());
          if (active === false) add(row, `${label} "${name}" is deactivated: reactivate it or use another one`);
          if (active === undefined) toCreate[field].set(name.toLowerCase(), name);
        }
      }
    }
  }

  return {
    problems,
    toCreate: {
      companies: [...toCreate.companies.values()],
      departments: [...toCreate.departments.values()],
      skills: [...toCreate.skills.values()],
    },
  };
}

/** The drives to send: one per driveRef, roles in sheet order. Only pass groups whose rows are all ready. */
export function toDriveInput(group: DriveRow[]): BulkDriveInput {
  const drive = group[0].values;
  return {
    ref: drive.driveRef.trim(),
    company: { name: drive.company.trim(), location: drive.companyLocation.trim() || null },
    driveDate: drive.driveDate,
    driveTime: drive.driveTime,
    venue: drive.venue.trim(),
    registrationEndDate: drive.registrationEndDate,
    status: (toOption(drive.status, STATUS_OPTIONS) ?? "UPCOMING") as DriveStatus,
    roles: group.map(({ values: v }) => ({
      jobRole: v.jobRole.trim(),
      jobLocation: v.jobLocation.trim(),
      jobType: toOption(v.jobType, JOB_TYPE_OPTIONS)!,
      ctcPackage: v.ctcPackage.trim(),
      numberOfOpenings: Number(v.openings),
      graduationYears: splitList(v.graduationYears).map(Number),
      minimumCgpa: Number(v.minimumCgpa),
      maximumBacklogs: Number(v.maximumBacklogs),
      degrees: splitList(v.degrees),
      departments: splitList(v.departments),
      skills: splitList(v.skills),
      selectionProcesses: splitList(v.selectionProcesses).map((p) => toOption(p, SELECTION_OPTIONS, SELECTION_ALIASES)!),
      otherCriteria: splitList(v.otherCriteria, /[;\n]/),
      jobDescription: v.jobDescription.trim() || null,
      jdPdfUrl: v.jdPdfUrl.trim() || null,
    })),
  };
}

/** Template: the column titles and 5 sample drives (7 job roles) to edit or load as is. */
export const downloadDriveTemplate = () => {
  const cse = "Computer Science and Engineering";
  const it = "Information Technology";
  const ece = "Electronics and Communication Engineering";
  const eee = "Electrical and Electronics Engineering";
  const mech = "Mechanical Engineering";
  const rounds = "Aptitude Test, Technical Interview, HR Interview";
  const sample: Record<ColumnKey, string | number>[] = [
    { driveRef: "D1", company: "Nimbus Software", companyLocation: "Bengaluru", driveDate: "2027-02-10", driveTime: "10:00", venue: "Main Auditorium", registrationEndDate: "2027-02-01", status: "Upcoming",
      jobRole: "Software Engineer", jobLocation: "Bengaluru", jobType: "Full Time", ctcPackage: "8 LPA", openings: 10, graduationYears: "2027", minimumCgpa: 7, maximumBacklogs: 0, degrees: "B.E, B.Tech", departments: `${cse}, ${it}`, skills: "Java, Data Structures, SQL", selectionProcesses: "Online Assessment, Coding Round, Technical Interview, HR Interview", otherCriteria: "No gap year", jobDescription: "Build and maintain web services for enterprise clients.", jdPdfUrl: "" },
    { driveRef: "D1", company: "", companyLocation: "", driveDate: "", driveTime: "", venue: "", registrationEndDate: "", status: "",
      jobRole: "QA Engineer", jobLocation: "Bengaluru", jobType: "Full Time", ctcPackage: "6 LPA", openings: 5, graduationYears: "2027", minimumCgpa: 6.5, maximumBacklogs: 1, degrees: "B.E, B.Tech", departments: `${cse}, ${it}, ${ece}`, skills: "Selenium, Manual Testing", selectionProcesses: rounds, otherCriteria: "", jobDescription: "Plan and automate tests for web and mobile apps.", jdPdfUrl: "" },
    { driveRef: "D2", company: "Orion Analytics", companyLocation: "Hyderabad", driveDate: "2027-02-18", driveTime: "09:30", venue: "Seminar Hall A", registrationEndDate: "2027-02-10", status: "Upcoming",
      jobRole: "Data Analyst", jobLocation: "Hyderabad", jobType: "Full Time", ctcPackage: "7.5 LPA", openings: 8, graduationYears: "2026, 2027", minimumCgpa: 7.5, maximumBacklogs: 0, degrees: "B.E, B.Tech, B.Sc", departments: `${cse}, ${it}`, skills: "Python, SQL, Excel", selectionProcesses: "Online Assessment, Case Study, HR Interview", otherCriteria: "", jobDescription: "Turn client data into dashboards and reports.", jdPdfUrl: "" },
    { driveRef: "D3", company: "Vertex Systems", companyLocation: "Chennai", driveDate: "2027-03-03", driveTime: "10:30", venue: "ECE Block Lab 2", registrationEndDate: "2027-02-24", status: "Upcoming",
      jobRole: "Embedded Engineer", jobLocation: "Chennai", jobType: "Full Time", ctcPackage: "6.5 LPA", openings: 6, graduationYears: "2027", minimumCgpa: 6.5, maximumBacklogs: 0, degrees: "B.E, B.Tech", departments: `${ece}, ${eee}`, skills: "C, Embedded Systems", selectionProcesses: "Technical Test, Technical Interview, HR Interview", otherCriteria: "", jobDescription: "Firmware for industrial controllers.", jdPdfUrl: "" },
    { driveRef: "D3", company: "", companyLocation: "", driveDate: "", driveTime: "", venue: "", registrationEndDate: "", status: "",
      jobRole: "Hardware Intern", jobLocation: "Chennai", jobType: "Internship", ctcPackage: "25000 per month", openings: 4, graduationYears: "2028", minimumCgpa: 6, maximumBacklogs: 2, degrees: "B.E, B.Tech", departments: `${ece}, ${eee}`, skills: "PCB Design, C", selectionProcesses: "Technical Interview, HR Interview", otherCriteria: "6-month internship", jobDescription: "Assist the hardware team with board bring-up and testing.", jdPdfUrl: "" },
    { driveRef: "D4", company: "Bluepeak Finance", companyLocation: "Mumbai", driveDate: "2027-03-12", driveTime: "11:00", venue: "Main Auditorium", registrationEndDate: "2027-03-05", status: "Upcoming",
      jobRole: "Business Analyst", jobLocation: "Mumbai", jobType: "Full Time", ctcPackage: "9 LPA", openings: 5, graduationYears: "2027", minimumCgpa: 7, maximumBacklogs: 0, degrees: "B.E, B.Tech, MBA", departments: `${cse}, ${it}, ${mech}`, skills: "Excel, SQL, Communication", selectionProcesses: "Aptitude Test, Group Discussion, HR Interview", otherCriteria: "", jobDescription: "Work with product teams on requirements and reporting.", jdPdfUrl: "" },
    { driveRef: "D5", company: "Greenleaf Motors", companyLocation: "Pune", driveDate: "2027-03-20", driveTime: "09:00", venue: "Mechanical Block Hall", registrationEndDate: "2027-03-12", status: "Draft",
      jobRole: "Graduate Engineer Trainee", jobLocation: "Pune", jobType: "Full Time", ctcPackage: "5.5 LPA", openings: 12, graduationYears: "2027", minimumCgpa: 6, maximumBacklogs: 1, degrees: "B.E, B.Tech", departments: `${mech}, ${eee}`, skills: "AutoCAD, Manufacturing Processes", selectionProcesses: rounds, otherCriteria: "Willing to relocate", jobDescription: "Rotational programme across plant operations.", jdPdfUrl: "" },
  ];
  return downloadExcel("bulk_drives_template", [
    DRIVE_COLUMNS.map((c) => c.label),
    ...sample.map((row) => DRIVE_COLUMNS.map((c) => row[c.key])),
  ], { sheetName: "Drives" });
};
