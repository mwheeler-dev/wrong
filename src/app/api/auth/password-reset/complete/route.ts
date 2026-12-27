import {NextResponse} from "next/server";
import {prisma} from "@/lib/prisma";
import {hashPassword} from "@/lib/auth";
import {clearSession} from "@/lib/session";
import {hasSameOrigin} from "@/lib/requestOrigin";
import {resetDigest,validNewPassword} from "@/lib/passwordReset";
export const runtime="nodejs";
export async function POST(req:Request){
 if(!hasSameOrigin(req))return NextResponse.json({error:"Forbidden"},{status:403});
 const body=await req.json().catch(()=>null);
 const token=body?.token,password=body?.password;
 const invalid=()=>NextResponse.json({error:"That link has expired or was already used. Request a new link."},{status:400});
 if(typeof token!=="string"||!/^[a-f0-9]{64}$/.test(token))return invalid();
 if(!validNewPassword(password))return NextResponse.json({error:"Use at least 8 characters (maximum 72 UTF-8 bytes)."},{status:400});
 const tokenDigest=resetDigest(token);
 const reset=await prisma.passwordReset.findUnique({where:{tokenDigest},select:{userId:true,expiresAt:true}});
 if(!reset||reset.expiresAt<=new Date())return invalid();
 const passwordHash=await hashPassword(password);
 const changed=await prisma.$transaction(async tx=>{
   const consumed=await tx.passwordReset.deleteMany({where:{tokenDigest,expiresAt:{gt:new Date()}}});
   if(!consumed.count)return false;
   await tx.user.update({where:{id:reset.userId},data:{passwordHash,sessionVersion:{increment:1}}});
   return true;
 });
 if(!changed)return invalid();
 clearSession();
 return NextResponse.json({ok:true});
}
