const { spawn } = require("node:child_process");
const path = require("node:path");
const root=path.join(__dirname,"..");
let stopping=false,worker,restartTimer;
const web=spawn(process.execPath,[require.resolve("next/dist/bin/next"),"start",...process.argv.slice(2)],{cwd:root,stdio:"inherit",env:process.env});
function startWorker(){
 if(stopping)return;
 worker=spawn(process.execPath,["--import","tsx","scripts/question-ops-worker.ts"],{cwd:root,stdio:"inherit",env:process.env});
 worker.on("exit",(code,signal)=>{
  if(!stopping){console.error("[question-ops] worker exited",code,signal);restartTimer=setTimeout(startWorker,30000);}
 });
 worker.on("error",()=>console.error("[question-ops] could not launch worker"));
}
startWorker();
function stop(signal){
 stopping=true;clearTimeout(restartTimer);
 if(web.exitCode===null)web.kill(signal);
 if(worker&&worker.exitCode===null)worker.kill(signal);
}
for(const signal of ["SIGTERM","SIGINT"])process.on(signal,()=>{stop(signal);setTimeout(()=>process.exit(0),5000).unref();});
web.on("exit",(code)=>{stop("SIGTERM");process.exitCode=code??(stopping?0:1);setTimeout(()=>process.exit(process.exitCode),5000).unref();});
web.on("error",()=>{stop("SIGTERM");process.exit(1);});
