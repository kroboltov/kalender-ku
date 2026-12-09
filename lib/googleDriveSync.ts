import { TaskItem } from "../app/types";

const DRIVE_FILE_NAME = "kalender_indonesia_tasks.json";
const SCOPE =
  "https://www.googleapis.com/auth/drive.appdata https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile";

export const DRIVE_TOKEN_KEY = "kalender_drive_token_v1";
export const DRIVE_TOKEN_EXPIRY_KEY = "kalender_drive_token_expiry_v1";

export interface DriveUser {
  email: string;
  name: string;
  picture?: string;
}

export interface GoogleAccountInfo {
  name?: string;
  email: string;
}

// 1. Inisialisasi & Request Access Token Google Identity Services (mendukung silent refresh)
export function requestGoogleDriveToken(
  clientId: string,
  loginHint?: string
): Promise<string | null> {
  return new Promise((resolve, reject) => {
    const google = (window as any).google;
    if (!google?.accounts?.oauth2) {
      reject(new Error("Script Google Identity belum termuat."));
      return;
    }

    const tokenClient = google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: SCOPE,
      hint: loginHint || undefined,
      callback: (response: any) => {
        if (response.error) {
          if (response.error === "popup_closed_by_user") {
            resolve(null);
            return;
          }
          reject(new Error(response.error_description || response.error));
          return;
        }
        if (response.access_token) {
          const expiresInSec = Number(response.expires_in) || 3600;
          const expiryTime = Date.now() + (expiresInSec - 120) * 1000;

          localStorage.setItem(DRIVE_TOKEN_KEY, response.access_token);
          localStorage.setItem(DRIVE_TOKEN_EXPIRY_KEY, String(expiryTime));

          resolve(response.access_token);
        } else {
          resolve(null);
        }
      },
      error_callback: (err: any) => {
        const msg = err?.message || err?.type || "";
        if (
          msg.includes("Popup window closed") ||
          msg.includes("popup_closed")
        ) {
          // Kembalikan null secara normal tanpa melempar Error ke overlay Next.js
          resolve(null);
          return;
        }
        reject(new Error(msg || "Gagal otorisasi Google Drive."));
      },
    });

    tokenClient.requestAccessToken({
      prompt: "",
      login_hint: loginHint || undefined,
    });
  });
}

// 2. Helper mendapatkan token valid (otomatis silent refresh jika hampir/sudah kedaluwarsa)
// Helper mengecek apakah token lokal masih berlaku (tanpa memicu pop-up otomatis)
export function getValidGoogleDriveToken(): string | null {
  const currentToken = localStorage.getItem(DRIVE_TOKEN_KEY);
  const expiryStr = localStorage.getItem(DRIVE_TOKEN_EXPIRY_KEY);

  if (!currentToken) return null;

  const expiryTime = expiryStr ? Number(expiryStr) : 0;
  if (Date.now() < expiryTime) {
    return currentToken;
  }

  // Jika sudah lewat 1 jam, kembalikan null agar diperbarui saat user mengklik Sync
  return null;
}

// 3. Cari ID file JSON di folder tersembunyi appDataFolder
async function findSyncFileId(accessToken: string): Promise<string | null> {
  const query = encodeURIComponent(`name='${DRIVE_FILE_NAME}' and trashed=false`);
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${query}&fields=files(id,name,modifiedTime)`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (res.status === 401) throw new Error("UNAUTHORIZED");
  if (!res.ok) throw new Error("Gagal mencari file sinkronisasi di Google Drive");
  const data = await res.json();
  return data.files?.[0]?.id || null;
}

// 4. Unduh daftar task dari Google Drive
export async function loadTasksFromDrive(
  accessToken: string
): Promise<TaskItem[] | null> {
  const fileId = await findSyncFileId(accessToken);
  if (!fileId) return null;

  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (res.status === 401) throw new Error("UNAUTHORIZED");
  if (!res.ok) throw new Error("Gagal mengunduh data dari Google Drive");
  const data = await res.json();
  return Array.isArray(data?.tasks) ? data.tasks : [];
}

// 5. Simpan / Perbarui daftar task ke Google Drive (Multipart Upload)
export async function saveTasksToDrive(
  accessToken: string,
  tasks: TaskItem[]
): Promise<void> {
  const existingFileId = await findSyncFileId(accessToken);
  const metadata = existingFileId
    ? { name: DRIVE_FILE_NAME }
    : { name: DRIVE_FILE_NAME, parents: ["appDataFolder"] };

  const fileContent = JSON.stringify({
    updatedAt: Date.now(),
    tasks,
  });

  const boundary = "kalender_ku_boundary_2026";
  const multipartBody =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: application/json\r\n\r\n` +
    `${fileContent}\r\n` +
    `--${boundary}--`;

  const url = existingFileId
    ? `https://www.googleapis.com/upload/drive/v3/files/${existingFileId}?uploadType=multipart`
    : `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart`;

  const res = await fetch(url, {
    method: existingFileId ? "PATCH" : "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": `multipart/related; boundary=${boundary}`,
    },
    body: multipartBody,
  });

  if (res.status === 401) {
    throw new Error("UNAUTHORIZED");
  }
  if (!res.ok) {
    throw new Error("Gagal mengunggah backup ke Google Drive");
  }
}

export async function fetchGoogleUserInfo(
  accessToken: string
): Promise<GoogleAccountInfo | null> {
  try {
    const res = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data.email) return null;
    return {
      name: data.name,
      email: data.email,
    };
  } catch {
    return null;
  }
}