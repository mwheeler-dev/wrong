import {prisma} from '@/lib/prisma';
import {getCurrentUser} from '@/lib/session';
import {eventDestination} from '@/lib/notifications/destination';
export async function GET(_req:Request,{params}:{params:{notificationId:string}}){
 const user=await getCurrentUser(), path='/notifications/'+encodeURIComponent(params.notificationId);
 if(!user)return new Response(null,{status:303,headers:{Location:'/login?next='+encodeURIComponent(path)}});
 const row=await prisma.socialNotification.findFirst({where:{id:params.notificationId,userId:user.id}});
 if(!row)return new Response('Notification unavailable.',{status:404});
 await prisma.socialNotification.updateMany({where:{id:row.id,userId:user.id,readAt:null},data:{readAt:new Date()}});
 return new Response(null,{status:303,headers:{Location:eventDestination(row.key,row.href)}});
}
