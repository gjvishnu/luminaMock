import { memo, useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  LoaderCircle,
  Plus,
  RotateCcw,
  Trash2,
  TriangleAlert,
  Upload,
  UsersRound,
  XCircle,
} from "lucide-react";
import { useBulkCreateUsersMutation, type BackendUserRole, type BulkCreateUsersResponse, type BulkUserResultStatus } from "../../redux/api";
import { getErrorMessage } from "../feedback/errorMessage";
import { downloadExcel } from "../exportExcel";
import {
  checkRows,
  downloadTemplate,
  emptyRow,
  MAX_BULK_USERS,
  MIN_PASSWORD_LENGTH,
  readUserSheet,
  ROLE_OPTIONS,
  rowLabel,
  toInput,
  type DraftRow,
} from "./bulkUserRows";
import { Steps, UploadPanel } from "./shared";

type Step =
  | { name: "upload" }
  | { name: "review"; fileName: string }
  | { name: "results"; response: BulkCreateUsersResponse; sent: DraftRow[]; notSent: DraftRow[] };

/** The Users tab of Bulk Update: create many logins from one Excel sheet. */
export const BulkUsersPanel = () => {
  const [step, setStep] = useState<Step>({ name: "upload" });
  const [rows, setRows] = useState<DraftRow[]>([]);

  return (
    <div className="space-y-4">
      <Steps current={step.name} />

      {step.name === "upload" && (
        <UploadPanel
          limitLabel={`up to ${MAX_BULK_USERS} users`}
          read={readUserSheet}
          onRead={(fileName, read) => {
            setRows(read);
            setStep({ name: "review", fileName });
          }}
          aside={<UsersSheetLayout />}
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
            setStep({ name: "review", fileName: "Rows that were not created" });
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

function UsersSheetLayout() {
  return (
    <>
        <h2 className="text-sm font-bold text-slate-800">Sheet layout</h2>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">The first row holds the column titles. Each row below it is one user.</p>
        <table className="mt-3 w-full text-left text-[11px]">
          <thead className="text-slate-500">
            <tr><th className="pb-1 font-semibold">Column</th><th className="pb-1 font-semibold">Rule</th></tr>
          </thead>
          <tbody className="text-slate-700">
            <tr className="border-t border-slate-100"><td className="py-1.5 pr-3 font-mono">email</td><td>a valid email, unique</td></tr>
            <tr className="border-t border-slate-100"><td className="py-1.5 pr-3 font-mono">password</td><td>at least {MIN_PASSWORD_LENGTH} characters</td></tr>
            <tr className="border-t border-slate-100"><td className="py-1.5 pr-3 font-mono">role</td><td>Student, Placement Officer, Admin or Recruiter</td></tr>
          </tbody>
        </table>
        <button
          type="button"
          onClick={() => void downloadTemplate()}
          className="mt-4 inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
        >
          <Download size={14} /> Download template
        </button>
        <p className="mt-3 text-[11px] leading-relaxed text-slate-500">
          An email that already has an active account is skipped. A deleted account with the same email is restored with the new password and role.
        </p>
    </>
  );
}

function ReviewStep({
  fileName,
  rows,
  setRows,
  onBack,
  onDone,
}: {
  fileName: string;
  rows: DraftRow[];
  setRows: React.Dispatch<React.SetStateAction<DraftRow[]>>;
  onBack: () => void;
  onDone: (response: BulkCreateUsersResponse, sent: DraftRow[], notSent: DraftRow[]) => void;
}) {
  const [onlyErrors, setOnlyErrors] = useState(false);
  const [showPasswords, setShowPasswords] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bulkCreateUsers, { isLoading }] = useBulkCreateUsersMutation();

  const problems = useMemo(() => checkRows(rows), [rows]);
  const validRows = rows.filter((row) => problems.get(row.id)?.length === 0);
  const invalidCount = rows.length - validRows.length;
  const shown = onlyErrors ? rows.filter((row) => (problems.get(row.id)?.length ?? 0) > 0) : rows;

  const updateRow = useCallback((id: string, change: Partial<DraftRow>) => {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...change } : row)));
  }, [setRows]);
  const removeRow = useCallback((id: string) => {
    setRows((current) => current.filter((row) => row.id !== id));
  }, [setRows]);

  const submit = async () => {
    if (validRows.length === 0 || isLoading) return;
    setError(null);
    try {
      const response = await bulkCreateUsers(validRows.map(toInput)).unwrap();
      onDone(response, validRows, rows.filter((row) => (problems.get(row.id)?.length ?? 0) > 0));
    } catch (err) {
      setError(getErrorMessage(err, "Could not create the users. Try again."));
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 truncate text-xs font-semibold text-slate-700"><FileSpreadsheet size={14} className="shrink-0 text-emerald-600" /> {fileName}</p>
          <div className="mt-2 flex flex-wrap gap-2 text-[11px] font-semibold">
            <span className="rounded-full bg-slate-100 px-2.5 py-1 text-slate-700">{rows.length} rows</span>
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-emerald-700">{validRows.length} ready</span>
            {invalidCount > 0 && <span className="rounded-full bg-rose-50 px-2.5 py-1 text-rose-700">{invalidCount} need fixing</span>}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="flex cursor-pointer items-center gap-1.5 text-slate-600">
            <input type="checkbox" checked={onlyErrors} onChange={(event) => setOnlyErrors(event.target.checked)} className="accent-cyan-500" />
            Only rows with errors
          </label>
          <button type="button" onClick={() => setShowPasswords((value) => !value)} className="inline-flex items-center gap-1.5 font-semibold text-slate-600 hover:text-slate-900">
            {showPasswords ? <EyeOff size={14} /> : <Eye size={14} />} {showPasswords ? "Hide" : "Show"} passwords
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="max-h-[60vh] overflow-auto">
          <table className="w-full min-w-[980px] text-left text-xs">
            <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] font-semibold text-slate-500">
              <tr>
                <th className="w-14 px-3 py-2.5">Row</th>
                <th className="min-w-[240px] px-3 py-2.5">Email</th>
                <th className="w-48 px-3 py-2.5">Password</th>
                <th className="w-44 px-3 py-2.5">Role</th>
                <th className="w-56 px-3 py-2.5">Check</th>
                <th className="w-12 px-3 py-2.5"><span className="sr-only">Remove</span></th>
              </tr>
            </thead>
            <tbody>
              {shown.map((row) => (
                <EditableRow
                  key={row.id}
                  row={row}
                  problems={problems.get(row.id) ?? []}
                  showPassword={showPasswords}
                  disabled={isLoading}
                  onChange={updateRow}
                  onRemove={removeRow}
                />
              ))}
              {shown.length === 0 && (
                <tr><td colSpan={6} className="px-3 py-8 text-center text-xs text-slate-500">{rows.length === 0 ? "No rows left. Add one, or upload another file." : "No rows with errors."}</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="border-t border-slate-100 px-3 py-2">
          <button
            type="button"
            disabled={isLoading || rows.length >= MAX_BULK_USERS}
            onClick={() => { setOnlyErrors(false); setRows((current) => [...current, emptyRow()]); }}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-600 hover:text-cyan-700 disabled:opacity-50"
          >
            <Plus size={14} /> Add row
          </button>
        </div>
      </div>

      {error && <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700" role="alert">{error}</p>}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <button type="button" disabled={isLoading} onClick={onBack} className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-50">
          <ArrowLeft size={14} /> Upload a different file
        </button>
        <div className="flex flex-col items-stretch gap-2 sm:flex-row sm:items-center">
          {invalidCount > 0 && validRows.length > 0 && (
            <p className="text-[11px] text-slate-500">{invalidCount} {invalidCount === 1 ? "row" : "rows"} with errors will be left out. Fix them to include them.</p>
          )}
          <button
            type="button"
            disabled={validRows.length === 0 || isLoading}
            onClick={() => void submit()}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-md bg-cyan-500 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-cyan-600 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isLoading ? <LoaderCircle size={14} className="animate-spin" /> : <UsersRound size={14} />}
            {isLoading ? `Creating ${validRows.length} users…` : `Create ${validRows.length} ${validRows.length === 1 ? "user" : "users"}`}
          </button>
        </div>
      </div>
      {isLoading && (
        <p className="text-right text-[11px] text-slate-500">Each password is encrypted before it is saved, so a large sheet can take up to a minute. Keep this page open.</p>
      )}
    </div>
  );
}

const inputClass = "h-8 w-full rounded-md border px-2 text-xs text-slate-700 outline-none transition focus:ring-2 disabled:bg-slate-50";
const okInput = `${inputClass} border-slate-200 focus:border-cyan-300 focus:ring-cyan-100`;
const badInput = `${inputClass} border-rose-300 bg-rose-50/40 focus:border-rose-400 focus:ring-rose-100`;

const EditableRow = memo(
  function EditableRow({
    row,
    problems,
    showPassword,
    disabled,
    onChange,
    onRemove,
  }: {
    row: DraftRow;
    problems: string[];
    showPassword: boolean;
    disabled: boolean;
    onChange: (id: string, change: Partial<DraftRow>) => void;
    onRemove: (id: string) => void;
  }) {
    const [revealed, setRevealed] = useState(false);
    const passwordVisible = showPassword || revealed;
    const has = (word: string) => problems.some((problem) => problem.toLowerCase().includes(word));
    const ok = problems.length === 0;
    return (
      <tr className={`border-t border-slate-100 align-top ${ok ? "" : "bg-rose-50/30"}`}>
        <td className="px-3 py-2 pt-3.5 font-mono text-[11px] text-slate-500">{rowLabel(row)}</td>
        <td className="px-3 py-2">
          <input aria-label={`Email, row ${rowLabel(row)}`} value={row.email} disabled={disabled} onChange={(event) => onChange(row.id, { email: event.target.value })} className={has("email") ? badInput : okInput} placeholder="name@example.com" />
        </td>
        <td className="px-3 py-2">
          <div className="relative">
            <input aria-label={`Password, row ${rowLabel(row)}`} type={passwordVisible ? "text" : "password"} autoComplete="new-password" value={row.password} disabled={disabled} onChange={(event) => onChange(row.id, { password: event.target.value })} className={`${has("password") ? badInput : okInput} pr-8`} />
            <button
              type="button"
              disabled={showPassword}
              onClick={() => setRevealed((value) => !value)}
              aria-label={`${passwordVisible ? "Hide" : "Show"} password, row ${rowLabel(row)}`}
              aria-pressed={passwordVisible}
              title={showPassword ? "All passwords are shown" : passwordVisible ? "Hide password" : "Show password"}
              className="absolute inset-y-0 right-0 flex w-8 items-center justify-center text-slate-400 transition hover:text-slate-700 disabled:cursor-default disabled:hover:text-slate-400"
            >
              {passwordVisible ? <EyeOff size={14} /> : <Eye size={14} />}
            </button>
          </div>
        </td>
        <td className="px-3 py-2">
          <select aria-label={`Role, row ${rowLabel(row)}`} value={row.role} disabled={disabled} onChange={(event) => onChange(row.id, { role: event.target.value as BackendUserRole | "" })} className={has("role") ? badInput : okInput}>
            <option value="">Choose a role</option>
            {ROLE_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </td>
        <td className="px-3 py-2 pt-2.5">
          {ok ? (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600"><CheckCircle2 size={13} /> Ready</span>
          ) : (
            <ul className="space-y-0.5 text-[11px] text-rose-600">
              {problems.map((problem) => <li key={problem} className="flex gap-1"><XCircle size={12} className="mt-0.5 shrink-0" />{problem}</li>)}
            </ul>
          )}
        </td>
        <td className="px-3 py-2">
          <button type="button" aria-label={`Remove row ${rowLabel(row)}`} disabled={disabled} onClick={() => onRemove(row.id)} className="flex h-8 w-8 items-center justify-center rounded-md text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-40">
            <Trash2 size={14} />
          </button>
        </td>
      </tr>
    );
  },
  (before, after) =>
    before.row === after.row &&
    before.showPassword === after.showPassword &&
    before.disabled === after.disabled &&
    before.onChange === after.onChange &&
    before.onRemove === after.onRemove &&
    before.problems.join("|") === after.problems.join("|"),
);

const STATUS_STYLE: Record<BulkUserResultStatus, { label: string; className: string }> = {
  created: { label: "Created", className: "bg-emerald-50 text-emerald-700" },
  restored: { label: "Restored", className: "bg-cyan-50 text-cyan-700" },
  skipped: { label: "Skipped", className: "bg-amber-50 text-amber-700" },
  failed: { label: "Failed", className: "bg-rose-50 text-rose-700" },
};

function ResultsStep({
  response,
  sent,
  notSent,
  onFix,
  onRestart,
}: {
  response: BulkCreateUsersResponse;
  sent: DraftRow[];
  notSent: DraftRow[];
  onFix: (rows: DraftRow[]) => void;
  onRestart: () => void;
}) {
  const navigate = useNavigate();
  const { summary, results } = response;
  // Results come back in the order the rows were sent.
  const failedRows = results.flatMap((result, index) => (result.status === "failed" && sent[index] ? [sent[index]] : []));
  const toFix = [...failedRows, ...notSent];

  const tiles: { label: string; value: number; tone: string }[] = [
    { label: "Created", value: summary.created, tone: "text-emerald-600" },
    { label: "Restored", value: summary.restored, tone: "text-cyan-600" },
    { label: "Skipped (already registered)", value: summary.skipped, tone: "text-amber-600" },
    { label: "Failed", value: summary.failed, tone: "text-rose-600" },
  ];

  const downloadResults = () =>
    downloadExcel("bulk_users_results", [
      ["Sheet row", "Email", "Role", "Result", "Details"],
      ...results.map((result, index) => [sent[index] ? rowLabel(sent[index]) : "", result.email, result.role, STATUS_STYLE[result.status].label, result.message ?? ""]),
      ...notSent.map((row) => [rowLabel(row), row.email, row.role || row.roleText, "Not sent", "Had errors on the check step"]),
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
          {notSent.length} {notSent.length === 1 ? "row was" : "rows were"} not sent because of errors on the check step.
        </p>
      )}

      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="max-h-[55vh] overflow-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="sticky top-0 bg-slate-50 text-[11px] font-semibold text-slate-500">
              <tr><th className="w-14 px-3 py-2.5">Row</th><th className="px-3 py-2.5">Email</th><th className="w-40 px-3 py-2.5">Role</th><th className="w-28 px-3 py-2.5">Result</th><th className="px-3 py-2.5">Details</th></tr>
            </thead>
            <tbody>
              {results.map((result, index) => (
                <tr key={`${result.row}-${result.email}`} className="border-t border-slate-100">
                  <td className="px-3 py-2 font-mono text-[11px] text-slate-500">{sent[index] ? rowLabel(sent[index]) : result.row}</td>
                  <td className="px-3 py-2 text-slate-700">{result.email}</td>
                  <td className="px-3 py-2 text-slate-600">{ROLE_OPTIONS.find((option) => option.value === result.role)?.label ?? result.role}</td>
                  <td className="px-3 py-2"><span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${STATUS_STYLE[result.status].className}`}>{STATUS_STYLE[result.status].label}</span></td>
                  <td className="px-3 py-2 text-[11px] text-slate-500">{result.message ?? "—"}</td>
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
            <RotateCcw size={14} /> Fix {toFix.length} {toFix.length === 1 ? "row" : "rows"} that were not created
          </button>
        )}
        <button type="button" onClick={onRestart} className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50">
          <Upload size={14} /> Upload another file
        </button>
        <button type="button" onClick={() => navigate("/actions")} className="inline-flex h-9 items-center justify-center gap-1.5 rounded-md bg-cyan-500 px-3 text-xs font-semibold text-white shadow-sm transition hover:bg-cyan-600">
          <UsersRound size={14} /> View users
        </button>
      </div>
    </div>
  );
}
