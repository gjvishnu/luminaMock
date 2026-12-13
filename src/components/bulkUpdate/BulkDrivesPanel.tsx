import { memo, useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, CalendarDays, CheckCircle2, Download, FileSpreadsheet, Info, LoaderCircle, Plus, RotateCcw, Trash2, TriangleAlert, Upload, XCircle } from "lucide-react";
import {
  useBulkCreateDrivesMutation,
  useGetCompaniesQuery,
  useGetDepartmentsQuery,
  useGetSkillsQuery,
  type BulkCreateDrivesResponse,
} from "../../redux/api";
import { getErrorMessage } from "../feedback/errorMessage";
import { downloadExcel } from "../exportExcel";
import {
  checkRows,
  DRIVE_COLUMNS,
  downloadDriveTemplate,
  emptyDriveRow,
  groupDrives,
  JOB_TYPE_OPTIONS,
  MAX_BULK_DRIVES,
  MAX_BULK_ROLES,
  readDriveSheet,
  rowLabel,
  SELECTION_OPTIONS,
  STATUS_OPTIONS,
  toDriveInput,
  type ColumnKey,
  type DriveRow,
  type ExistingNames,
} from "./bulkDriveRows";
import { Steps, UploadPanel } from "./shared";

type Step =
  | { name: "upload" }
  | { name: "review"; fileName: string }
  | { name: "results"; response: BulkCreateDrivesResponse; sent: DriveRow[][]; notSent: DriveRow[] };

/** The Drives tab of Bulk Update: create many campus drives with their job roles from one Excel sheet. */
export const BulkDrivesPanel = () => {
  const [step, setStep] = useState<Step>({ name: "upload" });
  const [rows, setRows] = useState<DriveRow[]>([]);

  return (
    <div className="space-y-4">
      <Steps current={step.name} />

      {step.name === "upload" && (
        <UploadPanel
          limitLabel={`up to ${MAX_BULK_DRIVES} drives and ${MAX_BULK_ROLES} job roles`}
          read={readDriveSheet}
          onRead={(fileName, read) => {
            setRows(read);
            setStep({ name: "review", fileName });
          }}
          aside={<DrivesSheetLayout />}
        />
      )}
      {step.name === "review" && (
        <ReviewStep
          fileName={step.fileName}
          rows={rows}
          setRows={setRows}
          onBack={() => setStep({ name: "upload" })}
          onDone={(response, sent, notSent) => setStep({ name: "results", response, sent, notSent })}
        />
      )}
      {step.name === "results" && (
        <ResultsStep
          response={step.response}
          sent={step.sent}
          notSent={step.notSent}
          onFix={(toFix) => {
            setRows(toFix);
            setStep({ name: "review", fileName: "Drives that were not created" });
          }}
          onRestart={() => {
            setRows([]);
            setStep({ name: "upload" });
          }}
        />
      )}
    </div>
  );
};

function DrivesSheetLayout() {
  return (
    <>
      <h2 className="text-sm font-bold text-slate-800">Sheet layout</h2>
      <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-slate-600">
        <li>The first row holds the column titles. <span className="font-semibold">Each row below it is one job role.</span></li>
        <li>Rows with the same <span className="font-mono">driveRef</span> (e.g. D1) are one drive. Fill the drive columns on its first row; later rows can leave them blank.</li>
        <li>Lists are comma-separated: <span className="font-mono">B.E, B.Tech</span>. Separate other criteria with <span className="font-mono">;</span></li>
        <li>Companies, departments and skills are matched by name. Missing ones are created; a new company needs <span className="font-mono">companyLocation</span>.</li>
        <li>Dates like <span className="font-mono">2027-02-10</span>, time like <span className="font-mono">10:00</span>. A blank status means Upcoming.</li>
      </ul>
      <details className="mt-3 text-[11px] text-slate-600">
        <summary className="cursor-pointer font-semibold text-slate-700">Allowed values</summary>
        <p className="mt-1.5"><span className="font-semibold">status:</span> {STATUS_OPTIONS.map((o) => o.label).join(", ")}</p>
        <p className="mt-1"><span className="font-semibold">jobType:</span> {JOB_TYPE_OPTIONS.map((o) => o.label).join(", ")}</p>
        <p className="mt-1"><span className="font-semibold">selectionProcesses:</span> {SELECTION_OPTIONS.map((o) => o.label).join(", ")}</p>
        <p className="mt-1"><span className="font-semibold">Required:</span> {DRIVE_COLUMNS.filter((c) => c.required).map((c) => c.label).join(", ")}</p>
      </details>
      <button
        type="button"
        onClick={() => void downloadDriveTemplate()}
        className="mt-4 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
      >
        <Download size={14} /> Download template (5 sample drives)
      </button>
      <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
        A drive for the same company on the same date at the same venue is skipped, so uploading a file twice does not create copies.
      </p>
    </>
  );
}

