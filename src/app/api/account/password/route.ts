import {NextResponse} from "next/server";
import {prisma} from "@/lib/prisma";
import {hashPassword,verifyPassword} from "@/lib/auth";
import {getCurrentUser,createSession} from "@/lib/session";
import {hasSameOrigin} from "@/lib/requestOrigin";
import {validNewPassword} from "@/lib/passwordReset";
export async function POST(req:Request){
 if(!hasSameOrigin(req))return NextResponse.json({error:"Forbidden"},{status:403});
 const user=await getCurrentUser();
 if(!user)return NextResponse.json({error:"Sign in again."},{status:401});
 const body=await req.json().catch(()=>null);
 if(typeof body?.current!=="string"||!validNewPassword(body?.password))return NextResponse.json({error:"Enter your current password and a new password of at least 8 characters (maximum 72 UTF-8 bytes)."},{status:400});
 const account=await prisma.user.findUnique({where:{id:user.id},select:{passwordHash:true}});
 if(!account||!await verifyPassword(body.current,account.passwordHash))return NextResponse.json({error:"Current password is incorrect."},{status:400});
 const passwordHash=await hashPassword(body.password);
 const success=await prisma.$transaction(async tx=>{
   const changed=await tx.user.updateMany({where:{id:user.id,passwordHash:account.passwordHash,sessionVersion:user.sessionVersion},data:{passwordHash,sessionVersion:{increment:1}}});
   if(!changed.count)return false;
   await tx.passwordReset.deleteMany({where:{userId:user.id}});
   return true;
 });
 if(!success)return NextResponse.json({error:"Account changed. Sign in again."},{status:409});
 await createSession(user.id);
 return NextResponse.json({ok:true});
}
