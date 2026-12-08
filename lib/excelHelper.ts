import * as XLSX from "xlsx";
import { TaskItem } from "../app/types";

// 1. Download Template Excel siap isi
export function downloadTaskTemplate() {
  const sampleData = [
    {
      Tanggal: "2026-12-10",
      Jam: "09:00",
      "Judul Task": "Meeting Proyek Kawan Dana",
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
    const rawTanggal = String(row["Tanggal"] || row["tanggal"] || "").trim();
    const rawJudul = String(row["Judul Task"] || row["Judul"] || row["judul"] || "").trim();

    // Lewati baris kosong atau format tanggal tidak valid
    if (!rawTanggal || !rawJudul) return;

    // Normalisasi tanggal jika formatnya DD/MM/YYYY menjadi YYYY-MM-DD
    let normalizedDate = rawTanggal;
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(rawTanggal)) {
      const [dd, mm, yyyy] = rawTanggal.split("/");
      normalizedDate = `${yyyy}-${mm}-${dd}`;
    }

    const rawJam = String(row["Jam"] || row["jam"] || "").trim();
    const rawCatatan = String(row["Catatan"] || row["catatan"] || "").trim();

    parsed.push({
      id: `excel-${Date.now()}-${index}`,
      tanggal: normalizedDate,
      jam: rawJam === "-" ? "" : rawJam,
      judul: rawJudul,
      kategori: String(row["Kategori"] || row["kategori"] || "Pribadi").trim(),
      catatan: rawCatatan === "-" ? "" : rawCatatan,
      selesai: false,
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
    Tanggal: t.tanggal,
    Jam: t.jam || "",
    "Judul Task": t.judul,
    Kategori: t.kategori,
    Catatan: t.catatan || "",
    Status: t.selesai ? "Selesai" : "Belum Selesai",
  }));

  const worksheet = XLSX.utils.json_to_sheet(dataRows);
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