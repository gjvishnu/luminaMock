// Shared "Export" for the whole app: rows of values become a real Excel (.xlsx) file.

export type ExcelValue = string | number | boolean | Date | null | undefined;
export type ExcelRow = ExcelValue[];

const MIN_COLUMN_WIDTH = 8;
const MAX_COLUMN_WIDTH = 60;

/** A number Excel can sum and sort when the value is numeric ("8.5" -> 8.5); otherwise the value, with "—" as blank. */
export function excelNumber(value: unknown): ExcelValue {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string") {
    const text = value.trim();
    if (text === "" || text === "—") return null;
    return Number.isFinite(Number(text)) ? Number(text) : text;
  }
  return value === null || value === undefined ? null : String(value);
}

/** Turns any text into a safe file name, without the extension. */
export function toFileName(text: string) {
  return text.trim().replace(/[^\w-]+/g, "_").replace(/^_+|_+$/g, "") || "export";
}

/**
 * Downloads `rows` as `<fileName>.xlsx`.
 * - `boldRows`: indexes of title / header rows to show in bold (default: the first row).
 * - `freezeRows`: rows that stay visible while scrolling (default: 1, the header).
 */
export async function downloadExcel(
  fileName: string,
  rows: ExcelRow[],
  { sheetName = "Sheet1", boldRows = [0], freezeRows = 1 }: { sheetName?: string; boldRows?: number[]; freezeRows?: number } = {},
) {
  // Loaded only when someone exports, so it is not part of every page load.
  const { default: writeXlsxFile } = await import("write-excel-file/browser");
  const bold = new Set(boldRows);

  const sheetData = rows.map((row, rowIndex) =>
    row.map((value) => {
      if (value === null || value === undefined || value === "") return null;
      return bold.has(rowIndex) ? { value, fontWeight: "bold" as const } : { value };
    }),
  );

  // Each column as wide as its longest value, within limits.
  const columnCount = Math.max(0, ...rows.map((row) => row.length));
  const columns = Array.from({ length: columnCount }, (_, columnIndex) => {
    const longest = Math.max(0, ...rows.map((row) => String(row[columnIndex] ?? "").length));
    return { width: Math.min(MAX_COLUMN_WIDTH, Math.max(MIN_COLUMN_WIDTH, longest + 2)) };
  });

  await writeXlsxFile(sheetData, {
    // Excel limits sheet names to 31 characters and some symbols.
    sheet: sheetName.replace(/[\\/?*[\]:]/g, " ").slice(0, 31),
    columns,
    stickyRowsCount: freezeRows,
  }).toFile(`${toFileName(fileName)}.xlsx`);
}
