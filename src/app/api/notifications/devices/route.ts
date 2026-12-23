import {NextResponse} from 'next/server';
import {Prisma} from '@prisma/client';
import {prisma} from '@/lib/prisma';
import {getCurrentUser} from '@/lib/session';
import {hasSameOrigin} from '@/lib/requestOrigin';
import {pushConfigured} from '@/lib/notifications/config';
export async function GET(){const user=await getCurrentUser();const settings=user?await prisma.notificationSettings.findUnique({where:{userId:user.id}}):null;return NextResponse.json({configured:pushConfigured(),signedIn:!!user,pushEnabled:settings?.push===true});}
export async function POST(req:Request){
 if(!hasSameOrigin(req))return NextResponse.json({error:'Invalid origin.'},{status:403});
 const user=await getCurrentUser();if(!user)return NextResponse.json({error:'Sign in first.'},{status:401});
 if(!pushConfigured())return NextResponse.json({error:'Device notifications are not configured yet.'},{status:503});
 const body=await req.json().catch(()=>null),token=body?.token;
 if(typeof token!=='string'||token.length<40||token.length>4096||/\s/.test(token))return NextResponse.json({error:'Invalid device registration.'},{status:400});
 try{await prisma.$transaction(async tx=>{
   const current=await tx.pushDevice.findUnique({where:{token}});
   if(!current&&await tx.pushDevice.count({where:{userId:user.id,enabled:true}})>=10)throw Error('DEVICE_LIMIT');
   if(current?.userId===user.id&&current.sessionVersion===user.sessionVersion&&current.enabled&&Date.now()-+current.updatedAt<30000)return;
   await tx.pushDevice.upsert({where:{token},create:{token,userId:user.id,sessionVersion:user.sessionVersion},update:{userId:user.id,sessionVersion:user.sessionVersion,enabled:true}});
 },{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});return NextResponse.json({ok:true});}
 catch(error){if(error instanceof Error&&error.message==='DEVICE_LIMIT')return NextResponse.json({error:'Too many registered devices.'},{status:429});if(error instanceof Prisma.PrismaClientKnownRequestError&&error.code==='P2034')return NextResponse.json({error:'Registration changed. Please retry.'},{status:409});throw error;}
}
export async function DELETE(req:Request){
 if(!hasSameOrigin(req))return NextResponse.json({error:'Invalid origin.'},{status:403});
 const user=await getCurrentUser();if(!user)return NextResponse.json({error:'Sign in first.'},{status:401});
 const body=await req.json().catch(()=>null);if(typeof body?.token!=='string')return NextResponse.json({error:'Device token required.'},{status:400});
 await prisma.pushDevice.updateMany({where:{userId:user.id,token:body.token},data:{enabled:false}});return NextResponse.json({ok:true});
}
