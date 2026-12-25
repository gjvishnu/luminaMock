import * as Popover from "@radix-ui/react-popover";
import { ChevronDown, Clock3, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { pickerContentClass, pickerTriggerClass } from "./datePicker";
import { formatTimeValue, HOURS, pad, parseTimeValue, toTimeValue, type Period, type TimeParts } from "./dateTimeValues";

// shadcn-style time picker (shadcn has no time picker of its own): hour, minute and
// AM/PM columns in a Radix popover. It looks the same in every browser, unlike
// <input type="time">. Values are 24-hour "HH:mm" strings, the same as a native time input.

export type TimePickerProps = {
  value?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  invalid?: boolean;
  clearable?: boolean;
  /** Minutes between the minute options (a saved value off this step still shows). */
  minuteStep?: number;
  id?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
};

function TimeColumn<T extends string | number>({
  label,
  options,
  selected,
  render,
  onPick,
  open,
}: {
  label: string;
  options: T[];
  selected: T | null;
  render: (option: T) => string;
  onPick: (option: T) => void;
  open: boolean;
}) {
  const listRef = useRef<HTMLDivElement>(null);

  // Bring the selected option into view each time the popover opens.
  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => {
      listRef.current?.querySelector<HTMLElement>("[aria-selected='true']")?.scrollIntoView({ block: "center" });
    });
    return () => cancelAnimationFrame(frame);
  }, [open, selected]);

  return (
    <div className="flex flex-col">
      <p className="pb-1 text-center text-[10px] font-semibold uppercase text-slate-400">{label}</p>
      <div ref={listRef} role="listbox" aria-label={label} className="flex max-h-48 flex-col gap-0.5 overflow-y-auto px-1 [scrollbar-width:thin]">
        {options.map((option) => {
          const isSelected = option === selected;
          return (
            <button
              key={option}
              type="button"
              role="option"
              aria-selected={isSelected}
              onClick={() => onPick(option)}
              className={`h-8 w-12 shrink-0 rounded-lg text-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300 ${
                isSelected ? "bg-cyan-500 font-semibold text-white hover:bg-cyan-600" : "text-slate-700 hover:bg-cyan-50 hover:text-cyan-700"
              }`}
            >
              {render(option)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function TimePicker({
  value,
  onChange,
  placeholder = "Select time",
  disabled = false,
  invalid = false,
  clearable = false,
  minuteStep = 5,
  ...aria
}: TimePickerProps) {
  const [open, setOpen] = useState(false);
  const parts = parseTimeValue(value);

  const minutes = Array.from({ length: Math.ceil(60 / minuteStep) }, (_, index) => index * minuteStep);
  if (parts && !minutes.includes(parts.minute)) {
    minutes.push(parts.minute);
    minutes.sort((a, b) => a - b);
  }

  // Picking any column sets a full time; the other columns default to :00 and AM.
  const update = (patch: Partial<TimeParts>) => {
    const next: TimeParts = { hour: parts?.hour ?? 9, minute: parts?.minute ?? 0, period: parts?.period ?? "AM", ...patch };
    onChange?.(toTimeValue(next));
  };

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <div className="relative">
        <Popover.Trigger
          type="button"
          disabled={disabled}
          aria-invalid={invalid || undefined}
          className={`${pickerTriggerClass} ${invalid ? "border-red-300" : "border-slate-200"} ${open ? "border-cyan-500 ring-2 ring-cyan-100" : ""}`}
          {...aria}
        >
          <Clock3 size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <span className={`truncate ${parts ? "text-slate-700" : "text-slate-400"}`}>{parts ? formatTimeValue(value) : placeholder}</span>
          {!(clearable && parts) && (
            <ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
          )}
        </Popover.Trigger>
        {clearable && parts && !disabled && (
          <button
            type="button"
            aria-label="Clear time"
            onClick={() => onChange?.("")}
            className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <X size={13} />
          </button>
        )}
      </div>

      <Popover.Portal>
        <Popover.Content align="start" sideOffset={6} collisionPadding={8} className={pickerContentClass}>
          <div className="flex gap-1 p-3">
            <TimeColumn label="Hour" options={HOURS} selected={parts?.hour ?? null} render={pad} onPick={(hour) => update({ hour })} open={open} />
            <TimeColumn label="Min" options={minutes} selected={parts?.minute ?? null} render={pad} onPick={(minute) => update({ minute })} open={open} />
            <TimeColumn<Period> label="AM/PM" options={["AM", "PM"]} selected={parts?.period ?? null} render={(period) => period} onPick={(period) => update({ period })} open={open} />
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-slate-100 px-3 py-2">
            {clearable && parts ? (
              <button type="button" onClick={() => onChange?.("")} className="rounded-md px-2 py-1 text-xs font-semibold text-slate-500 transition hover:bg-slate-100">
                Clear
              </button>
            ) : <span />}
            <button type="button" onClick={() => setOpen(false)} className="rounded-md bg-cyan-500 px-3 py-1 text-xs font-semibold text-white transition hover:bg-cyan-600">
              Done
            </button>
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
