import {NextResponse} from "next/server";
import {prisma} from "@/lib/prisma";
import {isValidEmail} from "@/lib/auth";
import {hasSameOrigin} from "@/lib/requestOrigin";
import {deliverReset,newResetToken,recoveryEnabled,resetDigest} from "@/lib/passwordReset";
export const runtime="nodejs";
const generic=()=>NextResponse.json({ok:true},{headers:{"Cache-Control":"no-store"}});
// Per-replica global budget plus a database-enforced per-account cooldown.
let windowStart=0, attempts=0;
export async function POST(req:Request){
 if(!hasSameOrigin(req))return NextResponse.json({error:"Forbidden"},{status:403});
 if(!recoveryEnabled())return NextResponse.json({error:"Email recovery isn't connected yet. Contact support."},{status:503});
 const now=new Date();
 if(+now-windowStart>=60000){windowStart=+now;attempts=0;}
 if(++attempts>30)return generic();
 const body=await req.json().catch(()=>null);
 const email=typeof body?.email==="string"?body.email.trim().toLowerCase():"";
 if(email.length>254||!isValidEmail(email))return generic();
 const user=await prisma.user.findUnique({where:{email},select:{id:true,email:true}});
 if(!user)return generic();
 const token=newResetToken(),tokenDigest=resetDigest(token);
 const data={tokenDigest,requestedAt:now,expiresAt:new Date(+now+30*60000)};
 // First request wins, otherwise replace only a sufficiently old record.
 const created=await prisma.passwordReset.createMany({data:[{userId:user.id,...data}],skipDuplicates:true});
 if(!created.count){
   const updated=await prisma.passwordReset.updateMany({where:{userId:user.id,requestedAt:{lt:new Date(+now-5*60000)}},data});
   if(!updated.count)return generic();
 }
 try{await deliverReset(user.email,token);}catch{console.error("[password-reset] delivery failed");}
 return generic();
}
