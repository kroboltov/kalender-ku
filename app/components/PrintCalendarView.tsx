"use client";

import React from "react";
import { HolidayItem, TaskItem } from "../types";

interface PrintCalendarViewProps {
  monthLabel: string;
  daysInMonth: { dateStr: string; dayNumber: number; isSunday?: boolean }[];
  startWeekday: number;
  holidays: HolidayItem[];
  tasks: TaskItem[];
  includeTasks: boolean;
}

export default function PrintCalendarView({
  monthLabel,
  daysInMonth,
  startWeekday,
  holidays,
  tasks,
  includeTasks,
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

  // Kelompokkan task bulan ini berdasarkan tanggal
  const tasksByDate = new Map<string, TaskItem[]>();
  tasks.forEach((t) => {
    const list = tasksByDate.get(t.tanggal) || [];
    list.push(t);
    tasksByDate.set(t.tanggal, list);
  });

  // Urutkan tanggal yang memiliki task
  const sortedTaskDates = Array.from(tasksByDate.keys()).sort();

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
          const dayTasks = tasksByDate.get(d.dateStr) || [];
          const isNationalHoliday = Boolean(hol?.isNational);
          const isJointLeave = Boolean(hol?.isJointLeave);
          const isRedDate = d.isSunday || (isNationalHoliday && !isJointLeave);

          return (
            <div
              key={d.dateStr}
              className="relative h-20 p-1.5 border-r border-b border-slate-400 bg-white flex flex-col justify-between"
            >
              <div className="flex items-center justify-between">
                <span
                  className={`text-xs font-bold ${
                    isRedDate ? "text-rose-600" : "text-slate-900"
                  }`}
                >
                  {d.dayNumber}
                </span>

                {/* Penanda jumlah task kecil di kotak tanggal jika opsi task aktif */}
                {includeTasks && dayTasks.length > 0 && (
                  <span className="text-[8px] font-semibold px-1 rounded bg-slate-100 text-slate-700 border border-slate-300">
                    {dayTasks.length} task
                  </span>
                )}
              </div>

              {hol && (
                <p
                  className={`text-[9px] leading-tight line-clamp-2 font-medium pr-3 ${
                    isNationalHoliday && !isJointLeave ? "text-rose-700" : "text-slate-900"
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

      {/* Daftar Agenda / Task Bulan Ini (Opsional sesuai pilihan user) */}
      {includeTasks && (
        <div className="mt-5 pt-3 border-t-2 border-slate-800">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-800 mb-2.5">
            Daftar Agenda & Task ({monthLabel})
          </h2>

          {sortedTaskDates.length === 0 ? (
            <p className="text-xs text-slate-500 italic">
              Tidak ada task tercatat pada bulan {monthLabel}.
            </p>
          ) : (
            <div className="space-y-2.5 text-xs">
              {sortedTaskDates.map((dateStr) => {
                const items = tasksByDate.get(dateStr) || [];
                return (
                  <div
                    key={dateStr}
                    className="print-grid border border-slate-300 rounded-lg p-2 bg-slate-50/40"
                  >
                    <p className="font-bold text-slate-800 mb-1 border-b border-slate-200 pb-0.5">
                      📅 {dateStr} ({items.length} task)
                    </p>
                    <ul className="space-y-1">
                      {items.map((t) => (
                        <li key={t.id} className="flex items-start justify-between gap-2">
                          <div className="flex items-start gap-1.5">
                            <span className="font-mono font-bold text-slate-700">
                              {t.selesai ? "[✓]" : "[ ]"}
                            </span>
                            <span
                              className={
                                t.selesai ? "line-through text-slate-400" : "text-slate-900"
                              }
                            >
                              {t.jam ? <strong>{t.jam} — </strong> : null}
                              {t.judul}
                            </span>
                          </div>
                          {t.kategori && (
                            <span className="text-[10px] text-slate-500 shrink-0">
                              ({t.kategori})
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}