/** Return only to a same-origin app route. Repair old, duplicated auth links. */
export function authReturnPath(value: string | null | undefined): string {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//") || /[\\\x00-\x20]/.test(value)) return "/play";
  // Previous auth links appended ?next= twice. Strip the duplicate suffix only
  // when it repeats the entire preceding destination.
  let path = value;
  for (let i = 0; i < 4; i++) {
    const duplicate = path.lastIndexOf("?next=");
    if (duplicate < 0) break;
    const original = path.slice(0, duplicate);
    try {
      if (decodeURIComponent(path.slice(duplicate + 6)) !== original) break;
      path = original;
    } catch { break; }
  }
  try {
    const parsed = new URL(path, "https://wrong.invalid");
    if (parsed.origin !== "https://wrong.invalid" || ["/login", "/signup"].includes(parsed.pathname)) return "/play";
    return parsed.pathname + parsed.search + parsed.hash;
  } catch { return "/play"; }
}
export function authHref(mode: "login" | "signup", destination?: string | null): string {
  return "/" + mode + (destination ? "?next=" + encodeURIComponent(authReturnPath(destination)) : "");
}
