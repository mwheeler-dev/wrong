import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import {
  Action,
  PlayerSearch,
  InviteButton,
  PrivacySettings,
} from "@/components/SocialActions";
import { playerSummary, publicPlayer, friendIds } from "@/lib/social/data";
import { UIIcon, ProgressRing, EmptyPrompt } from "@/components/ApprovedUI";
import { AroundYou } from "@/components/AroundYou";
import { formatEdge } from "@/lib/edge";
export const dynamic = "force-dynamic";
export default async function FriendsPage({
  searchParams,
}: {
  searchParams: { tab?: string };
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/friends");
  const [relations, prefs, invites, ids] = await Promise.all([
    prisma.friendship.findMany({
      where: { OR: [{ a: user.id }, { b: user.id }] },
    }),
    prisma.socialPreference.findUnique({ where: { userId: user.id } }),
    prisma.socialInvite.findMany({
      where: {
        ownerId: user.id,
        revoked: false,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
    friendIds(user.id),
  ]);
  const players = await prisma.user.findMany({
      where: {
        id: { in: relations.map((r) => (r.a === user.id ? r.b : r.a)) },
      },
      select: publicPlayer,
    }),
    summaries = (await Promise.all(ids.map((id) => playerSummary(id)))).filter(
      (p) => p !== null
    ),
    requests = relations.filter((r) => r.status === "PENDING"),
    incoming = requests.filter((r) => r.requestedBy !== user.id),
    tab = ["requests", "find"].includes(searchParams.tab ?? "")
      ? searchParams.tab!
      : "friends";
  return (
    <div className="approved-ux ux-screen">
      <header className="flex items-center justify-between">
        <h1 className="ux-title !mb-0">
          Friends<span className="text-accent">.</span>
        </h1>
        <Link
          href="/friends?tab=find"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-accent"
          aria-label="Find friends"
        >
          <UIIcon name="users" />
        </Link>
      </header>
      <nav className={`ux-tabs mt-4 ${tab === "friends" ? "hidden" : ""}`} aria-label="Friends navigation">
        {[
          ["friends", "Friends"],
          [
            "requests",
            `Requests${incoming.length ? " · " + incoming.length : ""}`,
          ],
          ["find", "Find friends"],
        ].map(([t, label]) => (
          <Link
            key={t}
            className={tab === t ? "selected" : ""}
            href={`/friends?tab=${t}`}
          >
            {label}
          </Link>
        ))}
      </nav>
      {tab === "friends" && (
        <>
          <div className="friends-counts mt-4 grid grid-cols-2 gap-2">
            <div className="ux-dark"><UIIcon name="users" className="h-5 w-5 text-accent"/><p className="mt-3 text-3xl font-semibold">{summaries.length}</p><p className="mt-2 text-sm text-paper/80">Friends</p></div>
            <Link href="/friends?tab=requests" className="ux-feature lime"><UIIcon name="users" className="h-5 w-5"/><p className="mt-3 text-3xl font-semibold">{incoming.length}</p><p className="mt-2 text-sm">New requests</p></Link>
          </div>
          {!summaries.length && <EmptyPrompt kind="users" title="Recruit some questionable judgment." body="Find your friends and see whose judgment holds up." href="/friends?tab=find" label="Find friends"/>}
          <div className="mt-4 flex justify-between">
            <h2 className="text-lg">Your competition</h2>
            <p className="ux-sub">{summaries.length} friends</p>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {summaries.map((p) => (
              <article key={p!.id} className="ux-panel min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <Link
                    href={`/players/${p!.id}`}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent text-lg"
                  >
                    {p!.username.slice(0, 1).toUpperCase()}
                  </Link>
                  <details className="relative">
                    <summary
                      className="cursor-pointer p-2 text-muted"
                      aria-label={`Manage ${p!.username}`}
                    >
                      ···
                    </summary>
                    <div className="absolute right-0 z-10 min-w-36 rounded-xl border border-line bg-white p-2 shadow-lg">
                      <Action action="remove" target={p!.id}>
                        Remove friend
                      </Action>
                      <Action action="block" target={p!.id}>
                        Block
                      </Action>
                    </div>
                  </details>
                </div>
                <Link className="mt-2 block" href={`/players/${p!.id}`}>
                  <h3 className="break-all !text-[13px] !font-bold">
                    {p!.username}
                  </h3>
                  <p className="mt-4 text-2xl font-semibold">
                    {formatEdge(p!.weekEdge)}
                  </p>
                  <p className="mt-1 ux-sub">Weekly Edge</p>
                </Link>
                <hr className="ux-divider !my-4" />
                <div className="flex justify-between gap-2 text-sm font-semibold">
                  <span className="flex items-center gap-1">
                    <UIIcon name="flame" className="h-4 w-4 text-[#88b400]" />
                    {p!.currentStreak}
                  </span>
                  <span>{p!.accuracy === null ? "—" : p!.accuracy + "%"}</span>
                </div>
                <div className="mt-2 flex justify-between text-xs text-muted"><span>Streak</span><span>Accuracy</span></div>
                <div className="mt-3 h-1 rounded-full bg-[#eee]">
                  <div
                    className="h-full rounded-full bg-accent"
                    style={{ width: (p!.accuracy ?? 0) + "%" }}
                  />
                </div>
                <Link
                  className="mt-3 block text-xs font-semibold underline"
                  href={`/rivalries/${p!.id}`}
                >
                  Your rivalry
                </Link>
              </article>
            ))}
          </div>
          {summaries.length > 0 && <details className="mt-4"><summary className="cursor-pointer text-sm font-semibold">Today’s participation · {summaries.filter(p=>p!.todayCount>0).length}/{summaries.length} played</summary><div className="mt-4 grid grid-cols-4 gap-3">{summaries.slice(0,8).map(p=><ProgressRing key={p!.id} label={p!.username} count={p!.todayCount} href={`/players/${p!.id}`}/>)}</div></details>}
          {incoming.length > 0 && (
            <Link
              href="/friends?tab=requests"
              className="ux-dark mt-3 flex items-center justify-between gap-3"
            >
              <p className="font-bold">{incoming.length} friend requests</p>
              <span className="rounded-full bg-accent p-2 text-xs font-bold text-ink">
                View
              </span>
            </Link>
          )}
          <div className="ux-dark mt-4">
            <h2 className="text-lg">Know someone who knows everything?</h2>
            <p className="my-3 text-xs">Put their judgment to the test.</p>
            <InviteButton />
          </div>
          <AroundYou userId={user.id} />
          <div className="mt-5 flex gap-2">
            <Link className="ux-button outline" href="/rivalries">
              Rivalries
            </Link>
            <Link className="ux-button dark" href="/challenges">
              Challenges
            </Link>
          </div>
        </>
      )}
      {tab === "find" && (
        <div className="mt-4">
          <PlayerSearch />
          <div className="mt-4">
            <InviteButton />
          </div>
        </div>
      )}
      {tab === "requests" && (
        <div className="mt-4 space-y-3">
          {requests.map((r) => {
            const id = r.a === user.id ? r.b : r.a,
              p = players.find((p) => p.id === id),
              received = r.requestedBy !== user.id;
            return (
              <div className="ux-panel" key={r.id}>
                <p className="font-bold break-all">
                  @{p?.username ?? "player"}
                </p>
                <p className="ux-sub mt-2">
                  {received ? "Wants to be friends" : "Request sent"}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  {received ? (
                    <>
                      <Action action="accept" target={id}>
                        Accept
                      </Action>
                      <Action action="decline" target={id}>
                        Decline
                      </Action>
                    </>
                  ) : (
                    <Action action="cancel" target={id}>
                      Cancel request
                    </Action>
                  )}
                </div>
              </div>
            );
          })}
          {!requests.length && (
            <p className="ux-panel">
              No pending requests. Invite someone whose judgment you want to
              test.
            </p>
          )}
        </div>
      )}
      <PrivacySettings initial={prefs} />
      {relations
        .filter((r) => r.status === "BLOCKED" && r.requestedBy === user.id)
        .map((r) => (
          <div className="ux-panel mt-3" key={r.id}>
            <p>Blocked player</p>
            <Action action="unblock" target={r.a === user.id ? r.b : r.a}>
              Unblock
            </Action>
          </div>
        ))}
      {invites.length > 0 && (
        <details className="ux-panel mt-4">
          <summary className="cursor-pointer">Active invitations</summary>
          {invites.map((i) => (
            <div
              key={i.id}
              className="flex flex-wrap items-center justify-between gap-2 py-2"
            >
              <Link className="underline" href={`/invite/${i.token}`}>
                {i.kind.toLowerCase()} · expires{" "}
                {i.expiresAt.toLocaleDateString("en-US", { timeZone: "UTC" })}
              </Link>
              <Action action="revoke" target={i.id}>
                Revoke
              </Action>
            </div>
          ))}
        </details>
      )}
    </div>
  );
}
