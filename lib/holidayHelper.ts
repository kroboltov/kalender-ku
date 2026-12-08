import { HolidayItem } from "../app/types";

const FALLBACK_HOLIDAYS: HolidayItem[] = [
  { date: "2026-01-01", name: "Tahun Baru 2026 Masehi", isNational: true },
  { date: "2026-08-17", name: "Hari Kemerdekaan Republik Indonesia", isNational: true },
  { date: "2026-12-25", name: "Hari Raya Natal", isNational: true },
  { date: "2027-01-01", name: "Tahun Baru 2027 Masehi", isNational: true },
  { date: "2027-08-17", name: "Hari Kemerdekaan Republik Indonesia", isNational: true },
  { date: "2027-12-25", name: "Hari Raya Natal", isNational: true },
];

function normalizeDateStr(rawDate: unknown): string | null {
  if (!rawDate) return null;
  const str = String(rawDate).trim();
  const match = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!match) return null;
  const yyyy = match[1];
  const mm = match[2].padStart(2, "0");
  const dd = match[3].padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function extractItemsArray(json: unknown): any[] {
  if (Array.isArray(json)) return json;
  if (json && typeof json === "object") {
    const obj = json as Record<string, unknown>;
    if (Array.isArray(obj.data)) return obj.data;
    if (Array.isArray(obj.holidays)) return obj.holidays;
    if (Array.isArray(obj.results)) return obj.results;
  }
  return [];
}

function mapRawHolidays(rawItems: any[]): HolidayItem[] {
  return rawItems
    .map((item) => {
      const date = normalizeDateStr(
        item?.date ?? item?.holiday_date ?? item?.tanggal ?? item?.start_date
      );
      const name = String(
        item?.name ?? item?.holiday_name ?? item?.keterangan ?? item?.title ?? item?.summary ?? ""
      ).trim();

      if (!date || !name) return null;

      const typeValue = String(item?.type ?? "").toLowerCase().trim();
      const lowerName = name.toLowerCase();

      const isJointLeave =
        typeValue === "leave" ||
        typeValue === "joint_leave" ||
        typeValue === "cuti_bersama" ||
        Boolean(item?.is_cuti_bersama) ||
        Boolean(item?.isJointLeave) ||
        lowerName.includes("cuti bersama");

      const isNational =
        !isJointLeave &&
        (typeValue === "holiday" ||
          (typeof item?.isNational === "boolean"
            ? item.isNational
            : typeof item?.is_national === "boolean"
            ? item.is_national
            : true));

      return { date, name, isNational, isJointLeave };
    })
    .filter((x): x is HolidayItem => x !== null);
}

export async function fetchIndonesianHolidays(year: number): Promise<HolidayItem[]> {
  const localForYear = FALLBACK_HOLIDAYS.filter((h) => h.date.startsWith(`${year}-`));

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 6000);

    // Ambil semua 12 bulan untuk tahun terpilih dari tanggalmerah.upset.dev
    const months = Array.from({ length: 12 }, (_, idx) => idx + 1);
    const responses = await Promise.all(
      months.map(async (m) => {
        const res = await fetch(
          `https://tanggalmerah.upset.dev/api/holidays?year=${year}&month=${m}`,
          {
            signal: controller.signal,
            cache: "no-store",
          }
        );
        if (!res.ok) return [];
        const json = await res.json();
        return mapRawHolidays(extractItemsArray(json));
      })
    );

    clearTimeout(timeoutId);

    const combined = responses.flat();
    // Deduplikasi berdasarkan tanggal + nama libur
    const uniqueMap = new Map<string, HolidayItem>();
    for (const item of combined) {
      uniqueMap.set(`${item.date}|${item.name.toLowerCase()}`, item);
    }

    const result = Array.from(uniqueMap.values()).sort((a, b) =>
      a.date.localeCompare(b.date)
    );

    return result.length > 0 ? result : localForYear;
  } catch {
    return localForYear;
  }
}