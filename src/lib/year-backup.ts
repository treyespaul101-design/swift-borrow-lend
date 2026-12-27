import type { Json } from "@/integrations/supabase/types";
/** Writes trusted snapshot data only. Never imports a user-supplied workbook. */
export async function buildYearBackup(snapshot: Json): Promise<Blob> {
  const XLSX = await import("xlsx");
  const wb = XLSX.utils.book_new();
  const data = snapshot && typeof snapshot === "object" && !Array.isArray(snapshot) ? snapshot : {};
  const append = (name: string, rows: unknown[]) => {
    const safe = rows.map(row => row && typeof row === "object" ? Object.fromEntries(Object.entries(row).map(([key, value]) =>
      [key, value && typeof value === "object" ? JSON.stringify(value) : value])) : { value: row });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(safe), name.slice(0, 31));
  };
  for (const [name, value] of Object.entries(data)) {
    if (Array.isArray(value)) append(name, value);
    else if (name === "history" && value && typeof value === "object") {
      for (const [table, rows] of Object.entries(value)) if (Array.isArray(rows)) append(`original_${table}`, rows);
    } else if (value && typeof value === "object") append(name, [value]);
  }
  append("fund_year", [{ year: data["year"], date: data["date"] }]);
  return new Blob([XLSX.write(wb, { type: "array", bookType: "xlsx" })], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}
export function downloadYearBackup(blob: Blob, year: number) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a"); a.href = url; a.download = `fund-year-${year}.xlsx`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
