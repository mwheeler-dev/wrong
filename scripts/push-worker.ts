// Run as a separate Railway worker using the same DATABASE_URL and Firebase secret.
import {dispatchPush} from '../src/lib/notifications/delivery';
let stopped=false;process.on('SIGTERM',()=>{stopped=true});
async function main(){while(!stopped){try{const result=await dispatchPush();console.log(JSON.stringify({event:'push-dispatch',...result}));}catch{console.error('Push dispatch failed; retrying next interval.');}await new Promise(r=>setTimeout(r,30000));}

}
main().catch(()=>{process.exitCode=1});
