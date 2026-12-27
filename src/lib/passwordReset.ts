import {createHash,randomBytes} from "node:crypto";
export const recoveryEnabled=()=>!!(process.env.RESEND_API_KEY && process.env.PASSWORD_RESET_FROM);
export const newResetToken=()=>randomBytes(32).toString("hex");
export const resetDigest=(token:string)=>createHash("sha256").update(token).digest("hex");
export const validNewPassword=(password:unknown):password is string=>typeof password==="string"&&password.length>=8&&Buffer.byteLength(password,"utf8")<=72;
export async function deliverReset(email:string,token:string){
  // The secret is in a fragment, never in the request URL or server access log.
  const link="https://www.wrong-app.com/reset-password#"+token;
  const result=await fetch("https://api.resend.com/emails",{method:"POST",headers:{Authorization:"Bearer "+process.env.RESEND_API_KEY,"Content-Type":"application/json"},body:JSON.stringify({from:process.env.PASSWORD_RESET_FROM,to:[email],subject:"Reset your Wrong. password",text:"Someone requested a password reset for your Wrong. account. This link expires in 30 minutes and can be used once.\n\n"+link+"\n\nIf this wasn't you, ignore this email."}),signal:AbortSignal.timeout(10000)});
  if(!result.ok)throw Error("Recovery delivery unavailable");
}
