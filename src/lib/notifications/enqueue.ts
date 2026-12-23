import {prisma} from "@/lib/prisma";
import {randomUUID} from "node:crypto";
import {notificationCategory} from "./content";
import {authoredCopy} from "@/lib/social/personality";
export async function notify(
  userId: string,
  key: string,
  title: string,
  href: string
) {
  const pref = await prisma.socialPreference.findUnique({ where: { userId } });
  if (pref?.notifications === false) return;
  const copy=key.startsWith('challenge:')?authoredCopy('Called Out',key):key.startsWith('rank:')?authoredCopy('Promotion Notice',key):key.startsWith('resolved:')?authoredCopy('Resolved Notice',key):'';
  if(copy)title+=' · '+copy;
  await prisma.$transaction(async tx=>{
    const settings=await tx.notificationSettings.findUnique({where:{userId}});
    if(settings&&!settings.categories.includes(notificationCategory(key)))return;
    const id=randomUUID();
    const created=await tx.socialNotification.createMany({data:[{id,userId,key,title,href}],skipDuplicates:true});
    if(!created.count||!settings?.push)return;
    const user=await tx.user.findUnique({where:{id:userId},select:{sessionVersion:true}});if(!user)return;
    const devices=await tx.pushDevice.findMany({where:{userId,enabled:true,sessionVersion:user.sessionVersion},select:{id:true}});
    if(devices.length)await tx.pushDelivery.createMany({data:devices.map(d=>({notificationId:id,deviceId:d.id})),skipDuplicates:true});
  });
}
