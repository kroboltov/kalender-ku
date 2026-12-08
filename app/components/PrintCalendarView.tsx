"use client";

import React from "react";
import { HolidayItem } from "../types";

interface PrintCalendarViewProps {
  monthLabel: string;
  daysInMonth: { dateStr: string; dayNumber: number; isSunday?: boolean }[];
  startWeekday: number;
  holidays: HolidayItem[];
}

export default function PrintCalendarView({
  monthLabel,
  daysInMonth,
  startWeekday,
  holidays,
}: PrintCalendarViewProps) {
  const hariNames = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

  const holidayMap = new Map<string, HolidayItem>();
  holidays.forEach((h) => {
    const existing = holidayMap.get(h.date);
    if (!existing) {
      holidayMap.set(h.date, h);
    } else {
      holidayMap.set(h.date, {
        ...existing,
        name: existing.name.includes(h.name) ? existing.name : `${existing.name} / ${h.name}`,
        isNational: existing.isNational || h.isNational,
        isJointLeave: existing.isJointLeave || h.isJointLeave,
      });
    }
  });

  const blanks = Array.from({ length: startWeekday });

  return (
    <div className="hidden print:block print-container p-4 text-slate-900">
      {/* Header Dokumen Cetak */}
      <div className="flex items-end justify-between border-b-2 border-slate-800 pb-2 mb-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight">KalenderKu ID</h1>
          <p className="text-xs text-slate-600">
            Jadwal Kalender, Hari Libur Nasional & Cuti Bersama
          </p>
        </div>
        <div className="text-right">
          <p className="text-base font-bold">{monthLabel}</p>
        </div>
      </div>

      {/* Grid Tanggal */}
      <div className="print-grid grid grid-cols-7 border-t border-l border-slate-400 text-xs">
        {hariNames.map((hari, idx) => (
          <div
            key={hari}
            className={`p-1.5 font-bold text-center border-r border-b border-slate-400 bg-slate-100 ${
              idx === 0 ? "text-rose-600" : "text-slate-800"
            }`}
          >
            {hari}
          </div>
        ))}

        {blanks.map((_, i) => (
          <div
            key={`blank-${i}`}
            className="h-20 border-r border-b border-slate-300 bg-slate-50/60"
          />
        ))}

        {daysInMonth.map((d) => {
          const hol = holidayMap.get(d.dateStr);
          const isNationalHoliday = Boolean(hol?.isNational);
          const isJointLeave = Boolean(hol?.isJointLeave);
          const isRedDate = d.isSunday || isNationalHoliday;

          return (
            <div
              key={d.dateStr}
              className="relative h-20 p-1.5 border-r border-b border-slate-400 bg-white flex flex-col justify-between"
            >
              <span
                className={`text-xs font-bold ${
                  isRedDate ? "text-rose-600" : "text-slate-800"
                }`}
              >
                {d.dayNumber}
              </span>

              {hol && (
                <p
                    className={`text-[9px] leading-tight line-clamp-2 font-medium pr-3 ${
                    isNationalHoliday ? "text-rose-700" : "text-slate-900"
                    }`}
                >
                    {hol.name}
                </p>
                )}

              {/* Titik merah kecil di pojok kanan bawah untuk Cuti Bersama */}
              {isJointLeave && (
                <span
                  className="absolute bottom-1.5 right-1.5 w-2.5 h-2.5 rounded-full"
                  style={{
                    backgroundColor: "#e11d48",
                    printColorAdjust: "exact",
                    WebkitPrintColorAdjust: "exact",
                  }}
                  title="Cuti Bersama"
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}