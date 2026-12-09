"use client";

import React, { useEffect, useState } from "react";
import { TaskItem } from "../types";

interface TaskReminderControlProps {
  tasks: TaskItem[];
  todayStr: string;
}

const REMINDER_INTERVAL_KEY = "kalender_reminder_interval_v1";
const LAST_UNTIMED_NOTIFIED_KEY = "kalender_last_untimed_notified_ts_v1";
const NOTIFIED_TIMED_IDS_KEY = "kalender_notified_timed_ids_v1";

// Cek apakah waktu saat ini berada di rentang 07:30 - 17:00
function isWithinWorkHours(now: Date): boolean {
  const totalMinutes = now.getHours() * 60 + now.getMinutes();
  const startMinutes = 7 * 60 + 30; // 07:30
  const endMinutes = 17 * 60; // 17:00
  return totalMinutes >= startMinutes && totalMinutes <= endMinutes;
}

// Ubah string "HH:MM" menjadi total menit sejak 00:00
function parseTimeToMinutes(jamStr: string): number | null {
  const match = jamStr.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!match) return null;
  const hh = Number(match[1]);
  const mm = Number(match[2]);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return hh * 60 + mm;
}

export default function TaskReminderControl({
  tasks,
  todayStr,
}: TaskReminderControlProps) {
  // 0 = mati, 1 / 2 / 3 = interval dalam jam untuk task TANPA jam
  const [intervalHours, setIntervalHours] = useState<number>(2);
  const [permission, setPermission] = useState<NotificationPermission>("default");
  const [inAppAlert, setInAppAlert] = useState<string | null>(null);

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

  useEffect(() => {
    if (intervalHours <= 0) return;

    const checkAndNotify = () => {
      const now = new Date();
      if (!isWithinWorkHours(now)) return;

      const pendingToday = tasks.filter(
        (t) => t.tanggal === todayStr && !t.selesai
      );
      if (pendingToday.length === 0) return;

      const nowMinutes = now.getHours() * 60 + now.getMinutes();

      // 1. CEK TASK YANG MEMILIKI JAM SPESIFIK (Pengingat 15 menit sebelum & tepat waktu)
      const timedTasks = pendingToday.filter((t) => Boolean(t.jam && t.jam.trim()));
      let notifiedIds: string[] = [];
      try {
        notifiedIds = JSON.parse(
          localStorage.getItem(NOTIFIED_TIMED_IDS_KEY) || "[]"
        );
      } catch {
        notifiedIds = [];
      }

      let updatedIds = false;
      for (const task of timedTasks) {
        const taskMinutes = parseTimeToMinutes(task.jam || "");
        if (taskMinutes === null) continue;

        const diff = taskMinutes - nowMinutes; // positif = sebelum jadwal, 0 = pas jadwal

        // Pengingat 15 menit sebelum jadwal (rentang 1..15 menit menjelang jam task)
        const preKey = `${todayStr}_${task.id}_pre15`;
        if (diff > 0 && diff <= 15 && !notifiedIds.includes(preKey)) {
          triggerNotification(
            `⏰ ${diff} Menit Lagi (${task.jam})`,
            `${task.judul}${task.catatan ? ` — ${task.catatan}` : ""}`
          );
          notifiedIds.push(preKey);
          updatedIds = true;
        }

        // Pengingat tepat saat jam task tiba (toleransi 0 s/d 2 menit lewat)
        const exactKey = `${todayStr}_${task.id}_exact`;
        if (diff <= 0 && diff >= -2 && !notifiedIds.includes(exactKey)) {
          triggerNotification(
            `🔔 Waktunya Agenda (${task.jam})`,
            `${task.judul}${task.catatan ? ` — ${task.catatan}` : ""}`
          );
          notifiedIds.push(exactKey);
          updatedIds = true;
        }
      }

      if (updatedIds) {
        // Simpan maksimal 100 riwayat ID terbaru agar localStorage tetap ringan
        localStorage.setItem(
          NOTIFIED_TIMED_IDS_KEY,
          JSON.stringify(notifiedIds.slice(-100))
        );
      }

      // 2. CEK TASK TANPA JAM SPESIFIK (Pengingat berkala tiap X jam sesuai pilihan)
      const untimedTasks = pendingToday.filter(
        (t) => !t.jam || !t.jam.trim()
      );
      if (untimedTasks.length > 0) {
        const lastTs = Number(
          localStorage.getItem(LAST_UNTIMED_NOTIFIED_KEY) || "0"
        );
        const elapsedMs = now.getTime() - lastTs;
        const intervalMs = intervalHours * 60 * 60 * 1000;

        if (elapsedMs >= intervalMs) {
          const sampleTitles = untimedTasks
            .slice(0, 2)
            .map((t) => t.judul)
            .join(", ");
          const extra =
            untimedTasks.length > 2
              ? ` (+${untimedTasks.length - 2} lainnya)`
              : "";

          triggerNotification(
            `📋 Pengingat Task Harian (${untimedTasks.length} aktif)`,
            `${sampleTitles}${extra}`
          );
          localStorage.setItem(
            LAST_UNTIMED_NOTIFIED_KEY,
            String(now.getTime())
          );
        }
      }
    };

    checkAndNotify();
    const timer = setInterval(checkAndNotify, 60 * 1000);
    return () => clearInterval(timer);
  }, [tasks, todayStr, intervalHours]);

  return (
    <>
      <div
        className="inline-flex items-center gap-1.5 bg-white border border-slate-200 px-3 py-1.5 rounded-2xl text-xs shadow-2xs"
        title="Jam kerja 07:30-17:00 • Task berjam diingatkan 15 menit sebelum & tepat waktu; task tanpa jam diingatkan berkala"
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