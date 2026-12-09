"use client";

import React, { useState, useEffect, useRef } from "react";
import Script from "next/script";
import { TaskItem, HolidayItem } from "./types";
import CalendarGrid from "./components/CalendarGrid";
import TaskPanel from "./components/TaskPanel";
import DriveSyncBar from "./components/DriveSyncBar";
import PrintCalendarView from "./components/PrintCalendarView";
import { fetchIndonesianHolidays } from "../lib/holidayHelper";
import {
  downloadTaskTemplate,
  parseTasksFromExcel,
  exportTasksToExcel,
} from "../lib/excelHelper";
import {
  requestGoogleDriveToken,
  getValidGoogleDriveToken,
  loadTasksFromDrive,
  saveTasksToDrive,
  fetchGoogleUserInfo,
  GoogleAccountInfo,
  DRIVE_TOKEN_KEY,
  DRIVE_TOKEN_EXPIRY_KEY,
} from "../lib/googleDriveSync";
import TaskReminderControl from "./components/TaskReminderControl";

const STORAGE_KEY = "kalender_indonesia_tasks_v1";
const DRIVE_CONNECTED_KEY = "kalender_drive_connected_v1";
const DRIVE_USER_KEY = "kalender_drive_user_v1";

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "";

export default function KalenderKuPage() {
  // State Tanggal
  const [todayStr, setTodayStr] = useState<string>("2026-12-08");
  const [selectedDate, setSelectedDate] = useState<string>("2026-12-08");
  const [currentMonth, setCurrentMonth] = useState<number>(11);
  const [currentYear, setCurrentYear] = useState<number>(2026);
  const [driveAccount, setDriveAccount] = useState<GoogleAccountInfo | null>(null);

  // State Data Task & Libur Nasional
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [holidays, setHolidays] = useState<HolidayItem[]>([]);
  const [includePrintTasks, setIncludePrintTasks] = useState<boolean>(true);
  const [isLoaded, setIsLoaded] = useState<boolean>(false);

  // State Google Drive Two-Way Sync
  const [driveToken, setDriveToken] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<"idle" | "syncing" | "synced" | "error">("idle");
  const [lastSyncTime, setLastSyncTime] = useState<string>("");
  const isInitialDriveLoad = useRef<boolean>(false);
  const taskSectionRef = useRef<HTMLDivElement | null>(null);

  // Gulir otomatis ke panel agenda saat tanggal dipilih di layar HP/tablet
  const handleSelectDateFromCalendar = (dateStr: string) => {
    setSelectedDate(dateStr);
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setTimeout(() => {
        taskSectionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 80);
    }
  };

  // Helper 1: Gabungkan task lokal & Drive berdasarkan timestamp updatedAt terbaru
  const mergeTasksByTimestamp = (
    localList: TaskItem[],
    remoteList: TaskItem[]
  ): TaskItem[] => {
    const mergedMap = new Map<string, TaskItem>();

    [...localList, ...remoteList].forEach((item) => {
      const existing = mergedMap.get(item.id);
      if (!existing || (item.updatedAt || 0) >= (existing.updatedAt || 0)) {
        mergedMap.set(item.id, item);
      }
    });

    // Hapus permanen penanda hapus yang usianya > 30 hari agar JSON tetap ringan
    const thirtyDaysAgo = Date.now() - 30 * 24 * 60 * 60 * 1000;
    return Array.from(mergedMap.values()).filter(
      (t) => !(t.deleted && (t.updatedAt || 0) < thirtyDaysAgo)
    );
  };

  // Helper 2: SELALU tarik data dari Drive dulu, gabungkan berdasarkan updatedAt, baru simpan
  const syncTasksTwoWay = async (
    localTasksToSync: TaskItem[],
    allowPopup = false
  ) => {
    setSyncStatus("syncing");
    let activeToken = getValidGoogleDriveToken();

    if (!activeToken) {
      if (allowPopup) {
        const newToken = await requestGoogleDriveToken(
          GOOGLE_CLIENT_ID,
          driveAccount?.email
        );
        if (!newToken) {
          // User menutup pop-up: kembalikan status dengan tenang tanpa error
          setSyncStatus(driveToken ? "synced" : "idle");
          return;
        }
        activeToken = newToken;
        setDriveToken(activeToken);
      } else {
        throw new Error("TOKEN_EXPIRED");
      }
    }

    const executeTwoWay = async (tokenToUse: string) => {
      // 1. Pull: Ambil data terbaru yang ada di Google Drive
      const remoteTasks = await loadTasksFromDrive(tokenToUse);

      // 2. Merge: Bandingkan satu per satu berdasarkan updatedAt
      const mergedTasks =
        remoteTasks && remoteTasks.length > 0
          ? mergeTasksByTimestamp(localTasksToSync, remoteTasks)
          : localTasksToSync;

      // 3. Perbarui state lokal jika ada perubahan dari Drive
      if (JSON.stringify(mergedTasks) !== JSON.stringify(localTasksToSync)) {
        isInitialDriveLoad.current = true;
        setTasks(mergedTasks);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(mergedTasks));
      }

      // 4. Push: Simpan hasil gabungan terbaru ke Google Drive
      await saveTasksToDrive(tokenToUse, mergedTasks);
    };

    try {
      await executeTwoWay(activeToken);
    } catch (err: any) {
      if (err?.message === "UNAUTHORIZED" && allowPopup) {
        const refreshed = await requestGoogleDriveToken(
          GOOGLE_CLIENT_ID,
          driveAccount?.email
        );
        if (!refreshed) {
          setSyncStatus("error");
          return;
        }
        setDriveToken(refreshed);
        await executeTwoWay(refreshed);
      } else {
        throw err;
      }
    }

    setSyncStatus("synced");
    const now = new Date();
    setLastSyncTime(
      `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`
    );
  };

  // 1. Set tanggal hari ini & muat data lokal saat pertama dibuka
  useEffect(() => {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const dd = String(now.getDate()).padStart(2, "0");
    const formattedToday = `${yyyy}-${mm}-${dd}`;

    setTodayStr(formattedToday);
    setSelectedDate(formattedToday);
    setCurrentMonth(now.getMonth());
    setCurrentYear(yyyy);

    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        setTasks(JSON.parse(saved));
      } catch {
        setTasks([]);
      }
    }
    setIsLoaded(true);
  }, []);

  // 2. Ambil data Hari Libur Nasional Indonesia setiap kali tahun berganti
  useEffect(() => {
    fetchIndonesianHolidays(currentYear).then((list) => setHolidays(list));
  }, [currentYear]);

  // 3. Simpan otomatis ke localStorage & Two-Way Sync ke Google Drive setiap ada perubahan
  useEffect(() => {
    if (!isLoaded) return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));

    if (!driveToken) return;
    if (isInitialDriveLoad.current) {
      isInitialDriveLoad.current = false;
      return;
    }

    const timer = setTimeout(async () => {
      try {
        await syncTasksTwoWay(tasks, false);
      } catch {
        setSyncStatus("error");
      }
    }, 800);

    return () => clearTimeout(timer);
  }, [tasks, isLoaded, driveToken]);

  // Handler Koneksi Google Drive
  const handleConnectDrive = async () => {
    if (!GOOGLE_CLIENT_ID) {
      alert(
        "NEXT_PUBLIC_GOOGLE_CLIENT_ID belum dipasang di file .env.local. Ikuti panduan setup Google Cloud Console terlebih dahulu."
      );
      return;
    }

    try {
      setSyncStatus("syncing");
      const token = await requestGoogleDriveToken(GOOGLE_CLIENT_ID);
      if (!token) {
        setSyncStatus("idle");
        return;
      }

      setDriveToken(token);
      localStorage.setItem(DRIVE_CONNECTED_KEY, "true");
      const userInfo = await fetchGoogleUserInfo(token);
      if (userInfo) {
        setDriveAccount(userInfo);
        localStorage.setItem(DRIVE_USER_KEY, JSON.stringify(userInfo));
      }

      const remoteTasks = await loadTasksFromDrive(token);
      if (remoteTasks && remoteTasks.length > 0) {
        const mergedList = mergeTasksByTimestamp(tasks, remoteTasks);
        isInitialDriveLoad.current = true;
        setTasks(mergedList);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(mergedList));
        await saveTasksToDrive(token, mergedList);
      } else if (tasks.length > 0) {
        await saveTasksToDrive(token, tasks);
      }

      setSyncStatus("synced");
      const now = new Date();
      setLastSyncTime(
        `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`
      );
    } catch (err: any) {
      console.error(err);
      setSyncStatus("error");
      alert(`Gagal menghubungkan Google Drive: ${err.message || "Coba lagi"}`);
    }
  };

  const handleManualSync = async () => {
    try {
      await syncTasksTwoWay(tasks, true);
    } catch {
      setSyncStatus("error");
    }
  };

  // Filter task aktif (yang belum ditandai deleted) untuk tampilan UI
  const visibleTasks = tasks.filter((t) => !t.deleted);

  // Handler CRUD Task (Cegah duplikat di tanggal & judul yang sama)
  const handleAddTask = (newTask: Omit<TaskItem, "id" | "selesai" | "updatedAt">) => {
    const isDuplicate = visibleTasks.some(
      (t) =>
        t.tanggal === newTask.tanggal &&
        t.judul.trim().toLowerCase() === newTask.judul.trim().toLowerCase() &&
        (t.jam || "") === (newTask.jam || "")
    );

    if (isDuplicate) {
      alert(`Task "${newTask.judul}" sudah ada di tanggal ${newTask.tanggal}!`);
      return;
    }

    const item: TaskItem = {
      ...newTask,
      id: `task-${Date.now()}`,
      selesai: false,
      updatedAt: Date.now(),
    };
    setTasks((prev) => [...prev, item]);
  };

  const handleToggleTask = (id: string) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === id ? { ...t, selesai: !t.selesai, updatedAt: Date.now() } : t
      )
    );
  };

  const handleDeleteTask = (id: string) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === id ? { ...t, deleted: true, updatedAt: Date.now() } : t
      )
    );
  };

  // Handler Import Excel (Filter otomatis task yang sudah ada / duplikat)
  const handleImportExcel = async (file: File) => {
    try {
      const imported = await parseTasksFromExcel(file);
      if (imported.length === 0) {
        alert(
          "Tidak ada baris task yang valid di file Excel tersebut. Pastikan kolom 'Tanggal' dan 'Judul Task' terisi."
        );
        return;
      }

      const uniqueNewTasks: TaskItem[] = [];
      let skippedCount = 0;

      const existingKeys = new Set(
        visibleTasks.map(
          (t) => `${t.tanggal}|${t.judul.trim().toLowerCase()}|${(t.jam || "").trim()}`
        )
      );

      imported.forEach((item) => {
        const key = `${item.tanggal}|${item.judul.trim().toLowerCase()}|${(item.jam || "").trim()}`;
        if (existingKeys.has(key)) {
          skippedCount++;
        } else {
          existingKeys.add(key);
          uniqueNewTasks.push(item);
        }
      });

      if (uniqueNewTasks.length > 0) {
        setTasks((prev) => [...prev, ...uniqueNewTasks]);
      }

      if (skippedCount > 0 && uniqueNewTasks.length > 0) {
        alert(
          `Berhasil mengimpor ${uniqueNewTasks.length} task baru (${skippedCount} task duplikat dilewati). 🎉`
        );
      } else if (skippedCount > 0 && uniqueNewTasks.length === 0) {
        alert(
          `Semua task (${skippedCount} baris) sudah ada di kalender, tidak ada data baru yang ditambahkan.`
        );
      } else {
        alert(`Berhasil mengimpor ${uniqueNewTasks.length} task ke kalender! 🎉`);
      }
    } catch (err) {
      console.error(err);
      alert("Gagal membaca file Excel. Pastikan format file berupa .xlsx atau .xls.");
    }
  };

  // Navigasi Bulan
  const handlePrevMonth = () => {
    if (currentMonth === 0) {
      setCurrentMonth(11);
      setCurrentYear((y) => y - 1);
    } else {
      setCurrentMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (currentMonth === 11) {
      setCurrentMonth(0);
      setCurrentYear((y) => y + 1);
    } else {
      setCurrentMonth((m) => m + 1);
    }
  };

  const handleToday = () => {
    const [yyyy, mm] = todayStr.split("-");
    setCurrentYear(Number(yyyy));
    setCurrentMonth(Number(mm) - 1);
    setSelectedDate(todayStr);
  };

  const restoreDriveSession = () => {
    const wasConnected = localStorage.getItem(DRIVE_CONNECTED_KEY) === "true";
    if (!wasConnected) return;

    const savedUser = localStorage.getItem(DRIVE_USER_KEY);
    if (savedUser) {
      try {
        setDriveAccount(JSON.parse(savedUser));
      } catch {}
    }

    const validToken = getValidGoogleDriveToken();
    if (validToken) {
      setDriveToken(validToken);
      const currentLocal: TaskItem[] = JSON.parse(
        localStorage.getItem(STORAGE_KEY) || "[]"
      );
      syncTasksTwoWay(currentLocal, false).catch(() => {
        setSyncStatus("error");
      });
    } else if (localStorage.getItem(DRIVE_TOKEN_KEY)) {
      setDriveToken(localStorage.getItem(DRIVE_TOKEN_KEY));
      setSyncStatus("error");
    }
  };

  // Data khusus untuk tampilan Print Kalender bulan aktif
  const namaBulanPrint = [
    "Januari",
    "Februari",
    "Maret",
    "April",
    "Mei",
    "Juni",
    "Juli",
    "Agustus",
    "September",
    "Oktober",
    "November",
    "Desember",
  ];
  const monthLabel = `${namaBulanPrint[currentMonth]} ${currentYear}`;
  const startWeekday = new Date(currentYear, currentMonth, 1).getDay();
  const totalDaysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const monthPrefix = `${currentYear}-${String(currentMonth + 1).padStart(2, "0")}`;

  const daysInMonth = Array.from({ length: totalDaysInMonth }, (_, i) => {
    const dayNumber = i + 1;
    const dateObj = new Date(currentYear, currentMonth, dayNumber);
    const dateStr = `${monthPrefix}-${String(dayNumber).padStart(2, "0")}`;
    return {
      dateStr,
      dayNumber,
      isSunday: dateObj.getDay() === 0,
    };
  });

  const monthlyHolidays = holidays.filter((h) => h.date.startsWith(monthPrefix));
  const monthlyTasks = visibleTasks.filter((t) => t.tanggal.startsWith(monthPrefix));

  return (
    <>
      <div className="no-print min-h-screen bg-slate-100 text-slate-800 flex flex-col justify-between">
        {/* Script Google Identity Services untuk OAuth Google Drive */}
        <Script
          src="https://accounts.google.com/gsi/client"
          strategy="afterInteractive"
          onLoad={restoreDriveSession}
        />

        <div>
          {/* NAVBAR ATAS (Ringkas di layar HP, Sticky di Desktop) */}
          <header className="bg-white border-b border-slate-200/80 px-3 sm:px-4 py-2.5 sm:py-3.5 md:sticky md:top-0 z-20">
            <div className="max-w-6xl mx-auto flex flex-col md:flex-row md:items-center md:justify-between gap-2.5">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-rose-600 text-white flex items-center justify-center text-lg sm:text-xl shadow-xs shrink-0">
                  🗓️
                </div>
                <div>
                  <h1 className="text-base sm:text-xl font-extrabold text-slate-900 leading-none">
                    KalenderKu <span className="text-rose-600">ID</span>
                  </h1>
                  <p className="text-[11px] text-slate-400 mt-0.5 hidden sm:block">
                    Kalender Indonesia, Task Harian & Sinkronisasi Google Drive
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between md:justify-end gap-2 w-full md:w-auto">
                <TaskReminderControl tasks={visibleTasks} todayStr={todayStr} />
                <DriveSyncBar
                  isConnected={Boolean(driveToken)}
                  syncStatus={syncStatus}
                  lastSyncTime={lastSyncTime}
                  accountInfo={driveAccount}
                  onConnect={handleConnectDrive}
                  onDisconnect={() => {
                    setDriveToken(null);
                    setDriveAccount(null);
                    setSyncStatus("idle");
                    localStorage.removeItem(DRIVE_CONNECTED_KEY);
                    localStorage.removeItem(DRIVE_TOKEN_KEY);
                    localStorage.removeItem(DRIVE_TOKEN_EXPIRY_KEY);
                    localStorage.removeItem(DRIVE_USER_KEY);
                  }}
                  onManualSync={handleManualSync}
                />
              </div>
            </div>
          </header>

          {/* LAYOUT UTAMA (GABUNGAN KALENDER BULANAN + PANEL TASK HARIAN) */}
          <main className="max-w-6xl mx-auto px-3 sm:px-4 py-4 sm:py-6 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
            <div className="lg:col-span-7">
              <CalendarGrid
                currentMonth={currentMonth}
                currentYear={currentYear}
                selectedDate={selectedDate}
                todayStr={todayStr}
                tasks={visibleTasks}
                holidays={holidays}
                onSelectDate={handleSelectDateFromCalendar}
                onPrevMonth={handlePrevMonth}
                onNextMonth={handleNextMonth}
                onToday={handleToday}
                onChangeMonthYear={(month, year) => {
                  setCurrentMonth(month);
                  setCurrentYear(year);
                }}
                includePrintTasks={includePrintTasks}
                onToggleIncludePrintTasks={setIncludePrintTasks}
              />
            </div>

            <div ref={taskSectionRef} className="lg:col-span-5 scroll-mt-4">
              <TaskPanel
                selectedDate={selectedDate}
                tasks={visibleTasks}
                holidays={holidays}
                onAddTask={handleAddTask}
                onToggleTask={handleToggleTask}
                onDeleteTask={handleDeleteTask}
                onImportExcel={handleImportExcel}
                onDownloadTemplate={downloadTaskTemplate}
                onExportExcel={(startDate, endDate) =>
                  exportTasksToExcel(visibleTasks, startDate, endDate)
                }
              />
            </div>
          </main>
        </div>

        {/* FOOTER COPYRIGHT */}
        <footer className="max-w-6xl mx-auto px-4 py-6 text-center text-xs text-slate-400">
          © 2026 <strong>KalenderKu ID</strong> • Dibuat oleh{" "}
          <a
            href="https://teo-notes.vercel.app"
            target="_blank"
            rel="noopener noreferrer"
            className="text-rose-600 hover:underline font-medium"
          >
            Teodorus Andryan
          </a>
        </footer>
      </div>

      {/* TAMPILAN KHUSUS KERTAS PRINT */}
      <PrintCalendarView
        monthLabel={monthLabel}
        daysInMonth={daysInMonth}
        startWeekday={startWeekday}
        holidays={monthlyHolidays}
        tasks={monthlyTasks}
        includeTasks={includePrintTasks}
      />
    </>
  );
}