"use client";

import React, { useState, useRef } from "react";
import { TaskItem, HolidayItem } from "../types";

interface TaskPanelProps {
  selectedDate: string;
  tasks: TaskItem[];
  holidays: HolidayItem[];
  onAddTask: (task: Omit<TaskItem, "id" | "selesai" | "updatedAt">) => void;
  onToggleTask: (id: string) => void;
  onDeleteTask: (id: string) => void;
  onImportExcel: (file: File) => void;
  onDownloadTemplate: () => void;
  onExportExcel: (startDate?: string, endDate?: string) => void;
}

const KATEGORI_OPTIONS = ["Kerja", "Pribadi", "Penting", "Lainnya"];

export default function TaskPanel({
  selectedDate,
  tasks,
  holidays,
  onAddTask,
  onToggleTask,
  onDeleteTask,
  onImportExcel,
  onDownloadTemplate,
  onExportExcel,
}: TaskPanelProps) {
  // State Form Tambah Task (Dilipat secara default)
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isExportOpen, setIsExportOpen] = useState(false);
  const [exportStart, setExportStart] = useState(selectedDate);
  const [exportEnd, setExportEnd] = useState(selectedDate);
  const [judul, setJudul] = useState("");
  const [jam, setJam] = useState("");
  const [kategori, setKategori] = useState("Pribadi");
  const [catatan, setCatatan] = useState("");

  // State Pencarian & Filter
  const [searchQuery, setSearchQuery] = useState("");
  const [filterKategori, setFilterKategori] = useState("Semua");
  const [activeTab, setActiveTab] = useState<"aktif" | "selesai" | "semua">("aktif");
  const [viewAllDates, setViewAllDates] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const holidayToday = holidays.find((h) => h.date === selectedDate);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!judul.trim()) return;

    onAddTask({
      tanggal: selectedDate,
      jam: jam.trim(),
      judul: judul.trim(),
      kategori,
      catatan: catatan.trim(),
    });

    setJudul("");
    setJam("");
    setCatatan("");
    setIsFormOpen(false);
  };

  // Base task berdasarkan tanggal & kategori & pencarian (untuk hitung jumlah di tab)
  const baseTasks = tasks
    .filter((t) => (viewAllDates || searchQuery.trim() !== "" ? true : t.tanggal === selectedDate))
    .filter((t) => (filterKategori === "Semua" ? true : t.kategori === filterKategori))
    .filter((t) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        t.judul.toLowerCase().includes(q) ||
        (t.catatan && t.catatan.toLowerCase().includes(q)) ||
        t.tanggal.includes(q)
      );
    });

  const activeCount = baseTasks.filter((t) => !t.selesai).length;
  const doneCount = baseTasks.filter((t) => t.selesai).length;

  // Filter akhir berdasarkan Tab Status
  const filteredTasks = baseTasks
    .filter((t) => {
      if (activeTab === "aktif") return !t.selesai;
      if (activeTab === "selesai") return t.selesai;
      return true;
    })
    .sort(
      (a, b) =>
        a.tanggal.localeCompare(b.tanggal) ||
        (a.jam || "99:99").localeCompare(b.jam || "99:99")
    );

  const badgeColor = (kat: string) => {
    switch (kat) {
      case "Kerja":
        return "bg-sky-100 text-sky-700 border-sky-200";
      case "Penting":
        return "bg-rose-100 text-rose-700 border-rose-200";
      case "Pribadi":
        return "bg-emerald-100 text-emerald-700 border-emerald-200";
      default:
        return "bg-slate-100 text-slate-600 border-slate-200";
    }
  };

  return (
    <div className="bg-white p-5 rounded-3xl shadow-sm border border-slate-200/80 space-y-4">
      {/* HEADER TANGGAL TERPILIH + TOMBOL TASK BARU */}
      <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3.5">
        <div>
          <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600">
            Agenda Tanggal Terpilih
          </span>
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-800 leading-tight">
            {selectedDate}
          </h2>
          {holidayToday && (
          <div className="mt-1 flex items-center gap-1.5 flex-wrap">
            {holidayToday.isJointLeave ? (
              <>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-700 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md">
                  <span className="w-2 h-2 rounded-full bg-rose-500 inline-block" />
                  Cuti Bersama
                </span>
                <span className="text-xs font-bold text-slate-700">
                  {holidayToday.name.replace(/^cuti bersama\s*/i, "")}
                </span>
              </>
            ) : (
              <p className="text-xs font-bold text-rose-600 flex items-center gap-1.5">
                <span className="text-[10px] font-black bg-rose-100 text-rose-700 px-1.5 py-0.5 rounded">
                  ID
                </span>
                <span>{holidayToday.name}</span>
              </p>
            )}
            </div>
            )}
        </div>

        <button
          type="button"
          onClick={() => setIsFormOpen(!isFormOpen)}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 shadow-2xs ${
            isFormOpen
              ? "bg-slate-100 text-slate-700 hover:bg-slate-200"
              : "bg-rose-600 text-white hover:bg-rose-700"
          }`}
        >
          {isFormOpen ? "✕ Tutup Form" : "+ Task Baru"}
        </button>
      </div>

      {/* FORM INPUT TASK (COLLAPSIBLE) */}
      {isFormOpen && (
        <form
          onSubmit={handleSubmit}
          className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200/80 space-y-2.5 animate-fadeIn"
        >
          <div className="flex gap-2">
            <input
              type="text"
              value={judul}
              onChange={(e) => setJudul(e.target.value)}
              placeholder="Tulis judul task baru..."
              autoFocus
              className="flex-1 bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs sm:text-sm focus:outline-none focus:border-rose-500"
            />
            <input
              type="time"
              value={jam}
              onChange={(e) => setJam(e.target.value)}
              className="w-28 bg-white border border-slate-200 rounded-xl px-2.5 py-2 text-xs focus:outline-none focus:border-rose-500"
              title="Jam (Opsional)"
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <select
              value={kategori}
              onChange={(e) => setKategori(e.target.value)}
              className="bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:border-rose-500"
            >
              {KATEGORI_OPTIONS.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>

            <input
              type="text"
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Catatan tambahan (opsional)..."
              className="flex-1 bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs focus:outline-none focus:border-rose-500"
            />

            <button
              type="submit"
              className="bg-rose-600 hover:bg-rose-700 text-white font-bold px-4 py-2 rounded-xl text-xs transition-colors shrink-0 cursor-pointer"
            >
              Simpan
            </button>
          </div>
        </form>
      )}

      {/* BAR AKSI EXCEL RINGKAS */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50/80 px-3 py-2 rounded-2xl border border-slate-100">
        <span className="text-[11px] font-bold text-slate-500">Excel:</span>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onDownloadTemplate}
            className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 transition-colors cursor-pointer"
          >
            📥 Template
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 transition-colors cursor-pointer"
          >
            📤 Import
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                onImportExcel(file);
                e.target.value = "";
              }
            }}
          />

          <button
            type="button"
            onClick={() => {
                setExportStart(selectedDate);
                setExportEnd(selectedDate);
                setIsExportOpen(!isExportOpen);
            }}
            className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border transition-colors cursor-pointer ${
                isExportOpen
                ? "bg-sky-600 text-white border-sky-600"
                : "bg-sky-50 hover:bg-sky-100 text-sky-700 border-sky-200"
            }`}
            >
            📊 Export ▾
            </button>
        </div>
      </div>
        {isExportOpen && (
            <div className="bg-sky-50/70 p-3 rounded-2xl border border-sky-200 space-y-2.5">
                <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-sky-900">Pilih Mode Export Excel</span>
                <button
                    type="button"
                    onClick={() => {
                    onExportExcel();
                    setIsExportOpen(false);
                    }}
                    className="text-[11px] font-bold px-3 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white cursor-pointer"
                >
                    📥 Export ALL ({tasks.length})
                </button>
                </div>

                <div className="pt-2 border-t border-sky-200/70 flex flex-wrap items-center gap-1.5">
                <input
                    type="date"
                    value={exportStart}
                    onChange={(e) => setExportStart(e.target.value)}
                    className="bg-white border border-sky-200 rounded-lg px-2 py-1 text-[11px] flex-1 min-w-[115px]"
                />
                <span className="text-[11px] text-slate-400">s/d</span>
                <input
                    type="date"
                    value={exportEnd}
                    onChange={(e) => setExportEnd(e.target.value)}
                    className="bg-white border border-sky-200 rounded-lg px-2 py-1 text-[11px] flex-1 min-w-[115px]"
                />
                <button
                    type="button"
                    onClick={() => {
                    onExportExcel(exportStart, exportEnd);
                    setIsExportOpen(false);
                    }}
                    className="text-[11px] font-bold px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                >
                    Export Range
                </button>
                </div>
            </div>
        )}

      {/* PENCARIAN, FILTER TANGGAL & KATEGORI */}
      <div className="space-y-2">
        <div className="flex gap-1.5">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="🔍 Cari task..."
            className="flex-1 border border-slate-200 rounded-xl px-3 py-1.5 text-xs focus:outline-none focus:border-rose-500"
          />
          <select
            value={filterKategori}
            onChange={(e) => setFilterKategori(e.target.value)}
            className="border border-slate-200 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold bg-white"
          >
            <option value="Semua">Semua Kategori</option>
            {KATEGORI_OPTIONS.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setViewAllDates(!viewAllDates)}
            className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-colors cursor-pointer shrink-0 ${
              viewAllDates
                ? "bg-slate-800 text-white border-slate-800"
                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
            }`}
          >
            {viewAllDates ? "Semua Tgl" : "Tgl Ini"}
          </button>
        </div>

        {/* TAB STATUS (AKTIF / SELESAI / SEMUA) */}
        <div className="flex bg-slate-100 p-1 rounded-xl gap-1 text-[11px] font-bold">
          <button
            type="button"
            onClick={() => setActiveTab("aktif")}
            className={`flex-1 py-1.5 rounded-lg transition-all cursor-pointer ${
              activeTab === "aktif"
                ? "bg-white text-rose-600 shadow-2xs"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            Aktif ({activeCount})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("selesai")}
            className={`flex-1 py-1.5 rounded-lg transition-all cursor-pointer ${
              activeTab === "selesai"
                ? "bg-white text-emerald-700 shadow-2xs"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            Selesai ({doneCount})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("semua")}
            className={`flex-1 py-1.5 rounded-lg transition-all cursor-pointer ${
              activeTab === "semua"
                ? "bg-white text-slate-800 shadow-2xs"
                : "text-slate-500 hover:text-slate-800"
            }`}
          >
            Semua ({baseTasks.length})
          </button>
        </div>
      </div>

      {/* DAFTAR TASK (COMPACT LIST) */}
      <div className="space-y-1.5 max-h-[calc(100vh-330px)] min-h-[180px] overflow-y-auto pr-1">
        {filteredTasks.length === 0 ? (
          <div className="text-center py-10 space-y-1">
            <p className="text-2xl">📝</p>
            <p className="text-xs text-slate-400">
              {activeTab === "aktif"
                ? "Tidak ada task aktif. Klik '+ Task Baru' untuk menambah."
                : "Belum ada task di tab ini."}
            </p>
          </div>
        ) : (
          filteredTasks.map((task) => (
            <div
              key={task.id}
              className={`px-3 py-2 rounded-xl border flex items-center justify-between gap-2 transition-all ${
                task.selesai
                  ? "bg-slate-50/70 border-slate-100 opacity-65"
                  : "bg-white border-slate-200/80 hover:border-slate-300"
              }`}
            >
              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                <input
                  type="checkbox"
                  checked={task.selesai}
                  onChange={() => onToggleTask(task.id)}
                  className="mt-0.5 w-4 h-4 accent-rose-600 rounded cursor-pointer shrink-0"
                />

                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {task.jam && (
                      <span className="text-[10px] font-mono font-bold bg-amber-50 text-amber-800 border border-amber-200 px-1.5 py-0.2 rounded">
                        {task.jam}
                      </span>
                    )}
                    <span
                      className={`text-xs font-bold break-words ${
                        task.selesai ? "line-through text-slate-400" : "text-slate-800"
                      }`}
                    >
                      {task.judul}
                    </span>
                    <span
                      className={`text-[9px] font-bold px-1.5 py-0.2 rounded-full border shrink-0 ${badgeColor(
                        task.kategori
                      )}`}
                    >
                      {task.kategori}
                    </span>
                  </div>

                  {/* Tampilkan baris kedua HANYA jika mode semua tanggal/pencarian ATAU ada catatan */}
                  {(viewAllDates || searchQuery.trim() !== "" || task.catatan) && (
                    <p className="text-[11px] text-slate-400 truncate mt-0.5">
                      {(viewAllDates || searchQuery.trim() !== "") && `📅 ${task.tanggal} `}
                      {task.catatan ? `• ${task.catatan}` : ""}
                    </p>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={() => onDeleteTask(task.id)}
                className="text-slate-300 hover:text-rose-600 text-xs p-1 transition-colors cursor-pointer shrink-0"
                title="Hapus task"
              >
                🗑️
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}