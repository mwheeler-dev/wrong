import {ExperienceEmpty} from '@/components/ExperienceEmpty';
import Link from 'next/link';
import {redirect} from 'next/navigation';
import {prisma} from '@/lib/prisma';
import {getCurrentUser} from '@/lib/session';
import {Action} from '@/components/SocialActions';
import {UIIcon,type IconName} from '@/components/ApprovedUI';
import {notificationContent,relativeTime} from '@/lib/notifications/content';
import {NotificationControls} from '@/components/NotificationControls';
export const dynamic='force-dynamic';
export default async function Notifications(){
 const u=await getCurrentUser();if(!u)redirect('/login?next=/notifications');
 const rows=await prisma.socialNotification.findMany({where:{userId:u.id},orderBy:{createdAt:'desc'},take:100});
 const icons:Record<string,IconName>={challenge:'swords',squad:'bell',results:'target',achievement:'crown',social:'users',weekly:'chart',streak:'flame'};
 return <div className="approved-ux ux-screen"><section className="notification-inbox"><header><h1>Inbox.</h1>{rows.some(r=>!r.readAt)&&<Action action="read" buttonClass="min-h-11 rounded-full bg-[#303030] px-4 py-2 text-paper text-sm">Mark all read</Action>}</header>{rows.map(r=>{const copy=notificationContent(r.key,r.title);return <article key={r.id} className={`inbox-event ${r.readAt?'is-read':'is-unread'}`}><span className="inbox-icon"><UIIcon name={icons[copy.category]}/></span><div><div className="inbox-title"><h2>{copy.title}</h2><time dateTime={r.createdAt.toISOString()} title={r.createdAt.toISOString()}>{relativeTime(r.createdAt)}</time></div>{copy.body&&<p>{copy.body}</p>}<Link href={'/notifications/'+r.id} aria-label={copy.action+': '+copy.title}>{copy.action}</Link>{!r.readAt&&<span className="sr-only">Unread</span>}</div></article>})}{!rows.length&&<ExperienceEmpty kind="notifications"/>}</section><NotificationControls/></div>;
}
