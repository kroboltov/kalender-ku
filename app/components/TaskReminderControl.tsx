"use client";

import React, { useEffect, useState } from "react";
import { TaskItem } from "../types";

interface TaskReminderControlProps {
  tasks: TaskItem[];
  todayStr: string;
}

const REMINDER_INTERVAL_KEY = "kalender_reminder_interval_v1";
const LAST_NOTIFIED_KEY = "kalender_last_notified_ts_v1";

// Cek apakah waktu saat ini berada di rentang 07:30 - 17:00
function isWithinWorkHours(now: Date): boolean {
  const totalMinutes = now.getHours() * 60 + now.getMinutes();
  const startMinutes = 7 * 60 + 30; // 07:30 (450 menit)
  const endMinutes = 17 * 60; // 17:00 (1020 menit)
  return totalMinutes >= startMinutes && totalMinutes <= endMinutes;
}

export default function TaskReminderControl({
  tasks,
  todayStr,
}: TaskReminderControlProps) {
  // 0 = mati, 1 / 2 / 3 = interval dalam jam
  const [intervalHours, setIntervalHours] = useState<number>(2);
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [inAppAlert, setInAppAlert] = useState<string | null>(null);

  // Muat pengaturan interval & cek status izin notifikasi browser
  useEffect(() => {
    const saved = localStorage.getItem(REMINDER_INTERVAL_KEY);
    if (saved !== null) setIntervalHours(Number(saved));

    if (typeof window !== "undefined" && "Notification" in window) {
      setPermission(Notification.permission);
    }
  }, []);

  const handleIntervalChange = async (hours: number) => {
    setIntervalHours(hours);
    localStorage.setItem(REMINDER_INTERVAL_KEY, String(hours));

    if (hours > 0 && typeof window !== "undefined" && "Notification" in window) {
      if (Notification.permission === "default") {
        const res = await Notification.requestPermission();
        setPermission(res);
      }
    }
  };

  const triggerNotification = (title: string, body: string) => {
    setInAppAlert(`${title} — ${body}`);

    if (
      typeof window !== "undefined" &&
      "Notification" in window &&
      Notification.permission === "granted"
    ) {
      new Notification(title, {
        body,
        icon: "/favicon.ico",
      });
    }
  };

  // Timer pengecekan setiap 1 menit (khusus jam 07:30 - 17:00)
  useEffect(() => {
    if (intervalHours <= 0) return;

    const checkAndNotify = () => {
      const now = new Date();
      if (!isWithinWorkHours(now)) return;

      // Filter task hari ini yang belum selesai
      const pendingToday = tasks.filter(
        (t) => t.tanggal === todayStr && !t.selesai
      );
      if (pendingToday.length === 0) return;

      const lastTs = Number(localStorage.getItem(LAST_NOTIFIED_KEY) || "0");
      const elapsedMs = now.getTime() - lastTs;
      const intervalMs = intervalHours * 60 * 60 * 1000;

      if (elapsedMs >= intervalMs) {
        const sampleTitles = pendingToday
          .slice(0, 2)
          .map((t) => (t.jam ? `[${t.jam}] ${t.judul}` : t.judul))
          .join(", ");
        const extra =
          pendingToday.length > 2
            ? ` (+${pendingToday.length - 2} lainnya)`
            : "";

        triggerNotification(
          `📅 Pengingat Task Hari Ini (${pendingToday.length} aktif)`,
          `${sampleTitles}${extra}`
        );
        localStorage.setItem(LAST_NOTIFIED_KEY, String(now.getTime()));
      }
    };

    checkAndNotify();
    const timer = setInterval(checkAndNotify, 60 * 1000);
    return () => clearInterval(timer);
  }, [tasks, todayStr, intervalHours]);

  return (
    <>
      {/* Kontrol Dropdown Interval Notifikasi */}
      <div
        className="inline-flex items-center gap-1.5 bg-white border border-slate-200 px-3 py-1.5 rounded-2xl text-xs shadow-2xs"
        title="Notifikasi aktif pada jam kerja (07:30 - 17:00) selama tab terbuka"
      >
        <span>🔔</span>
        <select
          value={intervalHours}
          onChange={(e) => handleIntervalChange(Number(e.target.value))}
          className="bg-transparent font-bold text-slate-700 focus:outline-none cursor-pointer"
        >
          <option value={0}>Notif: Mati</option>
          <option value={1}>Notif: Tiap 1 Jam</option>
          <option value={2}>Notif: Tiap 2 Jam</option>
          <option value={3}>Notif: Tiap 3 Jam</option>
        </select>
        {intervalHours > 0 && permission === "denied" && (
          <span
            className="text-[10px] text-amber-600 font-semibold"
            title="Izin notifikasi browser diblokir, pengingat tampil di layar aplikasi"
          >
            (Banner)
          </span>
        )}
      </div>

      {/* Banner Pengingat di Layar (Cadangan jika notifikasi OS diblokir) */}
      {inAppAlert && (
        <div className="fixed bottom-4 right-4 z-50 max-w-sm bg-slate-900 text-white p-4 rounded-2xl shadow-xl border border-slate-700 flex items-start justify-between gap-3 text-xs">
          <p className="leading-relaxed">{inAppAlert}</p>
          <button
            type="button"
            onClick={() => setInAppAlert(null)}
            className="text-slate-400 hover:text-white font-bold px-1 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}
    </>
  );
}