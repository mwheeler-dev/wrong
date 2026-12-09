import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { Action } from "@/components/SocialActions";
export const dynamic = "force-dynamic";
export default async function InvitePage({
  params,
}: {
  params: { token: string };
}) {
  const invite = await prisma.socialInvite.findUnique({
      where: { token: params.token },
    }),
    user = await getCurrentUser();
  const valid = invite && !invite.revoked && invite.expiresAt > new Date();
  const owner = valid
    ? await prisma.user.findUnique({
        where: { id: invite!.ownerId },
        select: { username: true },
      })
    : null;
  const next = encodeURIComponent(`/invite/${params.token}`);
  return (
    <div className="wrap py-12">
      <p className="label">Wrong. invitation</p>
      <div className="streak-card mt-4 p-6">
        <h1 className="display text-4xl">
          {valid
            ? "Reality needs a second opinion."
            : "This invitation is closed."}
        </h1>
        {valid ? (
          <>
            <p className="mt-4 break-all">
              @{owner?.username ?? "A player"} invited you to{" "}
              {invite!.kind === "TEAM"
                ? "join their team"
                : invite!.kind === "CHALLENGE"
                ? "make a call"
                : "be friends"}
              .
            </p>
            <p className="mt-3 text-sm text-paper/70">
              Calls stay concealed until you make your own. No extra Edge or
              extra daily questions.
            </p>
            <div className="mt-5">
              {user ? (
                <Action action="redeem" target={params.token}>
                  Accept invitation
                </Action>
              ) : (
                <>
                  <Link className="btn-accent" href={`/signup?next=${next}`}>
                    Create account
                  </Link>
                  <Link
                    className="btn-ghost ml-2 text-paper"
                    href={`/login?next=${next}`}
                  >
                    Sign in
                  </Link>
                </>
              )}
            </div>
          </>
        ) : (
          <p className="mt-4">Ask your friend for a fresh invitation.</p>
        )}
      </div>
    </div>
  );
}
