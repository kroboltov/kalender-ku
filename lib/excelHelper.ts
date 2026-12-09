import * as XLSX from "xlsx";
import { TaskItem } from "../app/types";

// Helper untuk menormalisasi berbagai format tanggal dari Excel menjadi YYYY-MM-DD
function normalizeExcelDate(raw: unknown): string {
  if (raw === null || raw === undefined || raw === "") return "";

  // 1. Jika berupa angka serial Excel (contoh: 46365 -> 2026-12-09)
  if (typeof raw === "number" && raw > 20000) {
    const utcDays = Math.floor(raw - 25569);
    const date = new Date(utcDays * 86400 * 1000);
    const yyyy = date.getUTCFullYear();
    const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
    const dd = String(date.getUTCDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  }

  // 2. Jika berupa objek Date dari SheetJS
  if (raw instanceof Date && !isNaN(raw.getTime())) {
    const yyyy = raw.getFullYear();
    const mm = String(raw.getMonth() + 1).padStart(2, "0");
    const dd = String(raw.getDate()).padStart(2, "0");
    return `${yyyy}-${mm}-${dd}`;
  }

  const str = String(raw).trim();

  // 3. Jika berupa string angka 5 digit ("46365")
  if (/^\d{5}$/.test(str)) {
    const utcDays = Math.floor(Number(str) - 25569);
    const date = new Date(utcDays * 86400 * 1000);
    return date.toISOString().slice(0, 10);
  }

  // 4. Jika sudah format YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;

  // 5. Jika format DD/MM/YYYY atau DD-MM-YYYY
  const dmy = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (dmy) {
    const [, dd, mm, yyyy] = dmy;
    return `${yyyy}-${mm.padStart(2, "0")}-${dd.padStart(2, "0")}`;
  }

  return str;
}

// Helper untuk menormalisasi format Jam (jika Excel menyimpannya sebagai pecahan desimal 0.4583 -> "11:00")
function normalizeExcelTime(raw: unknown): string {
  if (raw === null || raw === undefined || raw === "") return "";

  if (typeof raw === "number" && raw >= 0 && raw < 1) {
    const totalMinutes = Math.round(raw * 24 * 60);
    const hh = String(Math.floor(totalMinutes / 60)).padStart(2, "0");
    const mm = String(totalMinutes % 60).padStart(2, "0");
    return `${hh}:${mm}`;
  }

  const str = String(raw).trim();
  return str === "-" ? "" : str;
}

// 1. Download Template Excel siap isi
export function downloadTaskTemplate() {
  const sampleData = [
    {
      Tanggal: "2026-12-10",
      Jam: "09:00",
      "Judul Task": "Meeting Proyek KalenderKu",
      Kategori: "Kerja",
      Catatan: "Siapkan presentasi progres",
    },
    {
      Tanggal: "2026-12-25",
      Jam: "",
      "Judul Task": "Libur Natal Bersama Keluarga",
      Kategori: "Pribadi",
      Catatan: "Beli kue dan kado",
    },
  ];

  const worksheet = XLSX.utils.json_to_sheet(sampleData);
  worksheet["!cols"] = [
    { wch: 14 }, // Tanggal
    { wch: 10 }, // Jam
    { wch: 32 }, // Judul Task
    { wch: 15 }, // Kategori
    { wch: 35 }, // Catatan
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Template Task");
  XLSX.writeFile(workbook, "Template_Task_Kalender.xlsx");
}

// 2. Baca file Excel yang diupload user menjadi array TaskItem
export async function parseTasksFromExcel(file: File): Promise<TaskItem[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array" });
  const sheetName = workbook.SheetNames[0];
  const rows: any[] = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);

  const parsed: TaskItem[] = [];

  rows.forEach((row, index) => {
    const rawTanggalVal = row["Tanggal"] ?? row["tanggal"];
    const normalizedDate = normalizeExcelDate(rawTanggalVal);
    const rawJudul = String(
      row["Judul Task"] || row["Judul"] || row["judul"] || ""
    ).trim();

    // Lewati baris kosong atau tanggal yang tidak berformat YYYY-MM-DD
    if (!normalizedDate || !/^\d{4}-\d{2}-\d{2}$/.test(normalizedDate) || !rawJudul) {
      return;
    }

    const normalizedJam = normalizeExcelTime(row["Jam"] ?? row["jam"]);
    const rawCatatan = String(row["Catatan"] || row["catatan"] || "").trim();
    const rawStatus = String(row["Status"] || row["status"] || "")
      .trim()
      .toLowerCase();

    parsed.push({
      id: `excel-${Date.now()}-${index}`,
      tanggal: normalizedDate,
      jam: normalizedJam,
      judul: rawJudul,
      kategori: String(row["Kategori"] || row["kategori"] || "Pribadi").trim(),
      catatan: rawCatatan === "-" ? "" : rawCatatan,
      selesai: rawStatus === "selesai",
      updatedAt: Date.now(),
    });
  });

  return parsed;
}

// 3. Export task dari kalender ke file Excel (Semua atau Rentang Tanggal)
export function exportTasksToExcel(
  tasks: TaskItem[],
  startDate?: string,
  endDate?: string
) {
  let targetTasks = [...tasks];

  if (startDate) {
    targetTasks = targetTasks.filter((t) => t.tanggal >= startDate);
  }
  if (endDate) {
    targetTasks = targetTasks.filter((t) => t.tanggal <= endDate);
  }

  if (targetTasks.length === 0) {
    alert("Tidak ada data task pada rentang tanggal yang dipilih.");
    return;
  }

  const sorted = targetTasks.sort(
    (a, b) =>
      a.tanggal.localeCompare(b.tanggal) ||
      (a.jam || "99:99").localeCompare(b.jam || "99:99")
  );

  const dataRows = sorted.map((t, i) => ({
    No: i + 1,
    Tanggal: String(t.tanggal),
    Jam: String(t.jam || ""),
    "Judul Task": t.judul,
    Kategori: t.kategori,
    Catatan: t.catatan || "",
    Status: t.selesai ? "Selesai" : "Belum Selesai",
  }));

  const worksheet = XLSX.utils.json_to_sheet(dataRows);

  // Paksa kolom Tanggal (kolom B) & Jam (kolom C) bertipe teks ('s') agar Excel tidak mengubahnya menjadi serial number
  const range = XLSX.utils.decode_range(worksheet["!ref"] || "A1:G1");
  for (let R = 1; R <= range.e.r; ++R) {
    const dateCell = worksheet[XLSX.utils.encode_cell({ r: R, c: 1 })];
    if (dateCell) {
      dateCell.t = "s";
      dateCell.z = "@";
    }
    const timeCell = worksheet[XLSX.utils.encode_cell({ r: R, c: 2 })];
    if (timeCell) {
      timeCell.t = "s";
      timeCell.z = "@";
    }
  }

  worksheet["!cols"] = [
    { wch: 6 },
    { wch: 14 },
    { wch: 10 },
    { wch: 32 },
    { wch: 15 },
    { wch: 35 },
    { wch: 16 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Daftar Task");

  const fileSuffix =
    startDate || endDate
      ? `${startDate || "Awal"}_sd_${endDate || "Akhir"}`
      : "Semua_Tanggal";

  XLSX.writeFile(workbook, `Export_Task_Kalender_${fileSuffix}.xlsx`);
}