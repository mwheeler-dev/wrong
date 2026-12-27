export const USERNAME_HELP = "Use 8–24 letters, numbers, or underscores.";

export function normalizeUsername(value: unknown): string {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

export function isValidUsername(value: string): boolean {
  return /^[a-z0-9_]{8,24}$/.test(value);
}

/** A compact display-only label for legacy accounts that have not chosen a handle.
 * No name, email or raw database ID is exposed. Real handles remain unchanged.
 */
export function publicUsername(user: { id: string; username: string | null }): string {
  if (user.username) return user.username;
  let a = 2166136261, b = 0x9e3779b9;
  for (let i = 0; i < user.id.length; i++) {
    const c = user.id.charCodeAt(i);
    a = Math.imul(a ^ c, 16777619);
    b = Math.imul(b ^ c, 2246822519);
  }
  return "player_" + (a >>> 0).toString(36).padStart(7, "0").slice(0, 5) +
    (b >>> 0).toString(36).padStart(7, "0").slice(0, 5);
}

export const USERNAME_CHANGE_HOURS = 72;
export const USERNAME_CHANGE_COOLDOWN_MS = USERNAME_CHANGE_HOURS * 60 * 60 * 1000;

export function usernameChangeAvailableAt(changedAt: Date | null): Date | null {
  return changedAt ? new Date(changedAt.getTime() + USERNAME_CHANGE_COOLDOWN_MS) : null;
}
