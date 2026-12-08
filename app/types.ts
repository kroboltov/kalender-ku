export interface TaskItem {
  id: string;
  tanggal: string; // Format YYYY-MM-DD
  jam?: string;    // Opsional, format HH:mm
  judul: string;
  kategori: "Kerja" | "Pribadi" | "Penting" | "Lainnya" | string;
  catatan?: string;
  selesai: boolean;
  updatedAt: number;
}

export interface HolidayItem {
  date: string; // Format YYYY-MM-DD
  name: string;
  isNational: boolean;
}