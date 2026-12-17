"use client";

import { useEffect, useRef, useState } from "react";
import { Calendar } from "lucide-react";
import { formatDateDDMMYYYY, parseDDMMYYYYToISO } from "@/lib/date";

interface DateInputDDMMYYYYProps {
  value: string;
  onChange: (isoDate: string) => void;
  min?: string;
  max?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
  ariaLabel?: string;
}

export default function DateInputDDMMYYYY({
  value,
  onChange,
  min,
  max,
  required,
  disabled,
  className = "",
  ariaLabel,
}: DateInputDDMMYYYYProps) {
  const hiddenPickerRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState(() =>
    value ? formatDateDDMMYYYY(value) : ""
  );

  useEffect(() => {
    setText(value ? formatDateDDMMYYYY(value) : "");
  }, [value]);

  function handleTextChange(raw: string) {
    setText(raw);
    const parsedIso = parseDDMMYYYYToISO(raw);
    if (parsedIso) {
      if (min && parsedIso < min) return;
      if (max && parsedIso > max) return;
      onChange(parsedIso);
    }
  }

  function handleBlur() {
    const parsedIso = parseDDMMYYYYToISO(text);
    if (parsedIso) {
      if (min && parsedIso < min) {
        onChange(min);
        setText(formatDateDDMMYYYY(min));
        return;
      }
      if (max && parsedIso > max) {
        onChange(max);
        setText(formatDateDDMMYYYY(max));
        return;
      }
      onChange(parsedIso);
    } else {
      setText(value ? formatDateDDMMYYYY(value) : "");
    }
  }

  function openNativePicker() {
    const el = hiddenPickerRef.current;
    if (!el || disabled) return;
    if (typeof el.showPicker === "function") {
      try {
        el.showPicker();
        return;
      } catch {
        // Fallback below
      }
    }
    el.focus();
    el.click();
  }

  return (
    <div className="relative flex items-center">
      <input
        type="text"
        inputMode="numeric"
        placeholder="DD/MM/YYYY"
        aria-label={ariaLabel}
        required={required}
        disabled={disabled}
        value={text}
        onChange={(e) => handleTextChange(e.target.value)}
        onBlur={handleBlur}
        className={`w-full pr-8 font-mono tabular-nums ${className}`}
      />
      <button
        type="button"
        tabIndex={-1}
        disabled={disabled}
        onClick={openNativePicker}
        aria-label="Open calendar picker"
        className="absolute right-2 inline-flex items-center justify-center text-stone-500 hover:text-stone-800 disabled:opacity-40 dark:text-[#A8A29E] dark:hover:text-[#F5F5F4]"
      >
        <Calendar className="h-3.5 w-3.5" />
      </button>
      <input
        ref={hiddenPickerRef}
        type="date"
        tabIndex={-1}
        aria-hidden="true"
        value={value}
        min={min}
        max={max}
        disabled={disabled}
        onChange={(e) => {
          if (e.target.value) {
            onChange(e.target.value);
          }
        }}
        className="pointer-events-none absolute inset-0 h-0 w-0 opacity-0"
      />
    </div>
  );
}
