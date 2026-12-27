// Device-local onboarding preference only; this never bypasses authentication,
// the server's daily start gate, score limits, or question timers.
export const PRACTICE_COOKIE = "wrong_practice_complete";
export function rememberPractice() {
  if (typeof document !== "undefined") {
    document.cookie = PRACTICE_COOKIE + "=1; Path=/; Max-Age=31536000; SameSite=Lax" +
      (location.protocol === "https:" ? "; Secure" : "");
  }
}
