import { useState } from "react";

export type RowSelection<T> = {
  count: number;
  /** The ticked rows, from every page. */
  selectedRows: T[];
  isSelected: (row: T) => boolean;
  toggle: (row: T) => void;
  allVisibleSelected: boolean;
  someVisibleSelected: boolean;
  /** Ticks every row on this page, or unticks them when all are ticked. */
  toggleAllVisible: () => void;
  /** Unticks the rows that match, for example after they are deleted. */
  remove: (matches: (row: T) => boolean) => void;
  clear: () => void;
};

/**
 * Ticked table rows, kept while moving between pages.
 * `scope`: ticks belong to one scope (a tab, say), so a different value starts with none ticked.
 */
export function useRowSelection<T>(visibleRows: T[], getId: (row: T) => string, scope = ""): RowSelection<T> {
  const [state, setState] = useState<{ scope: string; rows: Map<string, T> }>({ scope, rows: new Map() });
  const selected = state.scope === scope ? state.rows : new Map<string, T>();

  const update = (change: (rows: Map<string, T>) => void) =>
    setState((current) => {
      const rows = new Map(current.scope === scope ? current.rows : []);
      change(rows);
      return { scope, rows };
    });

  const selectable = visibleRows.filter((row) => getId(row));
  const allVisibleSelected = selectable.length > 0 && selectable.every((row) => selected.has(getId(row)));
  // A row on screen may have been reloaded since it was ticked, so use its latest values.
  const latest = new Map(selectable.map((row) => [getId(row), row]));

  return {
    count: selected.size,
    selectedRows: [...selected].map(([id, row]) => latest.get(id) ?? row),
    isSelected: (row) => selected.has(getId(row)),
    toggle: (row) =>
      update((rows) => {
        const id = getId(row);
        if (!id) return;
        if (!rows.delete(id)) rows.set(id, row);
      }),
    allVisibleSelected,
    someVisibleSelected: selectable.some((row) => selected.has(getId(row))),
    toggleAllVisible: () =>
      update((rows) => {
        selectable.forEach((row) => {
          if (allVisibleSelected) rows.delete(getId(row));
          else rows.set(getId(row), row);
        });
      }),
    remove: (matches) =>
      update((rows) => {
        rows.forEach((row, id) => {
          if (matches(row)) rows.delete(id);
        });
      }),
    clear: () => update((rows) => rows.clear()),
  };
}
