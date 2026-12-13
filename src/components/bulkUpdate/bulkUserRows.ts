// Reading and checking the rows of a bulk user upload. The checks match the backend's
// (POST /api/users/bulk), which checks everything again.
import type { SheetData } from "read-excel-file/browser";
import type { BackendUserRole, BulkUserInput } from "../../redux/api";
import { downloadExcel } from "../exportExcel";
import { SheetError } from "./sheetUtils";

export const MAX_BULK_USERS = 500;
export const MIN_PASSWORD_LENGTH = 8;

export const ROLE_OPTIONS: { value: BackendUserRole; label: string }[] = [
  { value: "STUDENT", label: "Student" },
  { value: "PLACEMENT_OFFICER", label: "Placement Officer" },
  { value: "ADMIN", label: "Admin" },
  { value: "RECRUITER", label: "Recruiter" },
];

export type DraftRow = {
  id: string;
  /** The row number in the uploaded sheet; null for a row added on this page. */
  sheetRow: number | null;
  email: string;
  password: string;
  /** A role the backend accepts, or "" when the sheet's value was not recognised. */
  role: BackendUserRole | "";
  /** The role as written in the sheet, to show when it was not recognised. */
  roleText: string;
};

let nextId = 0;
export const newRowId = () => `row-${(nextId += 1)}`;

export const emptyRow = (): DraftRow => ({ id: newRowId(), sheetRow: null, email: "", password: "", role: "", roleText: "" });

const squash = (text: string) => text.toLowerCase().replace(/[^a-z]/g, "");

/** "Placement Officer", "placement_officer", "PO" … -> PLACEMENT_OFFICER; "" when unknown. */
export function toRole(text: string): BackendUserRole | "" {
  const key = squash(text);
  if (["student", "students", "stu"].includes(key)) return "STUDENT";
  if (["placementofficer", "placementofficers", "officer", "po", "tpo"].includes(key)) return "PLACEMENT_OFFICER";
  if (["admin", "admins", "administrator"].includes(key)) return "ADMIN";
  if (["recruiter", "recruiters"].includes(key)) return "RECRUITER";
  return "";
}

const COLUMN_NAMES: Record<"email" | "password" | "role", string[]> = {
  email: ["email", "emailaddress", "emailid", "mail", "username"],
  password: ["password", "pass", "pwd"],
  role: ["role", "userrole", "type", "usertype"],
};

const cellText = (value: unknown) => {
  if (value === null || value === undefined) return "";
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).trim();
};

/** Reads the first sheet. Its first non-empty row must hold the column titles: email, password, role. */
export async function readUserSheet(file: File): Promise<DraftRow[]> {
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
  const column = (field: keyof typeof COLUMN_NAMES) => titles.findIndex((title) => COLUMN_NAMES[field].includes(title));
  const columns = { email: column("email"), password: column("password"), role: column("role") };
  const missing = Object.entries(columns).filter(([, index]) => index === -1).map(([field]) => field);
  if (missing.length > 0) {
    throw new SheetError(`The first row must hold the column titles. Missing: ${missing.join(", ")}. Download the template to see the layout.`);
  }

  const rows: DraftRow[] = [];
  data.slice(headerIndex + 1).forEach((cells, offset) => {
    const email = cellText(cells[columns.email]);
    const password = cellText(cells[columns.password]);
    const roleText = cellText(cells[columns.role]);
    if (!email && !password && !roleText) return; // blank line
    rows.push({ id: newRowId(), sheetRow: headerIndex + offset + 2, email, password, role: toRole(roleText), roleText });
  });

  if (rows.length === 0) throw new SheetError("The sheet has column titles but no users under them.");
  if (rows.length > MAX_BULK_USERS) {
    throw new SheetError(`The sheet has ${rows.length} users. At most ${MAX_BULK_USERS} can be created in one upload: split it into smaller files.`);
  }
  return rows;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The problems with each row, by row id. A row with none is ready to send. */
export function checkRows(rows: DraftRow[]): Map<string, string[]> {
  const firstByEmail = new Map<string, number>();
  rows.forEach((row, index) => {
    const email = row.email.trim().toLowerCase();
    if (email && !firstByEmail.has(email)) firstByEmail.set(email, index);
  });

  const problems = new Map<string, string[]>();
  rows.forEach((row, index) => {
    const list: string[] = [];
    const email = row.email.trim().toLowerCase();
    if (!email) list.push("Email is required");
    else if (!EMAIL_PATTERN.test(email)) list.push("Email is not valid");
    else if (firstByEmail.get(email) !== index) list.push(`Same email as row ${rowLabel(rows[firstByEmail.get(email)!])}`);

    if (!row.password) list.push("Password is required");
    else if (row.password.length < MIN_PASSWORD_LENGTH) list.push(`Password needs at least ${MIN_PASSWORD_LENGTH} characters`);

    if (!row.role) list.push(row.roleText ? `Unknown role "${row.roleText}"` : "Role is required");
    problems.set(row.id, list);
  });
  return problems;
}

export const rowLabel = (row: DraftRow) => (row.sheetRow === null ? "new" : String(row.sheetRow));

export const toInput = (row: DraftRow): BulkUserInput => ({
  email: row.email.trim().toLowerCase(),
  password: row.password,
  role: row.role as BackendUserRole,
});

export const downloadTemplate = () =>
  downloadExcel("bulk_users_template", [
    ["email", "password", "role"],
    ["student1@college.edu", "ChangeMe@123", "Student"],
    ["officer1@college.edu", "ChangeMe@123", "Placement Officer"],
    ["recruiter1@company.com", "ChangeMe@123", "Recruiter"],
  ], { sheetName: "Users" });
