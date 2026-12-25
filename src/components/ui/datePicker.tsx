import * as Popover from "@radix-ui/react-popover";
import { format } from "date-fns";
import { parseDateValue, toDateValue } from "./dateTimeValues";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useState } from "react";
import { DayPicker, type ChevronProps, type Matcher } from "react-day-picker";

// shadcn-style date picker: react-day-picker in a Radix popover, styled with Tailwind.
// It looks the same in every browser, unlike <input type="date">.
// Values are "YYYY-MM-DD" strings, the same as a native date input, read as local dates
// so a date never shifts by a day because of the time zone.

function Chevron({ orientation, className }: ChevronProps) {
  const Icon = orientation === "left" ? ChevronLeft : orientation === "right" ? ChevronRight : ChevronDown;
  return <Icon className={className} />;
}

export const pickerTriggerClass =
  "relative flex h-10 w-full items-center rounded-lg border bg-white pl-9 pr-8 text-left text-xs outline-none transition focus-visible:border-cyan-500 focus-visible:ring-2 focus-visible:ring-cyan-100 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500";

export const pickerContentClass =
  "z-[1000] rounded-xl border border-slate-200 bg-white shadow-lg outline-none";

export type DatePickerProps = {
  value?: string;
  onChange?: (value: string) => void;
  /** Earliest selectable date, "YYYY-MM-DD". */
  min?: string;
  /** Latest selectable date, "YYYY-MM-DD". */
  max?: string;
  placeholder?: string;
  disabled?: boolean;
  invalid?: boolean;
  /** Shows a clear (×) button when a date is set. */
  clearable?: boolean;
  /** Shows a "Today" shortcut (only when today can be picked). */
  showToday?: boolean;
  /** Year range of the year dropdown when min / max are not set. */
  fromYear?: number;
  toYear?: number;
  id?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
};

export function DatePicker({
  value,
  onChange,
  min,
  max,
  placeholder = "Select date",
  disabled = false,
  invalid = false,
  clearable = false,
  showToday = true,
  fromYear,
  toYear,
  ...aria
}: DatePickerProps) {
  const [open, setOpen] = useState(false);
  const selected = parseDateValue(value);
  const minDate = parseDateValue(min);
  const maxDate = parseDateValue(max);
  const today = new Date();
  const currentYear = today.getFullYear();

  const startMonth = minDate ?? new Date(fromYear ?? currentYear - 60, 0);
  const endMonth = maxDate ?? new Date(toYear ?? currentYear + 10, 11);
  const disabledDays: Matcher[] = [];
  if (minDate) disabledDays.push({ before: minDate });
  if (maxDate) disabledDays.push({ after: maxDate });

  const todayValue = toDateValue(today);
  const todayAllowed = (!min || todayValue >= min) && (!max || todayValue <= max);
  // Open on the selected month, else today's month kept inside the allowed range.
  const defaultMonth = selected ?? (today < startMonth ? startMonth : today > endMonth ? endMonth : today);

  const pick = (date: Date | undefined) => {
    onChange?.(date ? toDateValue(date) : "");
    setOpen(false);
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
          <CalendarDays size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <span className={`truncate ${selected ? "text-slate-700" : "text-slate-400"}`}>
            {selected ? format(selected, "dd MMM yyyy") : placeholder}
          </span>
          {!(clearable && selected) && (
            <ChevronDown size={14} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" />
          )}
        </Popover.Trigger>
        {clearable && selected && !disabled && (
          <button
            type="button"
            aria-label="Clear date"
            onClick={() => onChange?.("")}
            className="absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          >
            <X size={13} />
          </button>
        )}
      </div>

      <Popover.Portal>
        <Popover.Content align="start" sideOffset={6} collisionPadding={8} className={pickerContentClass}>
          <DayPicker
            mode="single"
            selected={selected}
            onSelect={pick}
            defaultMonth={defaultMonth}
            startMonth={startMonth}
            endMonth={endMonth}
            disabled={disabledDays}
            captionLayout="dropdown"
            showOutsideDays
            autoFocus
            components={{ Chevron }}
            classNames={{
              root: "relative p-3 text-xs text-slate-700",
              months: "relative flex flex-col",
              month: "space-y-2",
              month_caption: "flex h-8 items-center justify-center px-9",
              dropdowns: "flex items-center gap-1.5",
              dropdown_root:
                "relative rounded-md border border-slate-200 transition hover:border-slate-300 has-focus:border-cyan-500 has-focus:ring-2 has-focus:ring-cyan-100",
              dropdown: "absolute inset-0 cursor-pointer opacity-0",
              caption_label: "flex h-7 items-center gap-1 pl-2 pr-1 text-xs font-semibold text-slate-800 [&>svg]:h-3.5 [&>svg]:w-3.5 [&>svg]:text-slate-400",
              nav: "pointer-events-none absolute inset-x-0 top-0 z-10 flex items-center justify-between",
              button_previous:
                "pointer-events-auto flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 aria-disabled:pointer-events-none aria-disabled:opacity-30",
              button_next:
                "pointer-events-auto flex h-8 w-8 items-center justify-center rounded-md text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 aria-disabled:pointer-events-none aria-disabled:opacity-30",
              chevron: "h-4 w-4",
              month_grid: "w-full border-collapse",
              weekdays: "flex",
              weekday: "w-9 pb-1 text-center text-[10px] font-semibold uppercase text-slate-400",
              week: "mt-0.5 flex w-full",
              day: "h-9 w-9 p-0 text-center",
              day_button:
                "flex h-9 w-9 items-center justify-center rounded-lg text-xs transition hover:bg-cyan-50 hover:text-cyan-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300",
              today: "[&>button]:font-bold [&>button]:text-cyan-600",
              selected:
                "[&>button]:bg-cyan-500 [&>button]:font-semibold [&>button]:text-white! [&>button]:hover:bg-cyan-600",
              outside: "[&>button]:text-slate-300",
              disabled: "[&>button]:pointer-events-none [&>button]:text-slate-300 [&>button]:opacity-60",
              hidden: "invisible",
            }}
          />
          {((showToday && todayAllowed) || (clearable && selected)) && (
            <div className="flex items-center justify-between gap-2 border-t border-slate-100 px-3 py-2">
              {showToday && todayAllowed ? (
                <button type="button" onClick={() => pick(today)} className="rounded-md px-2 py-1 text-xs font-semibold text-cyan-600 transition hover:bg-cyan-50">
                  Today
                </button>
              ) : <span />}
              {clearable && selected && (
                <button type="button" onClick={() => pick(undefined)} className="rounded-md px-2 py-1 text-xs font-semibold text-slate-500 transition hover:bg-slate-100">
                  Clear
                </button>
              )}
            </div>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
