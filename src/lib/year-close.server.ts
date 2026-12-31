import { YEAR_CLOSE, FUND_START, type YearClose } from "./year-close";
export async function readCloses(sb: any): Promise<YearClose[]> {
  const { data, error } = await sb.from("activity_log").select("notes").eq("action", YEAR_CLOSE).order("created_at");
  if (error) throw new Error("Unable to load year records.");
  return (data ?? []).map((r: any) => JSON.parse(r.notes));
}
/** The latest start date saved since the last year close. */
export async function readStart(sb: any, after = ""): Promise<string> {
  let query = sb.from("activity_log").select("notes").eq("action", FUND_START);
  if (after) query = query.gt("created_at", after);
  const { data, error } = await query
    .order("created_at", { ascending: false }).limit(1);
  if (error) throw new Error("Unable to load the start date.");
  return data?.[0]?.notes ?? "";
}
