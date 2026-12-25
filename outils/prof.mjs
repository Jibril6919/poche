import fs from 'fs';import {programmes,liens} from './corpus.mjs';import {C,L} from './flags.mjs';
const real=WebAssembly.instantiate;let insts=[];
WebAssembly.instantiate=async(m,i)=>{const r=await real(m,i);if(r.exports&&r.exports.__write_profile)insts.push(r);return r};
const {runClang}=await import('./prof/eng/bundle.js');let n=0,seen=0;const merged=[];
function dump(){for(const i of insts){const mem=i.exports.memory;const base=mem.buffer.byteLength;mem.grow(32);const len=i.exports.__write_profile(base,32*65536);const b=new Uint8Array(mem.buffer,base,len).slice();const dv=new DataView(b.buffer);if(!merged.length){merged.push(b)}else{const o=new DataView(merged[0].buffer);for(let p=8;p<len;p+=4){const x=dv.getUint32(p,true);if(x&&!o.getUint32(p,true))o.setUint32(p,x,true)}}}insts=[];}
const q={stderr:()=>{},fetchProgress:()=>{}};
async function run(args,f){try{return await runClang(args,f,q)}catch(e){return null}finally{dump();n++}}
for(const [k,s] of programmes.entries()){const src={'a.cpp':s,'b.h':'#ifndef B\n#define B\nint z();\n#endif\n'};const r=await run(['clang++',...C,'-c','a.cpp','-o','a.o'],src);if(r&&r['a.o']&&s.includes('main('))await run(['clang++','a.o',...L,'-o','a.wasm'],{'a.o':r['a.o']});if(k%10==0){const d=new DataView(merged[0].buffer);let c=0;for(let p=8;p<merged[0].length;p+=4)if(d.getUint32(p,true))c++;console.log(k,c,(merged[0].length-8)/4)}}
for(const l of liens){const fx={};const o=[];for(const [i,s] of l.entries()){const r=await run(['clang++',...C,'-c','m'+i+'.cpp','-o','m'+i+'.o'],{['m'+i+'.cpp']:s});fx['m'+i+'.o']=r['m'+i+'.o'];o.push('m'+i+'.o')}await run(['clang++',...o,...L,'-o','a.wasm'],fx)}
await run(['clang++',...C,'-Wextra','-g','-O2','-c','a.cpp','-o','a.o'],{'a.cpp':programmes[9]});
await run(['clang++',...C,'-ansi','-pedantic','-c','a.cpp','-o','a.o'],{'a.cpp':programmes[9]});
await run(['clang++','-std=c++20',...C.slice(1),'-c','a.cpp','-o','a.o'],{'a.cpp':programmes[12]});
await run(['clang++','-std=c++11',...C.slice(1),'-c','a.cpp','-o','a.o'],{'a.cpp':programmes[9]});
await run(['clang','-c','a.c','-o','a.o'],{'a.c':programmes[8]});
const d=new DataView(merged[0].buffer);let c=0;for(let p=8;p<merged[0].length;p+=4)if(d.getUint32(p,true))c++;console.log('fin',n,c);fs.writeFileSync('prof/out/merged.prof',merged[0]);
