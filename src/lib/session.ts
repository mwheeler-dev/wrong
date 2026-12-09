import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { prisma } from "./prisma";
import { DEFAULT_TIMEZONE, resolveTimezone } from "./timezone";

const COOKIE_NAME = "wrong_session";
const ALG = "HS256";

function getSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    throw new Error("AUTH_SECRET environment variable is required");
  }
  return new TextEncoder().encode(secret);
}

export async function createSession(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({
    where: { id: userId },
    select: { sessionVersion: true },
  });
  const token = await new SignJWT({ sub: userId, v: user.sessionVersion })
    .setProtectedHeader({ alg: ALG })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(getSecret());

  cookies().set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export function clearSession() {
  // Mirror the attributes used in createSession() (except maxAge=0) so the
  // browser reliably evicts the existing cookie. In particular, in production
  // the original cookie was Secure; the clearing Set-Cookie must travel over
  // HTTPS to be accepted, which is the case behind Railway/Vercel.
  cookies().set(COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

// Read the user id from the signed cookie. JWT-only — does not check the DB.
// Internal helper; outside callers should prefer getCurrentUserId / getCurrentUser
// which also verify the user still exists in the database.
async function readJwtUserId(): Promise<{
  id: string;
  version: number;
} | null> {
  const token = cookies().get(COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, getSecret());
    if (typeof payload.sub !== "string") return null;
    return {
      id: payload.sub,
      version: typeof payload.v === "number" ? payload.v : 0,
    };
  } catch {
    return null;
  }
}

// Returns the full user record if the cookie is valid AND the user still exists
// in the database. Otherwise returns null — orphaned cookies (valid JWT, no row)
// are treated as logged-out.
export async function getCurrentUser() {
  const claims = await readJwtUserId();
  if (!claims) return null;
  const user = await prisma.user.findUnique({
    where: { id: claims.id },
    select: {
      id: true,
      sessionVersion: true,
      name: true,
      username: true,
      usernameChangedAt: true,
      playIntroStartedAt: true,
      email: true,
      createdAt: true,
      timezone: true,
    },
  });
  if (!user || user.sessionVersion !== claims.version) return null;
  return user;
}

export async function revokeSession() {
  const user = await getCurrentUser();
  if (user)
    await prisma.user.update({
      where: { id: user.id },
      data: { sessionVersion: { increment: 1 } },
    });
  clearSession();
}

/**
 * Resolves the user's IANA timezone, falling back to DEFAULT_TIMEZONE
 * (America/New_York) when the stored value is missing or invalid.
 */
export function getUserTimezone(
  user: { timezone?: string | null } | null | undefined
): string {
  if (!user) return DEFAULT_TIMEZONE;
  return resolveTimezone(user.timezone);
}

// Returns the user id only if the user exists in the database. Otherwise null.
// This is intentionally stricter than reading the cookie alone, so that an
// orphaned JWT (e.g. after a DB reset) does NOT count as a logged-in user.
export async function getCurrentUserId(): Promise<string | null> {
  const user = await getCurrentUser();
  return user?.id ?? null;
}

export function isAdmin(email?: string | null) {
  if (!email) return false;
  const adminEmail = process.env.ADMIN_EMAIL?.toLowerCase();
  return !!adminEmail && email.toLowerCase() === adminEmail;
}
