"use client";

import { useMemo } from "react";
import { isoToJalali, jalaliToISO, jalaaliMonthLength, JALALI_MONTHS, faNum, todayISO } from "@/lib/jalaali";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface JalaliDatePickerProps {
  value: string;
  onChange: (iso: string) => void;
  id?: string;
}

/** انتخابگر تاریخ شمسی سه‌تکه (سال / ماه / روز) — بدون وابستگی خارجی */
export function JalaliDatePicker({ value, onChange, id }: JalaliDatePickerProps) {
  const current = useMemo(() => {
    try {
      return isoToJalali(value);
    } catch {
      return isoToJalali(todayISO());
    }
  }, [value]);

  const today = isoToJalali(todayISO());
  const years = useMemo(() => {
    const list: number[] = [];
    for (let y = today.jy + 1; y >= today.jy - 6; y--) list.push(y);
    return list;
  }, [today.jy]);

  const daysInMonth = jalaaliMonthLength(current.jy, current.jm);
  const days = useMemo(
    () => Array.from({ length: daysInMonth }, (_, i) => i + 1),
    [daysInMonth]
  );

  return (
    <div className="grid grid-cols-3 gap-2" dir="rtl">
      {/* روز */}
      <Select
        value={String(current.jd)}
        onValueChange={(v) => {
          const day = Math.min(Number(v), jalaaliMonthLength(current.jy, current.jm));
          onChange(jalaliToISO(current.jy, current.jm, day));
        }}
      >
        <SelectTrigger id={id ? `${id}-day` : undefined} aria-label="روز" className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="max-h-56">
          {days.map((d) => (
            <SelectItem key={d} value={String(d)}>
              {faNum(d)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {/* ماه */}
      <Select
        value={String(current.jm)}
        onValueChange={(v) => {
          const m = Number(v);
          const day = Math.min(current.jd, jalaaliMonthLength(current.jy, m));
          onChange(jalaliToISO(current.jy, m, day));
        }}
      >
        <SelectTrigger id={id ? `${id}-month` : undefined} aria-label="ماه" className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="max-h-56">
          {JALALI_MONTHS.map((name, i) => (
            <SelectItem key={i + 1} value={String(i + 1)}>
              {name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {/* سال */}
      <Select
        value={String(current.jy)}
        onValueChange={(v) => {
          const day = Math.min(current.jd, jalaaliMonthLength(Number(v), current.jm));
          onChange(jalaliToISO(Number(v), current.jm, day));
        }}
      >
        <SelectTrigger id={id ? `${id}-year` : undefined} aria-label="سال" className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent className="max-h-56">
          {years.map((y) => (
            <SelectItem key={y} value={String(y)}>
              {faNum(y)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