/** What already exists, from the same lists the drive forms use; null while loading or on error. */
function useExistingNames(): ExistingNames | null {
  const companies = useGetCompaniesQuery();
  const departments = useGetDepartmentsQuery();
  const skills = useGetSkillsQuery();
  return useMemo(() => {
    if (!companies.data || !departments.data || !skills.data) return null;
    const active = (status?: string) => !status || status === "ACTIVE";
    return {
      companies: new Set(companies.data.filter((c) => active(c.status)).map((c) => c.name.trim().toLowerCase())),
      departments: new Map(departments.data.map((d) => [d.name.trim().toLowerCase(), active(d.status)])),
      skills: new Map(skills.data.map((s) => [s.skill.trim().toLowerCase(), active(s.status)])),
    };
  }, [companies.data, departments.data, skills.data]);
}

function ReviewStep({
  fileName,
  rows,
  setRows,
  onBack,
  onDone,
}: {
  fileName: string;
  rows: DriveRow[];
  setRows: React.Dispatch<React.SetStateAction<DriveRow[]>>;
  onBack: () => void;
  onDone: (response: BulkCreateDrivesResponse, sent: DriveRow[][], notSent: DriveRow[]) => void;
}) {
  const [onlyErrors, setOnlyErrors] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bulkCreateDrives, { isLoading }] = useBulkCreateDrivesMutation();
  const existing = useExistingNames();

  const { problems, toCreate } = useMemo(() => checkRows(rows, existing), [rows, existing]);
  const groups = useMemo(() => groupDrives(rows), [rows]);
  const isReady = (row: DriveRow) => (problems.get(row.id)?.length ?? 0) === 0;
  // Later rows of a drive show its details (from its first row) in their blank drive cells.
  const firstRowOf = useMemo(() => new Map(groups.flatMap((group) => group.slice(1).map((row) => [row.id, group[0]] as const))), [groups]);
  const readyGroups = groups.filter((group) => group.every(isReady));
  const readyRoleCount = readyGroups.reduce((sum, group) => sum + group.length, 0);
  const badDrives = groups.length - readyGroups.length;
  const shown = onlyErrors ? rows.filter((row) => !isReady(row) || groups.some((g) => g.includes(row) && !g.every(isReady))) : rows;

  const updateRow = useCallback((id: string, key: ColumnKey, value: string) => {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, values: { ...row.values, [key]: value } } : row)));
  }, [setRows]);
  const removeRow = useCallback((id: string) => setRows((current) => current.filter((row) => row.id !== id)), [setRows]);

  const submit = async () => {
    if (readyGroups.length === 0 || isLoading) return;
    setError(null);
    try {
      const response = await bulkCreateDrives(readyGroups.map(toDriveInput)).unwrap();
      const sentIds = new Set(readyGroups.flat().map((row) => row.id));
      onDone(response, readyGroups, rows.filter((row) => !sentIds.has(row.id)));
    } catch (err) {
      setError(getErrorMessage(err, "Could not create the drives. Try again."));
    }
  };

  const willCreate = [
    toCreate.companies.length && `${toCreate.companies.length} ${toCreate.companies.length === 1 ? "company" : "companies"} (${toCreate.companies.join(", ")})`,
    toCreate.departments.length && `${toCreate.departments.length} ${toCreate.departments.length === 1 ? "department" : "departments"} (${toCreate.departments.join(", ")})`,
    toCreate.skills.length && `${toCreate.skills.length} ${toCreate.skills.length === 1 ? "skill" : "skills"} (${toCreate.skills.join(", ")})`,
  ].filter(Boolean);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 truncate text-xs font-semibold text-slate-700"><FileSpreadsheet size={14} className="shrink-0 text-emerald-600" /> {fileName}</p>
          <div className="mt-2 flex flex-wrap gap-2 text-[11px] font-semibold">
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">{groups.length} drives · {rows.length} job roles</span>
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700">{readyGroups.length} drives ready</span>
            {badDrives > 0 && <span className="rounded-full bg-rose-50 px-2.5 py-1 text-rose-700">{badDrives} need fixing</span>}
          </div>
        </div>
        <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-600">
          <input type="checkbox" checked={onlyErrors} onChange={(event) => setOnlyErrors(event.target.checked)} className="accent-cyan-500" />
          Only drives with errors
        </label>
      </div>

      {willCreate.length > 0 && (
        <p className="flex items-start gap-2 rounded-md border border-cyan-200 bg-cyan-50 px-3 py-2 text-xs text-cyan-800">
          <Info size={14} className="mt-0.5 shrink-0" />
          <span>Not in Lumina yet, so the upload will create: {willCreate.join("; ")}. New skills get the category and domain "General".</span>
        </p>
      )}
      {!existing && (
        <p className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          <Info size={14} className="mt-0.5 shrink-0" /> Checking which companies, departments and skills already exist…
        </p>
      )}

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="max-h-[62vh] overflow-auto">
          <table className="w-max min-w-full text-left text-xs">
            <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] font-semibold text-slate-500">
              <tr>
                <th className="sticky left-0 z-20 bg-slate-50 px-2 py-2.5">Row</th>
                {DRIVE_COLUMNS.map((column) => (
                  <th key={column.key} className={`whitespace-nowrap px-2 py-2.5 font-mono ${column.level === "drive" ? "text-indigo-600" : ""}`}>
                    {column.label}{column.required && <span className="text-rose-500">*</span>}
                  </th>
                ))}
                <th className="min-w-[260px] px-2 py-2.5">Check</th>
                <th className="px-2 py-2.5"><span className="sr-only">Remove</span></th>
              </tr>
            </thead>
            <tbody>
              {shown.map((row, index) => (
                <EditableDriveRow
                  key={row.id}
                  row={row}
                  problems={problems.get(row.id) ?? []}
                  firstRow={firstRowOf.get(row.id) ?? null}
                  newDrive={index === 0 || shown[index - 1].values.driveRef.trim().toLowerCase() !== row.values.driveRef.trim().toLowerCase()}
                  disabled={isLoading}
                  onChange={updateRow}
                  onRemove={removeRow}
                />
              ))}
              {shown.length === 0 && (
                <tr><td colSpan={DRIVE_COLUMNS.length + 3} className="px-3 py-8 text-center text-xs text-slate-500">{rows.length === 0 ? "No rows left. Add one, or upload another file." : "No drives with errors."}</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="border-t border-slate-100 px-3 py-2">
          <button
            type="button"
            disabled={isLoading || rows.length >= MAX_BULK_ROLES}
            onClick={() => { setOnlyErrors(false); setRows((current) => [...current, emptyDriveRow(current.at(-1)?.values.driveRef ?? "")]); }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-600 hover:text-cyan-700 disabled:opacity-50"
          >
            <Plus size={14} /> Add job role row
          </button>
          <span className="ml-3 text-[11px] text-slate-400">Indigo columns are drive details; the rest describe the job role.</span>
        </div>
      </div>

      {error && <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700" role="alert">{error}</p>}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <button type="button" disabled={isLoading} onClick={onBack} className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-50">
          <ArrowLeft size={14} /> Upload a different file
        </button>
        <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
          {badDrives > 0 && readyGroups.length > 0 && (
            <p className="text-[11px] text-slate-500">{badDrives} {badDrives === 1 ? "drive" : "drives"} with errors will be left out. Fix them to include them.</p>
          )}
          <button
            type="button"
            disabled={readyGroups.length === 0 || isLoading || !existing}
            onClick={() => void submit()}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-md bg-cyan-500 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-cyan-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isLoading ? <LoaderCircle size={14} className="animate-spin" /> : <CalendarDays size={14} />}
            {isLoading
              ? `Creating ${readyGroups.length} drives…`
              : `Create ${readyGroups.length} ${readyGroups.length === 1 ? "drive" : "drives"} (${readyRoleCount} job ${readyRoleCount === 1 ? "role" : "roles"})`}
          </button>
        </div>
      </div>
    </div>
  );
}

const inputClass = "h-8 rounded-md border px-2 text-xs text-slate-700 outline-none transition focus:ring-2 disabled:bg-slate-50";
const okInput = `${inputClass} border-slate-200 focus:border-cyan-300 focus:ring-cyan-100`;
const badInput = `${inputClass} border-rose-300 bg-rose-50/40 focus:border-rose-400 focus:ring-rose-100`;

const EditableDriveRow = memo(
  function EditableDriveRow({
    row,
    problems,
    firstRow,
    newDrive,
    disabled,
    onChange,
    onRemove,
  }: {
    row: DriveRow;
    problems: string[];
    /** The first row of this row's drive, when this is a later row: its drive details fill the blanks. */
    firstRow: DriveRow | null;
    /** First row of its drive in the list: drawn with a heavier line above. */
    newDrive: boolean;
    disabled: boolean;
    onChange: (id: string, key: ColumnKey, value: string) => void;
    onRemove: (id: string) => void;
  }) {
    const ok = problems.length === 0;
    // Whole words only, so "company" does not also mark "companyLocation".
    const mentions = (label: string) => problems.some((problem) => new RegExp(`\\b${label}\\b`).test(problem));
    return (
      <tr className={`align-top ${newDrive ? "border-t-2 border-slate-300" : "border-t border-slate-100"} ${ok ? "" : "bg-rose-50/30"}`}>
        <td className={`sticky left-0 z-[5] px-2 py-2 pt-3.5 font-mono text-[11px] text-slate-500 ${ok ? "bg-white" : "bg-rose-50"}`}>{rowLabel(row)}</td>
        {DRIVE_COLUMNS.map((column) => {
          const inherited = firstRow && column.level === "drive" && column.key !== "driveRef" ? firstRow.values[column.key] : null;
          return (
            <td key={column.key} className="px-2 py-2">
              <input
                aria-label={`${column.label}, row ${rowLabel(row)}`}
                value={row.values[column.key]}
                disabled={disabled}
                placeholder={inherited !== null ? inherited || "—" : column.hint}
                onChange={(event) => onChange(row.id, column.key, event.target.value)}
                title={row.values[column.key] || (inherited ? `Same as row ${rowLabel(firstRow!)}: ${inherited}` : column.hint)}
                className={`${column.width} ${mentions(column.label) ? badInput : okInput} ${inherited !== null ? "bg-slate-50 placeholder:text-slate-400 placeholder:italic" : "placeholder:text-slate-300"}`}
              />
            </td>
          );
        })}
        <td className="px-2 py-2 pt-2.5">
          {ok ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600"><CheckCircle2 size={13} /> Ready</span>
          ) : (
            <ul className="space-y-0.5 text-[11px] text-rose-600">
              {problems.map((problem) => <li key={problem} className="flex gap-1"><XCircle size={12} className="mt-0.5 shrink-0" />{problem}</li>)}
            </ul>
          )}
        </td>
        <td className="px-2 py-2">
          <button type="button" aria-label={`Remove row ${rowLabel(row)}`} disabled={disabled} onClick={() => onRemove(row.id)} className="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40">
            <Trash2 size={14} />
          </button>
        </td>
      </tr>
    );
  },
  (before, after) =>
    before.row === after.row &&
    before.firstRow === after.firstRow &&
    before.newDrive === after.newDrive &&
    before.disabled === after.disabled &&
    before.onChange === after.onChange &&
    before.onRemove === after.onRemove &&
    before.problems.join("|") === after.problems.join("|"),
);

