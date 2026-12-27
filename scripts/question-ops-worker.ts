import { workerTick } from "../src/lib/questionOpsWorker";
import { prisma } from "../src/lib/prisma";

let stopping=false;
for(const signal of ["SIGTERM","SIGINT"] as const)process.on(signal,()=>{stopping=true;});
async function main(){
 console.info("[question-ops] worker started");
 // The web process can start serving as fast as it did before.
 while(!stopping){
  try{await workerTick();}catch(e){console.error("[question-ops] tick failed",e instanceof Error?e.name:"unknown");}
  if(!stopping)await new Promise(r=>setTimeout(r,15000));
 }
 await prisma.$disconnect();
}
void main().catch(()=>{console.error("[question-ops] worker stopped");process.exitCode=1;});
