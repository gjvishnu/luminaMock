// Pieces shared by the Bulk Update tabs (Users, Drives).
import { useRef, useState, type ReactNode } from "react";
import { CheckCircle2, FileSpreadsheet, LoaderCircle, TriangleAlert, Upload } from "lucide-react";
import { SheetError } from "./sheetUtils";

export type BulkStep = "upload" | "review" | "results";

export function Steps({ current }: { current: BulkStep }) {
  const steps: { name: BulkStep; label: string }[] = [
    { name: "upload", label: "Upload sheet" },
    { name: "review", label: "Check & edit" },
    { name: "results", label: "Results" },
  ];
  const currentIndex = steps.findIndex((s) => s.name === current);
  return (
    <ol className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
      {steps.map((s, index) => (
        <li key={s.name} className="flex items-center gap-2">
          <span
            className={`flex h-6 w-6 items-center justify-center rounded-full text-[10px] ${index < currentIndex ? "bg-emerald-500 text-white" : index === currentIndex ? "bg-cyan-500 text-white" : "bg-slate-200 text-slate-500"}`}
          >
            {index < currentIndex ? <CheckCircle2 size={14} /> : index + 1}
          </span>
          <span className={index === currentIndex ? "text-slate-900" : "text-slate-500"}>{s.label}</span>
          {index < steps.length - 1 && <span className="mx-1 h-px w-6 bg-slate-300" aria-hidden />}
        </li>
      ))}
    </ol>
  );
}

/**
 * Drop zone and file picker for an .xlsx sheet, next to an `aside` explaining the layout.
 * `read` turns the file into rows, or throws SheetError with a message to show.
 */
export function UploadPanel<Row>({
  limitLabel,
  read,
  onRead,
  aside,
}: {
  /** e.g. "up to 500 users". */
  limitLabel: string;
  read: (file: File) => Promise<Row[]>;
  onRead: (fileName: string, rows: Row[]) => void;
  aside: ReactNode;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    if (!/\.xlsx$/i.test(file.name)) {
      setError("Upload an Excel file saved as .xlsx. Older .xls and .csv files are not supported: open them in Excel and save as .xlsx.");
      return;
    }
    setReading(true);
    try {
      onRead(file.name, await read(file));
    } catch (err) {
      setError(err instanceof SheetError ? err.message : "This file could not be read. Upload an Excel file (.xlsx).");
    } finally {
      setReading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
      <div
        onDragOver={(event) => { event.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(event) => { event.preventDefault(); setDragging(false); void handleFile(event.dataTransfer.files[0]); }}
        className={`flex min-h-[260px] flex-col items-center justify-center rounded-xl border-2 border-dashed bg-white p-6 text-center transition ${dragging ? "border-cyan-400 bg-cyan-50" : "border-slate-300"}`}
      >
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-cyan-50 text-cyan-600">
          {reading ? <LoaderCircle size={26} className="animate-spin" /> : <FileSpreadsheet size={26} />}
        </span>
        <p className="mt-3 text-sm font-bold text-slate-800">{reading ? "Reading the sheet…" : "Drop your Excel sheet here"}</p>
        <p className="mt-1 text-xs text-slate-500">.xlsx, {limitLabel}</p>
        <button
          type="button"
          disabled={reading}
          onClick={() => inputRef.current?.click()}
          className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-md bg-cyan-500 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-cyan-600 disabled:opacity-60"
        >
          <Upload size={14} /> Choose file
        </button>
        <input
          ref={inputRef}
          type="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          className="hidden"
          onChange={(event) => void handleFile(event.target.files?.[0])}
        />
        {error && (
          <p className="mt-4 flex max-w-md items-start gap-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-left text-xs text-rose-700" role="alert">
            <TriangleAlert size={14} className="mt-0.5 shrink-0" /> {error}
          </p>
        )}
      </div>
      <aside className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">{aside}</aside>
    </div>
  );
}
