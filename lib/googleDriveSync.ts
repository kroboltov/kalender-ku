import { TaskItem } from "../app/types";

const DRIVE_FILE_NAME = "kalender_indonesia_tasks.json";
const SCOPE = "https://www.googleapis.com/auth/drive.appdata https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile";

export interface DriveUser {
  email: string;
  name: string;
  picture?: string;
}

// 1. Inisialisasi & Request Access Token Google Identity Services
export function requestGoogleDriveToken(clientId: string, silent = false): Promise<string> {
  return new Promise((resolve, reject) => {
    const google = (window as any).google;
    if (!google?.accounts?.oauth2) {
      reject(new Error("Script Google Identity belum termuat."));
      return;
    }

    const tokenClient = google.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: SCOPE,
      callback: (response: any) => {
        if (response.error) {
          reject(new Error(response.error_description || response.error));
        } else {
          resolve(response.access_token);
        }
      },
    });

    tokenClient.requestAccessToken({ prompt: silent ? "none" : "" });
  });
}

// 2. Cari ID file JSON di folder tersembunyi appDataFolder
async function findSyncFileId(accessToken: string): Promise<string | null> {
  const query = encodeURIComponent(`name='${DRIVE_FILE_NAME}' and trashed=false`);
  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${query}&fields=files(id,name,modifiedTime)`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok) throw new Error("Gagal mencari file sinkronisasi di Google Drive");
  const data = await res.json();
  return data.files?.[0]?.id || null;
}

// 3. Unduh daftar task dari Google Drive
export async function loadTasksFromDrive(accessToken: string): Promise<TaskItem[] | null> {
  const fileId = await findSyncFileId(accessToken);
  if (!fileId) return null;

  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`,
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );
  if (!res.ok) throw new Error("Gagal mengunduh data dari Google Drive");
  const data = await res.json();
  return Array.isArray(data?.tasks) ? data.tasks : [];
}

// 4. Simpan / Perbarui daftar task ke Google Drive (Multipart Upload)
export async function saveTasksToDrive(accessToken: string, tasks: TaskItem[]): Promise<void> {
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

  if (!res.ok) {
    throw new Error("Gagal mengunggah backup ke Google Drive");
  }
}

export interface GoogleAccountInfo {
  name?: string;
  email: string;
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