import Link from "next/link";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/session";
import { Action } from "@/components/SocialActions";
import { UIIcon, type IconName } from "@/components/ApprovedUI";
export const dynamic = "force-dynamic";
export default async function Notifications() {
  const u = await getCurrentUser();
  if (!u) redirect("/login?next=/notifications");
  const rows = await prisma.socialNotification.findMany({
    where: { userId: u.id },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return (
    <div className="approved-ux ux-screen">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="ux-title !mb-0">Your notifications.</h1>
        <Action action="read">Mark all read</Action>
      </div>
      <div className="mt-4 space-y-2 rounded-2xl bg-[#eee] p-3">
        {rows.map((r) => {
          const icon: IconName = r.key.startsWith("challenge:")
            ? "swords"
            : r.key.startsWith("nudge:")
            ? "users"
            : r.key.startsWith("rank:")
            ? "crown"
            : r.key.startsWith("resolved:")
            ? "target"
            : "bell";
          const [title, ...context] = r.title.split(" · ");
          return (
            <Link
              key={r.id}
              href={r.href}
              className={`block rounded-2xl bg-white p-3 ${
                !r.readAt ? "ring-1 ring-accent" : ""
              }`}
            >
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-ink text-base font-extrabold text-accent">
                  W.
                </span>
                <p className="flex-1 text-xs font-bold">Wrong.</p>
                <time className="text-[11px] text-[#999]">
                  {r.createdAt.toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    timeZone: "UTC",
                  })}
                </time>
              </div>
              <div className="mt-3 flex items-start gap-2">
                <UIIcon
                  name={icon}
                  className="h-5 w-5 shrink-0 text-[#85af00]"
                />
                <div>
                  <p className="font-semibold">{title}</p>
                  {context.length > 0 && (
                    <p className="mt-2 text-xs text-muted">
                      {context.join(" · ")}
                    </p>
                  )}
                </div>
              </div>
            </Link>
          );
        })}
        {!rows.length && (
          <div className="ux-panel">
            <h2 className="text-lg">You’re all caught up.</h2>
            <p className="ux-sub my-3">
              Friend requests, challenges, and team nudges will arrive here.
            </p>
            <Link href="/friends" className="ux-button">
              Find friends
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
