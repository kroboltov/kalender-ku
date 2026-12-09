"use client";

import React from "react";
import { TaskItem, HolidayItem } from "../types";

interface CalendarGridProps {
  currentMonth: number; // 0 - 11
  currentYear: number;
  selectedDate: string; // YYYY-MM-DD
  todayStr: string;     // YYYY-MM-DD
  tasks: TaskItem[];
  holidays: HolidayItem[];
  onSelectDate: (dateStr: string) => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onToday: () => void;
  onChangeMonthYear?: (month: number, year: number) => void;
  includePrintTasks: boolean;
  onToggleIncludePrintTasks: (checked: boolean) => void;
}

const NAMA_BULAN = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember",
];

const NAMA_HARI = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

const TAHUN_OPTIONS = [2024, 2025, 2026, 2027, 2028, 2029, 2030];

export default function CalendarGrid({
  currentMonth,
  currentYear,
  selectedDate,
  todayStr,
  tasks,
  holidays,
  onSelectDate,
  onPrevMonth,
  onNextMonth,
  onToday,
  onChangeMonthYear,
  includePrintTasks,
  onToggleIncludePrintTasks,
}: CalendarGridProps) {
  const firstDayOfMonth = new Date(currentYear, currentMonth, 1).getDay();
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();

  const cells: (number | null)[] = [];
  for (let i = 0; i < firstDayOfMonth; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const formatDateStr = (day: number) => {
    const mm = String(currentMonth + 1).padStart(2, "0");
    const dd = String(day).padStart(2, "0");
    return `${currentYear}-${mm}-${dd}`;
  };

  const monthPrefix = `${currentYear}-${String(currentMonth + 1).padStart(2, "0")}`;
  const monthlyHolidays = holidays.filter((h) => h.date.startsWith(monthPrefix));

  const handleMonthSelect = (newMonth: number) => {
    if (onChangeMonthYear) {
      onChangeMonthYear(newMonth, currentYear);
      return;
    }
    const diff = newMonth - currentMonth;
    if (diff > 0) {
      for (let i = 0; i < diff; i++) onNextMonth();
    } else if (diff < 0) {
      for (let i = 0; i < Math.abs(diff); i++) onPrevMonth();
    }
  };

  const handleYearSelect = (newYear: number) => {
    if (onChangeMonthYear) {
      onChangeMonthYear(currentMonth, newYear);
      return;
    }
    const monthDiff = (newYear - currentYear) * 12;
    if (monthDiff > 0) {
      for (let i = 0; i < monthDiff; i++) onNextMonth();
    } else if (monthDiff < 0) {
      for (let i = 0; i < Math.abs(monthDiff); i++) onPrevMonth();
    }
  };

  return (
    <div className="bg-white p-5 sm:p-6 rounded-3xl shadow-sm border border-slate-200/80 space-y-4">
      {/* HEADER NAVIGASI BULAN */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={currentMonth}
              onChange={(e) => handleMonthSelect(Number(e.target.value))}
              aria-label="Pilih Bulan"
              className="text-xl sm:text-2xl font-extrabold text-slate-800 bg-transparent hover:bg-slate-50 rounded-xl px-2 py-1 border border-transparent hover:border-slate-200 focus:outline-none focus:border-rose-500 cursor-pointer"
            >
              {NAMA_BULAN.map((nama, idx) => (
                <option key={nama} value={idx} className="text-sm font-bold">
                  {nama}
                </option>
              ))}
            </select>

            <select
              value={currentYear}
              onChange={(e) => handleYearSelect(Number(e.target.value))}
              aria-label="Pilih Tahun"
              className="text-xl sm:text-2xl font-extrabold text-slate-800 bg-transparent hover:bg-slate-50 rounded-xl px-2 py-1 border border-transparent hover:border-slate-200 focus:outline-none focus:border-rose-500 cursor-pointer"
            >
              {TAHUN_OPTIONS.map((thn) => (
                <option key={thn} value={thn} className="text-sm font-bold">
                  {thn}
                </option>
              ))}
            </select>
          </div>
          <p className="text-xs text-slate-400 px-2">Klik tanggal untuk melihat atau menambah task</p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onPrevMonth}
            className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm transition-colors cursor-pointer"
            title="Bulan Sebelumnya"
          >
            ◀
          </button>
          <button
            type="button"
            onClick={onToday}
            className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 font-bold text-xs transition-colors cursor-pointer"
          >
            Hari Ini
          </button>
          <button
            type="button"
            onClick={onNextMonth}
            className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-sm transition-colors cursor-pointer"
            title="Bulan Berikutnya"
          >
            ▶
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition-colors cursor-pointer"
            title="Cetak kalender bulan ini beserta daftar hari libur"
          >
            <span>🖨️</span>
            <span>Print</span>
          </button>
          <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includePrintTasks}
              onChange={(e) => onToggleIncludePrintTasks(e.target.checked)}
              className="accent-rose-600 rounded cursor-pointer"
            />
            <span>+ Task</span>
          </label>
        </div>
      </div>

      {/* HEADER NAMA HARI */}
      <div className="grid grid-cols-7 gap-1 text-center pt-1">
        {NAMA_HARI.map((hari, idx) => (
          <div
            key={hari}
            className={`text-xs font-extrabold py-1.5 ${
              idx === 0 ? "text-rose-500" : idx === 5 ? "text-emerald-600" : "text-slate-500"
            }`}
          >
            {hari}
          </div>
        ))}
      </div>

      {/* GRID TANGGAL */}
      <div className="grid grid-cols-7 gap-1.5">
        {cells.map((day, idx) => {
          if (day === null) {
            return <div key={`empty-${idx}`} className="h-14 sm:h-16 rounded-2xl bg-slate-50/40" />;
          }

          const dateStr = formatDateStr(day);
          const dayOfWeek = new Date(currentYear, currentMonth, day).getDay();
          const holiday = holidays.find((h) => h.date === dateStr);
          const isSunday = dayOfWeek === 0;
          const isJointLeave = Boolean(holiday?.isJointLeave);
          const isRedDate = isSunday || Boolean(holiday?.isNational);

          const dayTasks = tasks.filter((t) => t.tanggal === dateStr);
          const pendingCount = dayTasks.filter((t) => !t.selesai).length;
          const doneCount = dayTasks.filter((t) => t.selesai).length;

          const isSelected = selectedDate === dateStr;
          const isToday = todayStr === dateStr;

          return (
            <button
              key={dateStr}
              type="button"
              onClick={() => onSelectDate(dateStr)}
              title={
                holiday
                  ? `${holiday.name}${isJointLeave ? " (Cuti Bersama)" : ""}`
                  : undefined
              }
              className={`h-14 sm:h-16 p-1.5 rounded-2xl border text-left flex flex-col justify-between transition-all cursor-pointer relative ${
                isSelected
                  ? "bg-rose-600 text-white border-rose-600 shadow-md scale-[1.03]"
                  : isToday
                  ? "bg-amber-50 border-amber-400 text-slate-900"
                  : isRedDate
                  ? "bg-rose-50/70 border-rose-200 hover:border-rose-400"
                  : "bg-white border-slate-100 hover:border-slate-300 hover:bg-slate-50"
              }`}
            >
              <div className="flex items-center justify-between w-full">
                <span
                  className={`text-xs sm:text-sm font-extrabold leading-none ${
                    isSelected
                      ? "text-white"
                      : isRedDate
                      ? "text-rose-600"
                      : "text-slate-700"
                  }`}
                >
                  {day}
                </span>

                {isToday && !isSelected && (
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500" title="Hari ini" />
                )}
              </div>

              {/* Indikator Task di Tanggal Ini */}
              {dayTasks.length > 0 && (
                <div className="flex items-center gap-1 mt-auto">
                  {pendingCount > 0 && (
                    <span
                      className={`text-[9px] font-bold px-1.5 py-0.2 rounded-full ${
                        isSelected ? "bg-white text-rose-600" : "bg-sky-100 text-sky-700"
                      }`}
                    >
                      {pendingCount}
                    </span>
                  )}
                  {doneCount > 0 && (
                    <span
                      className={`text-[9px] font-bold px-1.5 py-0.2 rounded-full ${
                        isSelected ? "bg-rose-800 text-rose-100" : "bg-emerald-100 text-emerald-700"
                      }`}
                    >
                      ✓{doneCount}
                    </span>
                  )}
                </div>
              )}

              {/* Lingkaran merah kecil di kanan bawah khusus Cuti Bersama */}
              {isJointLeave && (
                <span
                  className="w-2.5 h-2.5 rounded-full bg-rose-500 ring-2 ring-white absolute bottom-1.5 right-1.5"
                  title={`Cuti Bersama: ${holiday?.name || ""}`}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* KETERANGAN HARI LIBUR BULAN INI */}
      <div className="pt-3 border-t border-slate-100 space-y-1.5">
        <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
          Hari Libur & Cuti Bersama ({NAMA_BULAN[currentMonth]})
        </p>
        {monthlyHolidays.length === 0 ? (
          <p className="text-xs text-slate-400 italic">Tidak ada hari libur nasional di bulan ini.</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {monthlyHolidays.map((h, i) => (
              <span
                key={`${h.date}-${i}`}
                className={`text-[11px] border px-2.5 py-1 rounded-lg font-medium inline-flex items-center gap-1.5 ${
                  h.isJointLeave
                    ? "bg-white text-slate-700 border-slate-200"
                    : "bg-rose-50 text-rose-700 border-rose-200"
                }`}
              >
                {h.isJointLeave && (
                  <span className="w-2 h-2 rounded-full bg-rose-500 inline-block shrink-0" />
                )}
                <strong>{h.date.slice(8, 10)}:</strong> {h.name}
                {h.isJointLeave && (
                  <span className="text-[10px] font-bold uppercase px-1.5 py-0.2 rounded bg-rose-50 text-rose-600 border border-rose-200">
                    Cuti Bersama
                  </span>
                )}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}