import {timingSafeEqual} from 'node:crypto';
import {dispatchPush} from '@/lib/notifications/delivery';
export const dynamic='force-dynamic';
export async function POST(req:Request){
 const secret=process.env.PUSH_DISPATCH_SECRET,provided=req.headers.get('authorization')??'';
 if(!secret||secret.length<32||provided.length!==('Bearer '+secret).length||!timingSafeEqual(Buffer.from(provided),Buffer.from('Bearer '+secret)))return new Response('Unauthorized',{status:401});
 return Response.json(await dispatchPush());
}
