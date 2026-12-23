// Actual-interface capture from the disposable integration database only.
// Run after test-social.mjs has exited, with WRONG_CAPTURE_QA=true.
import {spawn} from 'node:child_process';
import {readdirSync,statSync,existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {userInfo} from 'node:os';
import {setTimeout as delay} from 'node:timers/promises';
import {PrismaClient} from '@prisma/client';
import {SignJWT} from 'jose';
import {chromium} from '@playwright/test';
import portable from '@sparticuz/chromium';
if(process.env.WRONG_CAPTURE_QA!=='true')throw Error('Explicit disposable QA capture required.');
const dir=readdirSync('.qa').filter(x=>/^social-db-\d+-\d+$/.test(x)).sort((a,b)=>statSync('.qa/'+b).mtimeMs-statSync('.qa/'+a).mtimeMs)[0];
if(!dir||existsSync('.qa/'+dir+'/postmaster.pid'))throw Error('QA database is unavailable or still in use.');
const env={...process.env,DATABASE_URL:`postgresql://${userInfo().username}@127.0.0.1:55434/wrong_test`,AUTH_SECRET:'isolated-test-secret-only-not-production'};
const db=spawn(`node_modules/@embedded-postgres/${process.platform}-${process.arch}/native/bin/postgres`,['-D','.qa/'+dir,'-p','55434','-k','','-h','127.0.0.1'],{env,stdio:'ignore'});
let app,browser,prisma;
const output='docs/release/wg15-16/store';mkdirSync(output,{recursive:true});mkdirSync('.qa/store-raw',{recursive:true});
try{
 await delay(1000);prisma=new PrismaClient({datasources:{db:{url:env.DATABASE_URL}}});
 const player=await prisma.user.findUniqueOrThrow({where:{username:'qa_player_one'}}),friend=await prisma.user.findUniqueOrThrow({where:{username:'qa_player_two'}}),evidence=await prisma.user.findUniqueOrThrow({where:{username:'qa_calibration'}}),captain=await prisma.user.findUniqueOrThrow({where:{username:'qa_squad_0'}}),team=await prisma.team.findFirstOrThrow({where:{ownerId:captain.id}});
 app=spawn('node',['node_modules/next/dist/bin/next','start','-p','3100'],{env,stdio:'ignore'});
 for(let i=0;i<100;i++){try{if((await fetch('http://127.0.0.1:3100/about')).ok)break;}catch{}await delay(300);}
 browser=await chromium.launch({headless:true,executablePath:await portable.executablePath(),args:portable.args});
 const shots=[
 ['01-daily','Reality keeps score.','Your judgment. Your confidence. Your call.','/',player],
 ['02-gameplay','Put it on the record.','YES or NO. Choose your confidence. Lock it in.','/play/round',player],
 ['03-boards','Who’s got the Edge?','Compete for the lead. Keep the receipts.','/leaderboards',player],
 ['04-edge-race','Watch the lead change.','Follow the Edge Race. Every settled call counts.','/leaderboards?view=race',player],
 ['05-friends','Settle the argument.','Find your people. Challenge their judgment.','/friends',captain],
 ['06-rivalries','Unfinished business.','Build a rivalry with a record that remembers.','/rivalries/'+friend.id,player],
 ['07-squads','Assemble.','One squad. A shared competitive record.','/teams/'+team.id,captain],
 ['08-calibration','How well do you know yourself?','See where confidence matches reality.','/dashboard/calibration',evidence],
 ['09-distinctions','Earn your reputation.','Six competitive distinctions. A record worth building.','/distinctions',evidence],
 ['10-share-studio','Send the receipts.','Share Studio. Your week in judgment.','/recap',evidence],
 ];
 const manifest=[];
 const renderJobs=[];
 for(const [name,title,subtitle,path,user] of shots){
  const context=await browser.newContext({viewport:{width:390,height:844},deviceScaleFactor:2,reducedMotion:'reduce'});
  const token=await new SignJWT({sub:user.id,v:user.sessionVersion??0}).setProtectedHeader({alg:'HS256'}).setIssuedAt().setExpirationTime('1h').sign(new TextEncoder().encode(env.AUTH_SECRET));
  await context.addCookies([{name:'wrong_session',value:token,domain:'127.0.0.1',path:'/'}]);const page=await context.newPage();page.setDefaultNavigationTimeout(90000);await page.goto('http://127.0.0.1:3100'+path);
  if(name==='02-gameplay'){await page.getByRole('button',{name:'YES',exact:true}).click();await page.getByRole('button',{name:/^80%/}).click();await page.getByRole('button',{name:'Lock It In',exact:true}).waitFor();}
  if(name==='10-share-studio')await page.getByRole('button',{name:'Share record',exact:true}).first().click();
  await page.screenshot({path:'.qa/store-raw/'+name+'.png',animations:'disabled'});await context.close();
  renderJobs.push({name,title,subtitle});manifest.push({file:name+'.png',title,subtitle,width:1080,height:1920,route:path,source:'Actual rendered disposable QA interface',alt:title+' '+subtitle});console.log('Captured',name);
 }
 await browser.close();browser=await chromium.launch({headless:true,executablePath:await portable.executablePath(),args:portable.args});
 for(const {name,title,subtitle} of renderJobs){
  const data=readFileSync('.qa/store-raw/'+name+'.png').toString('base64');
  const poster=await browser.newPage({viewport:{width:1080,height:1920},deviceScaleFactor:1});
  const lime=Number(name.slice(0,2))%2===0,bg=lime?'#B8F000':'#0A0A0A',fg=lime?'#0A0A0A':'#FAFAFA';
  await poster.setContent(`<html><head><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;background:${bg};color:${fg};font-family:Arial,sans-serif;width:1080px;height:1920px;overflow:hidden}header{position:absolute;left:80px;right:80px;top:72px}h1{font-size:76px;line-height:1.04;letter-spacing:-2px;margin:0;font-weight:800;max-width:920px}p{font-size:30px;line-height:1.3;margin-top:28px;max-width:890px}.screen{position:absolute;top:440px;left:215px;width:650px;height:1407px;border:7px solid ${lime?'#0A0A0A':'#B8F000'};border-radius:32px;overflow:hidden;background:#FAFAFA}.screen img{display:block;width:100%;height:100%;object-fit:contain}footer{position:absolute;left:80px;bottom:24px;font-weight:800;font-size:26px}</style></head><body><header><h1>${title}</h1><p>${subtitle}</p></header><div class="screen"><img src="data:image/png;base64,${data}"></div><footer>Wrong.</footer></body></html>`);
  await poster.locator('img').evaluate(img=>img.decode());
  await poster.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  await poster.screenshot({path:output+'/'+name+'.png'});await poster.close();console.log('Framed',name);
 }
 writeFileSync(output+'/manifest.json',JSON.stringify(manifest,null,2));
 writeFileSync(output+'/README.md','# Actual-interface promotional drafts\n\nTen individual 1080 × 1920 PNGs, captured from implemented application routes and framed in Wrong. ink/lime. UI pixels are actual browser renders; no generated UI or invented functionality. The source is the isolated integration database, so player handles and statistics are QA fixtures, not production activity. Nothing has been uploaded to a public store. Owner review is required before listing publication.\n\nSuggested Google Play phone shortlist (eight): 01, 02, 03, 05, 06, 07, 08, 10. The Edge Race and distinctions alternates remain individually available. Retain the raw source captures in the local QA run for verification. See manifest.json for dimensions, source routes and alt text.\n');
 console.log('PASS ten separate actual-interface promotional drafts');
}finally{await browser?.close();await prisma?.$disconnect();app?.kill('SIGTERM');db.kill('SIGTERM');await delay(500);}
