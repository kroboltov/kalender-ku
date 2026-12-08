import { HolidayItem } from "../app/types";

// Cadangan data hari libur nasional & cuti bersama Indonesia (jika offline / API gangguan)
const FALLBACK_HOLIDAYS: HolidayItem[] = [
  { date: "2026-01-01", name: "Tahun Baru 2026 Masehi", isNational: true },
  { date: "2026-01-16", name: "Isra Mikraj Nabi Muhammad SAW", isNational: true },
  { date: "2026-02-17", name: "Tahun Baru Imlek 2577 Kongzili", isNational: true },
  { date: "2026-03-19", name: "Hari Suci Nyepi Tahun Baru Saka 1948", isNational: true },
  { date: "2026-03-20", name: "Hari Raya Idul Fitri 1447 Hijriah", isNational: true },
  { date: "2026-03-21", name: "Hari Raya Idul Fitri 1447 Hijriah", isNational: true },
  { date: "2026-04-03", name: "Wafat Yesus Kristus", isNational: true },
  { date: "2026-05-01", name: "Hari Buruh Internasional", isNational: true },
  { date: "2026-05-14", name: "Kenaikan Yesus Kristus", isNational: true },
  { date: "2026-05-27", name: "Hari Raya Idul Adha 1447 Hijriah", isNational: true },
  { date: "2026-05-31", name: "Hari Raya Waisak 2570 BE", isNational: true },
  { date: "2026-06-01", name: "Hari Lahir Pancasila", isNational: true },
  { date: "2026-06-16", name: "Tahun Baru Islam 1448 Hijriah", isNational: true },
  { date: "2026-08-17", name: "Hari Kemerdekaan RI", isNational: true },
  { date: "2026-08-25", name: "Maulid Nabi Muhammad SAW", isNational: true },
  { date: "2026-12-25", name: "Hari Raya Natal", isNational: true },
  // --- TAHUN 2027 ---
  { date: "2027-01-01", name: "Tahun Baru 2027 Masehi", isNational: true },
  { date: "2027-01-05", name: "Isra Mikraj Nabi Muhammad SAW", isNational: true },
  { date: "2027-02-06", name: "Tahun Baru Imlek 2578 Kongzili", isNational: true },
  { date: "2027-03-08", name: "Hari Suci Nyepi Tahun Baru Saka 1949", isNational: true },
  { date: "2027-03-10", name: "Hari Raya Idul Fitri 1448 Hijriah", isNational: true },
  { date: "2027-03-11", name: "Hari Raya Idul Fitri 1448 Hijriah", isNational: true },
  { date: "2027-03-26", name: "Wafat Yesus Kristus", isNational: true },
  { date: "2027-05-01", name: "Hari Buruh Internasional", isNational: true },
  { date: "2027-05-06", name: "Kenaikan Yesus Kristus", isNational: true },
  { date: "2027-05-17", name: "Hari Raya Idul Adha 1448 Hijriah", isNational: true },
  { date: "2027-05-20", name: "Hari Raya Waisak 2571 BE", isNational: true },
  { date: "2027-06-01", name: "Hari Lahir Pancasila", isNational: true },
  { date: "2027-06-06", name: "Tahun Baru Islam 1449 Hijriah", isNational: true },
  { date: "2027-08-14", name: "Maulid Nabi Muhammad SAW", isNational: true },
  { date: "2027-08-17", name: "Hari Kemerdekaan RI", isNational: true },
  { date: "2027-12-25", name: "Hari Raya Natal", isNational: true },
];

export async function fetchIndonesianHolidays(year: number): Promise<HolidayItem[]> {
  try {
    const res = await fetch(`https://api-harilibur.vercel.app/api?year=${year}`);
    if (!res.ok) throw new Error("Gagal memuat API hari libur");
    const data = await res.json();

    if (Array.isArray(data) && data.length > 0) {
      return data.map((item: any) => {
        // Normalisasi format tanggal ke YYYY-MM-DD (misal 2026-1-1 -> 2026-01-01)
        const parts = String(item.holiday_date).split("-");
        const formattedDate =
          parts.length === 3
            ? `${parts[0]}-${parts[1].padStart(2, "0")}-${parts[2].padStart(2, "0")}`
            : item.holiday_date;

        return {
          date: formattedDate,
          name: item.holiday_name,
          isNational: Boolean(item.is_national_holiday),
        };
      });
    }
  } catch (err) {
    console.warn("Menggunakan data cadangan hari libur lokal:", err);
  }

  return FALLBACK_HOLIDAYS.filter((h) => h.date.startsWith(String(year)));
}