// Only run from the disposable integration database harness. Transport is injected,
// so this verifies real DB delivery state without sending external notifications.
import assert from 'node:assert/strict';
import {hashPassword} from '../src/lib/auth';
import {SignJWT} from 'jose';
import {prisma} from '../src/lib/prisma';
import {notify} from '../src/lib/notifications/enqueue';
import {dispatchPush,retryDelay} from '../src/lib/notifications/delivery';
if(new URL(process.env.DATABASE_URL!).pathname!='/wrong_test')throw Error('Disposable database required.');
let checks=0;const ok=(v:unknown)=>{assert(v);checks++};
async function main(){
 const u=await prisma.user.create({data:{name:'PRIVATE NOTIFICATION QA',username:'qa_delivery',email:'delivery@example.test',passwordHash:'unused'}});
 await prisma.notificationSettings.create({data:{userId:u.id,push:true,categories:['challenge','results']}});
 const device=await prisma.pushDevice.create({data:{userId:u.id,sessionVersion:0,token:'QA_ONLY_TOKEN_'+u.id}});
 await Promise.all(Array.from({length:4},()=>notify(u.id,'challenge:queue-qa','You’ve been called out. · A friend thinks they know better.','/challenges#challenge-queue-qa')));
 ok(await prisma.socialNotification.count({where:{userId:u.id}})===1);ok(await prisma.pushDelivery.count({where:{deviceId:device.id}})===1);
 let sends=0;const sent=await dispatchPush(async msg=>{sends++;ok(msg.data.href.startsWith('/notifications/'));ok(msg.notification.title==='You’ve been called out.');});ok(sent.sent===1);ok(sends===1);
 await dispatchPush(async()=>{sends++});ok(sends===1);
 await notify(u.id,'rank:blocked','Promotion.','/dashboard');ok(await prisma.socialNotification.count({where:{userId:u.id,key:'rank:blocked'}})===0);
 await notify(u.id,'resolved:retry','Reality has spoken. · One result.','/dashboard/resolved');
 await dispatchPush(async()=>{throw Object.assign(Error(),{code:'messaging/server-unavailable'})});
 const retry=await prisma.pushDelivery.findFirstOrThrow({where:{deviceId:device.id,status:'PENDING'}});ok(retry.attempts===1);ok(+retry.availableAt>Date.now());ok(retry.lastError==='messaging/server-unavailable');ok(retryDelay(1)===60000&&retryDelay(5)===960000);
 await prisma.pushDelivery.update({where:{id:retry.id},data:{availableAt:new Date(0)}});
 await dispatchPush(async()=>{throw Object.assign(Error(),{code:'messaging/registration-token-not-registered'})});ok(!(await prisma.pushDevice.findUniqueOrThrow({where:{id:device.id}})).enabled);ok((await prisma.pushDelivery.findUniqueOrThrow({where:{id:retry.id}})).status==='FAILED');
 await prisma.pushDevice.update({where:{id:device.id},data:{enabled:true}});
 await notify(u.id,'challenge:revoked','You’ve been called out.','/challenges');await prisma.user.update({where:{id:u.id},data:{sessionVersion:1}});
 await dispatchPush(async()=>{throw Error('Revoked session must never send')});ok(await prisma.pushDelivery.count({where:{deviceId:device.id,status:'SKIPPED'}})===1);
 await prisma.pushDevice.update({where:{id:device.id},data:{sessionVersion:1}});await notify(u.id,'challenge:optout','You’ve been called out.','/challenges');await prisma.notificationSettings.update({where:{userId:u.id},data:{push:false}});await dispatchPush(async()=>{throw Error('Opt-out must never send')});ok(await prisma.pushDelivery.count({where:{deviceId:device.id,status:'SKIPPED'}})===2);
 await prisma.notificationSettings.update({where:{userId:u.id},data:{push:true}});await notify(u.id,'challenge:parallel','You’ve been called out.','/challenges');let parallel=0;await Promise.all([dispatchPush(async()=>{parallel++;await new Promise(r=>setTimeout(r,25))}),dispatchPush(async()=>{parallel++})]);ok(parallel===1);

 const password='QA-local-session-only-15!';await prisma.user.update({where:{id:u.id},data:{passwordHash:await hashPassword(password)}});
 const login=await fetch('http://127.0.0.1:3100/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:u.email,password})});ok(login.status===200);
 const setCookie=login.headers.get('set-cookie')??'',session=setCookie.split(';')[0];ok(/HttpOnly/i.test(setCookie));ok(/Secure/i.test(setCookie));ok(/Max-Age=2592000/i.test(setCookie));
 ok((await fetch('http://127.0.0.1:3100/api/social',{headers:{cookie:session}})).status===200);
 const wrong=await fetch('http://127.0.0.1:3100/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:u.email,password:'wrong-qa-only'})});ok(wrong.status===401);
 const {chromium}=await import('@playwright/test');const portable=(await import('@sparticuz/chromium')).default;
 const browser=await chromium.launch({headless:true,executablePath:await portable.executablePath(),args:portable.args});
 try{
  const destination=await prisma.socialNotification.create({data:{userId:u.id,key:'qa-auth-return:'+u.id,title:'Your week has receipts.',href:'/recap'}});
  const context=await browser.newContext({viewport:{width:390,height:844}});const page=await context.newPage();page.setDefaultTimeout(30000);page.setDefaultNavigationTimeout(90000);
  await page.goto('http://127.0.0.1:3100/notifications/'+destination.id);ok(page.url().includes('/login?next='));
  await page.getByLabel('Email',{exact:true}).fill(u.email);await page.getByLabel('Password',{exact:true}).fill(password);await page.getByRole('button',{name:'Sign in',exact:true}).click();await page.waitForURL('**/recap');ok(true);
  ok(!!(await prisma.socialNotification.findUniqueOrThrow({where:{id:destination.id}})).readAt);await page.reload();ok(page.url().endsWith('/recap'));
  const storage=await context.storageState();await context.close();const reopened=await browser.newContext({storageState:storage});const reopenedPage=await reopened.newPage();await reopenedPage.goto('http://127.0.0.1:3100/notifications');ok(reopenedPage.url().endsWith('/notifications'));await reopened.close();
 }finally{await browser.close()}
 const logout=await fetch('http://127.0.0.1:3100/api/auth/logout',{method:'POST',headers:{cookie:session},redirect:'manual'});ok(logout.status===303);ok((await fetch('http://127.0.0.1:3100/api/social',{headers:{cookie:session}})).status===401);
 const expired=await new SignJWT({sub:u.id,v:2}).setProtectedHeader({alg:'HS256'}).setIssuedAt().setExpirationTime(Math.floor(Date.now()/1000)-60).sign(new TextEncoder().encode(process.env.AUTH_SECRET!));ok((await fetch('http://127.0.0.1:3100/api/social',{headers:{cookie:'wrong_session='+expired}})).status===401);
 await prisma.socialNotification.deleteMany({where:{userId:u.id}});await prisma.user.delete({where:{id:u.id}});ok(await prisma.pushDevice.count({where:{userId:u.id}})===0);ok(await prisma.pushDelivery.count({where:{deviceId:device.id}})===0);
 console.log(`PASS ${checks} durable notification delivery checks (injected transport, real disposable DB)`);
}
main().finally(()=>prisma.$disconnect());
