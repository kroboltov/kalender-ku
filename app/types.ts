export interface TaskItem {
  id: string;
  tanggal: string; // YYYY-MM-DD
  jam?: string; // HH:MM
  judul: string;
  kategori: string;
  catatan?: string;
  selesai: boolean;
  updatedAt: number;
  deleted?: boolean; // Penanda hapus untuk two-way sync
}

export interface HolidayItem {
  date: string;
  name: string;
  isNational: boolean;
  isJointLeave?: boolean;
}