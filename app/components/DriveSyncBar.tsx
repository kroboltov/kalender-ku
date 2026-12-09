"use client";

import React from "react";

interface DriveSyncBarProps {
  isConnected: boolean;
  syncStatus: "idle" | "syncing" | "synced" | "error";
  lastSyncTime: string;
  accountInfo?: { name?: string; email: string } | null;
  onConnect: () => void;
  onDisconnect: () => void;
  onManualSync: () => void;
}

export default function DriveSyncBar({
  isConnected,
  syncStatus,
  lastSyncTime,
  accountInfo,
  onConnect,
  onDisconnect,
  onManualSync,
}: DriveSyncBarProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {!isConnected ? (
        <button
          type="button"
          onClick={onConnect}
          className="inline-flex items-center gap-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 px-3.5 py-2 rounded-2xl text-xs font-bold shadow-2xs transition-all cursor-pointer"
        >
          <span>☁️</span>
          <span>Hubungkan Google Drive</span>
        </button>
      ) : (
        <div className="flex flex-wrap items-center gap-2 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-2xl">
          <div className="flex flex-col text-left">
            <span className="text-xs font-bold text-emerald-700 flex items-center gap-1.5">
              {syncStatus === "syncing" && (
                <>
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-ping" />
                  Menyinkronkan...
                </>
              )}
              {syncStatus === "synced" && (
                <>
                  ✅ Tersinkron
                  {lastSyncTime && (
                    <span className="hidden sm:inline"> ({lastSyncTime})</span>
                  )}
                </>
              )}
              {syncStatus === "error" && <>⚠️ Gagal Sync (Tersimpan Lokal)</>}
              {syncStatus === "idle" && <>☁️ Drive Terhubung</>}
            </span>

            {accountInfo?.email && (
              <span
                className="hidden sm:block text-[10px] text-emerald-800/80 font-medium truncate max-w-[160px]"
                title={`${accountInfo.name ? accountInfo.name + " • " : ""}${accountInfo.email}`}
              >
                👤 {accountInfo.email}
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onManualSync}
            className="text-[11px] bg-white hover:bg-emerald-100 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-lg font-bold cursor-pointer"
            title="Sinkronkan sekarang"
          >
            🔄
          </button>

          <button
            type="button"
            onClick={onDisconnect}
            className="text-[11px] text-slate-400 hover:text-rose-600 font-bold px-1 cursor-pointer"
            title="Putuskan koneksi Drive"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}