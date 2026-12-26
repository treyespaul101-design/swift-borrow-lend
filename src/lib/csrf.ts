/** True only for requests made by this app's own pages. */
export function isSameOrigin(headers: Headers, url: string): boolean {
  const site = headers.get("sec-fetch-site");
  if (site) return site === "same-origin" || site === "none";
  const origin = headers.get("origin");
  if (!origin) return false;
  try {
    const host = headers.get("x-forwarded-host") ?? headers.get("host") ?? new URL(url).host;
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
