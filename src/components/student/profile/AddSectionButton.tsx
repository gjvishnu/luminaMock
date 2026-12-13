import { Plus } from "lucide-react";

/** The small "+ Add …" button in the header of a profile section. */
export function AddSectionButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex shrink-0 items-center gap-1 rounded-md border border-cyan-300 px-2 py-1 text-[11px] font-semibold text-cyan-600 hover:bg-cyan-50"
    >
      <Plus size={12} /> {label}
    </button>
  );
}
