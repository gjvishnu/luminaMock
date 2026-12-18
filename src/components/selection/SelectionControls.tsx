import type { RowSelection } from "./useRowSelection";

const CHECKBOX_CLASS = "block h-3.5 w-3.5 cursor-pointer accent-cyan-600 sm:h-4 sm:w-4";

export function SelectRowCheckbox<T>({ selection, row, label }: { selection: RowSelection<T>; row: T; label: string }) {
  return (
    <input
      type="checkbox"
      aria-label={`Select ${label}`}
      checked={selection.isSelected(row)}
      onChange={() => selection.toggle(row)}
      className={CHECKBOX_CLASS}
    />
  );
}

/** The header checkbox: every row on this page. Shows a dash when only some are ticked. */
export function SelectPageCheckbox<T>({ selection, noun }: { selection: RowSelection<T>; noun: string }) {
  return (
    <input
      type="checkbox"
      aria-label={`Select all ${noun} on this page`}
      title={`Select all ${noun} on this page`}
      ref={(input) => {
        if (input) input.indeterminate = selection.someVisibleSelected && !selection.allVisibleSelected;
      }}
      checked={selection.allVisibleSelected}
      onChange={selection.toggleAllVisible}
      className={CHECKBOX_CLASS}
    />
  );
}

/** Text beside an Export button: how many rows it will download. */
export function SelectionSummary<T>({ selection }: { selection: RowSelection<T> }) {
  return (
    <span className="whitespace-nowrap text-[10px] font-medium text-slate-500 sm:text-xs" aria-live="polite">
      {selection.count === 0 ? (
        "Select rows to export"
      ) : (
        <>
          {selection.count} selected
          <button type="button" onClick={selection.clear} className="ml-1.5 cursor-pointer font-semibold text-cyan-600 hover:underline">
            Clear
          </button>
        </>
      )}
    </span>
  );
}
