import {randomUUID} from 'node:crypto';
import {prisma} from '@/lib/prisma';
import {notificationCategory,notificationContent} from './content';
import {pushConfigured} from './config';
export type PushMessage={token:string;notification:{title:string;body:string};data:{notificationId:string;href:string};android:{priority:'normal';ttl:number;notification:{channelId:string;tag:string}}};
export type PushSender=(message:PushMessage)=>Promise<unknown>;
export function retryDelay(attempt:number){return Math.min(3600000,60000*2**Math.min(6,Math.max(0,attempt-1)));}
export function invalidPushToken(code:string){return ['messaging/registration-token-not-registered','messaging/invalid-registration-token'].includes(code);}
async function firebaseSender():Promise<PushSender>{
 const {getApps,initializeApp,cert}=await import('firebase-admin/app');const {getMessaging}=await import('firebase-admin/messaging');
 const app=getApps().find(a=>a.name==='wrong-push')??initializeApp({credential:cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON!))},'wrong-push');
 return message=>getMessaging(app).send(message);
}
export async function dispatchPush(send?:PushSender,now=new Date()){
 if(!send&&!pushConfigured())return {configured:false,sent:0};
 const sender=send??await firebaseSender();let sent=0;
 const owner=randomUUID();await prisma.pushDispatchLease.createMany({data:[{id:'dispatcher',owner:'',expiresAt:new Date(0)}],skipDuplicates:true});
 const lease=await prisma.pushDispatchLease.updateMany({where:{id:'dispatcher',expiresAt:{lte:now}},data:{owner,expiresAt:new Date(+now+300000)}});if(!lease.count)return {configured:true,sent:0,busy:true};
 try {
 // Claims expire if the process dies. FCM tags collapse transport retries on-device.
 await prisma.pushDelivery.updateMany({where:{status:'SENDING',availableAt:{lt:now}},data:{status:'PENDING'}});
 const jobs=await prisma.pushDelivery.findMany({where:{status:'PENDING',availableAt:{lte:now}},orderBy:{createdAt:'asc'},take:100,include:{notification:true,device:{include:{user:{select:{sessionVersion:true}},}}}});
 for(const job of jobs){
   const retained=await prisma.pushDispatchLease.updateMany({where:{id:'dispatcher',owner},data:{expiresAt:new Date(Date.now()+300000)}});if(!retained.count)break;
   const claimed=await prisma.pushDelivery.updateMany({where:{id:job.id,status:'PENDING',availableAt:{lte:now}},data:{status:'SENDING',availableAt:new Date(+now+120000),attempts:{increment:1}}});if(!claimed.count)continue;
   const [prefs,social,device]=await Promise.all([prisma.notificationSettings.findUnique({where:{userId:job.notification.userId}}),prisma.socialPreference.findUnique({where:{userId:job.notification.userId}}),prisma.pushDevice.findUnique({where:{id:job.deviceId},include:{user:{select:{sessionVersion:true}}}})]);
   const category=notificationCategory(job.notification.key);
   if(!device||!device.enabled||device.userId!==job.notification.userId||device.sessionVersion!==device.user.sessionVersion||!prefs?.push||!prefs.categories.includes(category)||social?.notifications===false||job.notification.readAt||+now-+job.notification.createdAt>86400000){await prisma.pushDelivery.update({where:{id:job.id},data:{status:'SKIPPED'}});continue;}
   // At most ten pushes per device/hour; existing nudge event limits also apply.
   if(await prisma.pushDelivery.count({where:{deviceId:device.id,status:'SENT',sentAt:{gte:new Date(+now-3600000)}}})>=10){await prisma.pushDelivery.update({where:{id:job.id},data:{status:'PENDING',availableAt:new Date(+now+3600000)}});continue;}
   const copy=notificationContent(job.notification.key,job.notification.title);
   try{await sender({token:device.token,notification:{title:copy.title,body:copy.body},data:{notificationId:job.notificationId,href:'/notifications/'+job.notificationId},android:{priority:'normal',ttl:86400000,notification:{channelId:'wrong-competition',tag:job.notificationId}}});await prisma.pushDelivery.update({where:{id:job.id},data:{status:'SENT',sentAt:new Date(),lastError:null}});sent++;}
   catch(error){const code=typeof error==='object'&&error&&'code' in error?String(error.code):'delivery-failed';if(invalidPushToken(code))await prisma.pushDevice.update({where:{id:device.id},data:{enabled:false}});const exhausted=job.attempts+1>=6;await prisma.pushDelivery.update({where:{id:job.id},data:{status:invalidPushToken(code)||exhausted?'FAILED':'PENDING',availableAt:new Date(+now+retryDelay(job.attempts+1)),lastError:code.slice(0,100)}});}
 }
 return {configured:true,sent};
 }finally{await prisma.pushDispatchLease.updateMany({where:{id:"dispatcher",owner},data:{expiresAt:new Date(0)}});}
}
