import {NextResponse} from 'next/server';
import {prisma} from '@/lib/prisma';
import {getCurrentUser} from '@/lib/session';
import {hasSameOrigin} from '@/lib/requestOrigin';
import {notificationCategories} from '@/lib/notifications/content';
export async function GET(){const user=await getCurrentUser();if(!user)return NextResponse.json({error:'Sign in first.'},{status:401});const row=await prisma.notificationSettings.findUnique({where:{userId:user.id}});return NextResponse.json(row??{push:false,categories:[...notificationCategories]});}
export async function PATCH(req:Request){
 if(!hasSameOrigin(req))return NextResponse.json({error:'Invalid origin.'},{status:403});const user=await getCurrentUser();if(!user)return NextResponse.json({error:'Sign in first.'},{status:401});
 const body=await req.json().catch(()=>null);
 if(!body||typeof body.push!=='boolean'||!Array.isArray(body.categories)||body.categories.length>notificationCategories.length||body.categories.some((x:unknown)=>!notificationCategories.includes(x as typeof notificationCategories[number])))return NextResponse.json({error:'Choose valid notification settings.'},{status:400});
 const data={push:body.push,categories:[...new Set(body.categories)] as string[]};
 await prisma.notificationSettings.upsert({where:{userId:user.id},create:{userId:user.id,...data},update:data});return NextResponse.json({ok:true});
}
