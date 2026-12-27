"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
const items = [
 {label:"Home",href:"/",path:"M3 10 12 3l9 7v11h-6v-7H9v7H3z"},
 {label:"Play",href:"/play",path:"M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20 M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10 M12 11v2"},
 {label:"Boards",href:"/leaderboards",path:"M4 20V11h4v9 M10 20V4h4v16 M16 20V8h4v12"},
 {label:"Leagues",href:"/leagues",path:"M7 3h10v8a5 5 0 0 1-10 0z M7 5H3v3a4 4 0 0 0 4 4 M17 5h4v3a4 4 0 0 1-4 4 M12 16v5 M7 21h10"},
 {label:"You",href:"/dashboard",path:"M12 3a4 4 0 1 0 0 8 4 4 0 0 0 0-8 M4 21v-2a8 8 0 0 1 16 0v2"}
];
export function BottomNav(){const pathname=usePathname();return <nav aria-label="Primary navigation" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white" style={{paddingBottom:"env(safe-area-inset-bottom, 0px)"}}><div className="mx-auto flex max-w-3xl justify-between px-2 py-2">{items.map(item=>{const active=item.href==="/"?pathname==="/":pathname===item.href||pathname.startsWith(item.href+"/");return <Link key={item.href} href={item.href} prefetch={false} onClick={e=>{if(pathname==="/play/round" && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey){e.preventDefault();window.location.assign(item.href)}}} aria-current={active?"page":undefined} className="flex min-h-[48px] min-w-0 flex-1 flex-col items-center justify-center gap-1 text-xs text-ink"><span className={`rounded-xl px-3 py-1.5 ${active?"bg-accent":"bg-white"}`}><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={item.path}/></svg></span><span className={active?"font-bold":"font-medium"}>{item.label}</span></Link>})}</div></nav>}