const RESULT_STYLE = {
  created: { label: "Created", className: "bg-emerald-50 text-emerald-700" },
  skipped: { label: "Skipped", className: "bg-amber-50 text-amber-700" },
  failed: { label: "Failed", className: "bg-rose-50 text-rose-700" },
} as const;

const createdNote = (created?: { company: string | null; departments: string[]; skills: string[] }) =>
  [
    created?.company && `new company ${created.company}`,
    created?.departments.length && `new departments: ${created.departments.join(", ")}`,
    created?.skills.length && `new skills: ${created.skills.join(", ")}`,
  ].filter(Boolean).join(" · ");

function ResultsStep({
  response,
  sent,
  notSent,
  onFix,
  onRestart,
}: {
  response: BulkCreateDrivesResponse;
  sent: DriveRow[][];
  notSent: DriveRow[];
  onFix: (rows: DriveRow[]) => void;
  onRestart: () => void;
}) {
  const navigate = useNavigate();
  const { summary, results } = response;
  // Results come back in the order the drives were sent.
  const failedRows = results.flatMap((result, index) => (result.status === "failed" ? sent[index] ?? [] : []));
  const toFix = [...failedRows, ...notSent];

  const tiles = [
    { label: "Drives created", value: summary.created, tone: "text-emerald-600" },
    { label: "Job roles created", value: summary.rolesCreated, tone: "text-cyan-600" },
    { label: "Skipped (already exist)", value: summary.skipped, tone: "text-amber-600" },
    { label: "Failed", value: summary.failed, tone: "text-rose-600" },
  ];

  const downloadResults = () =>
    downloadExcel("bulk_drives_results", [
      ["driveRef", "Company", "Job roles", "Result", "Details"],
      ...results.map((result) => [result.ref ?? "", result.company, result.roles, RESULT_STYLE[result.status].label, result.message ?? createdNote(result.created)]),
      ...groupDrives(notSent).map((group) => [group[0].values.driveRef, group[0].values.company, group.length, "Not sent", "Had errors on the check step"]),
    ], { sheetName: "Results" });

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((tile) => (
          <div key={tile.label} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <p className={`text-2xl font-bold ${tile.tone}`}>{tile.value}</p>
            <p className="mt-1 text-[11px] font-medium text-slate-500">{tile.label}</p>
          </div>
        ))}
      </div>

      {notSent.length > 0 && (
        <p className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          <TriangleAlert size={14} className="mt-0.5 shrink-0" />
          {notSent.length} job role {notSent.length === 1 ? "row was" : "rows were"} not sent because of errors on the check step.
        </p>
      )}

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="max-h-[55vh] overflow-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="sticky top-0 bg-slate-50 text-[11px] font-semibold text-slate-500">
              <tr><th className="w-20 px-3 py-2.5">driveRef</th><th className="px-3 py-2.5">Company</th><th className="w-24 px-3 py-2.5">Job roles</th><th className="w-28 px-3 py-2.5">Result</th><th className="px-3 py-2.5">Details</th></tr>
            </thead>
            <tbody>
              {results.map((result) => (
                <tr key={result.index} className="border-t border-slate-100">
                  <td className="px-3 py-2 font-mono text-[11px] text-slate-500">{result.ref ?? result.index}</td>
                  <td className="px-3 py-2 font-medium text-slate-700">{result.company}</td>
                  <td className="px-3 py-2 text-slate-600">{result.roles}</td>
                  <td className="px-3 py-2"><span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${RESULT_STYLE[result.status].className}`}>{RESULT_STYLE[result.status].label}</span></td>
                  <td className="px-3 py-2 text-[11px] text-slate-500">{result.message ?? (createdNote(result.created) || "—")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
        <button type="button" onClick={() => void downloadResults()} className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50">
          <Download size={14} /> Download results
        </button>
        {toFix.length > 0 && (
          <button type="button" onClick={() => onFix(toFix)} className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 transition hover:bg-rose-100">
            <RotateCcw size={14} /> Fix drives that were not created
          </button>
        )}
        <button type="button" onClick={onRestart} className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50">
          <Upload size={14} /> Upload another file
        </button>
        <button type="button" onClick={() => navigate("/campusdrive")} className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-cyan-500 px-3 text-xs font-semibold text-white shadow-sm transition hover:bg-cyan-600">
          <CalendarDays size={14} /> View drives
        </button>
      </div>
    </div>
  );
}
